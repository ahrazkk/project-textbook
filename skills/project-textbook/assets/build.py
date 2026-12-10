"""Assemble a project textbook from its parts, in the MiniServe / TriageBench format.

    python build.py <folder> <output.html>

The folder holds:

    meta.json       {"title": "Myelin Design", "slug": "myelin-design", "description": "one sentence"}
                    optional "page_title": the exact tab and topbar title (default: "<title> Textbook")
    chapters.html   the <section class="chapter"> blocks, in order (see chapter-template.html)
      or parts/     *.html files joined in name order (01_cover.html, 02_concepts.html, ...)
    cards.json      [["question", "answer"], ...] for the flashcard deck
    widgets.js      optional: one IIFE per interactive widget
    lessons/        optional: <id>.json, one narrated lesson ("video overview") per chapter; the player
                    (lesson.js, lesson.css) is added only when a book has lessons. Audio timing made by
                    tts/render_lesson.py is read from <output folder>/lesson-audio/<id>/timing.json.
    figures/        optional: visual-toolkit specs. <div class="vfig" data-kind="sch" data-spec="board"></div>
                    is filled with figures/board.json at build time.

The table of contents is built from the sections. Put <!-- part: Part I · Name --> on its own line
before the first section of each part. The cover section has id="start" and is chapter 0.
Every figure spec is checked as JSON here, so a typo fails the build instead of leaving a blank figure.
When Node.js is on the PATH, the page's whole script is syntax-checked too (node --check), so a
broken widgets.js fails here instead of silently blanking every figure in the browser.
Needs only Python 3.9+ and the standard library.
"""

from __future__ import annotations

import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
FONTS = (
    "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700"
    "&family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;500;600;700"
    "&family=Literata:opsz,wght@7..72,400;7..72,600;7..72,700&display=swap"
)
SECTION = re.compile(r'<!-- part: (.*?) -->|<section class="chapter[^"]*" id="([^"]+)"(?: data-toc="([^"]*)")?>')
HEADING = re.compile(r"<h[12][^>]*>(.*?)</h[12]>", re.S)
SPEC_REF = re.compile(r'<div class="vfig" data-kind="(\w+)" data-spec="([\w.-]+)"></div>')
INLINE_SPEC = re.compile(r'<div class="vfig" data-kind="(\w+)"><script type="application/json">(.*?)</script></div>', re.S)


def read_chapters(folder: Path) -> str:
    parts = sorted((folder / "parts").glob("*.html")) if (folder / "parts").is_dir() else []
    if parts:
        return "".join(p.read_text(encoding="utf-8") for p in parts)
    return (folder / "chapters.html").read_text(encoding="utf-8")


def inline_figures(folder: Path, chapters: str) -> str:
    """Fill data-spec figures from figures/<name>.json, then check every figure spec parses."""
    def fill(m: re.Match[str]) -> str:
        if m[0].startswith("<!--"):
            return m[0]                # an example inside a comment stays as written
        path = folder / "figures" / (m[2] if m[2].endswith(".json") else m[2] + ".json")
        if not path.exists():
            raise SystemExit(f"figure spec not found: {path}")
        text = path.read_text(encoding="utf-8").replace("</", "<\\/")  # never close the script early
        return f'<div class="vfig" data-kind="{m[1]}"><script type="application/json">{text}</script></div>'

    chapters = re.sub(r"<!--.*?-->|" + SPEC_REF.pattern, fill, chapters, flags=re.S)
    for m in INLINE_SPEC.finditer(chapters):
        if m[1] not in ("sch", "wave", "flow", "iso"):
            raise SystemExit(f"unknown figure kind {m[1]!r}; use sch, wave, flow or iso")
        try:
            json.loads(m[2])
        except json.JSONDecodeError as e:
            line = chapters.count("\n", 0, m.start()) + 1
            raise SystemExit(f"figure spec ({m[1]}) near chapters line {line} is not valid JSON: {e}") from None
    return chapters


def check_widgets(widgets: str) -> None:
    """The rules from SKILL.md that a browser would otherwise be needed to catch."""
    if re.search(r"</script", widgets, re.I):
        raise SystemExit("widgets.js contains a closing script tag (even in a comment); it would end the page's script early")
    odd = sorted({c for c in widgets if ord(c) > 127})
    if odd:
        codes = " ".join(f"U+{ord(c):04X}" for c in odd)  # code points: readable on any console
        print(f"warning: widgets.js has non-ASCII characters ({codes}); prefer \\u escapes", file=sys.stderr)


def check_script_syntax(script: str) -> None:
    """Parse the assembled script with node --check when Node.js is available."""
    node = shutil.which("node")
    if node is None:
        print("note: Node.js not found, script syntax not checked", file=sys.stderr)
        return
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "page_script.js"
        path.write_text(script, encoding="utf-8")
        result = subprocess.run([node, "--check", str(path)], capture_output=True, text=True)
    if result.returncode != 0:
        raise SystemExit("the page's script does not parse (node --check):\n" + (result.stderr or result.stdout).strip())


def fnv(text: str) -> str:
    """FNV-1a over UTF-16 code units: the same hash lesson.js and render_lesson.py use to spot stale audio."""
    h = 0x811C9DC5
    data = text.encode("utf-16-le")
    for i in range(0, len(data), 2):
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def clip_texts(lesson: dict) -> dict[str, str]:
    """Every clip a lesson can speak, by key: the narration, each answer's feedback, a drag's "done"."""
    out: dict[str, str] = {}
    for sc in lesson["scenes"]:
        out[sc["id"]] = sc["say"]
        st = sc.get("stop") or {}
        for i, o in enumerate(st.get("opts") or []):
            lead = "Right. " if o.get("ok") else "Not quite. "
            out[f"{sc['id']}.a{i}"] = lead + o["why"] + (" " + st["explain"] if st.get("explain") else "")
        if st.get("done"):
            out[f"{sc['id']}.done"] = st["done"]
    return out


def load_lessons(folder: Path, out_dir: Path | None) -> dict:
    """src/lessons/<id>.json, each with its audio timing when the voice pipeline has run."""
    lessons: dict = {}
    for path in sorted((folder / "lessons").glob("*.json")) if (folder / "lessons").is_dir() else []:
        try:
            lesson = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            raise SystemExit(f"{path} is not valid JSON: {e}") from None
        lid = lesson.get("id") or path.stem
        ids = [sc.get("id") for sc in lesson.get("scenes", [])]
        if not ids or len(set(ids)) != len(ids) or not all(ids):
            raise SystemExit(f"{path}: every scene needs a unique id")
        timing = (out_dir / "lesson-audio" / lid / "timing.json") if out_dir else None
        if timing and timing.exists():
            audio = json.loads(timing.read_text(encoding="utf-8"))
            audio["base"] = f"lesson-audio/{lid}/"
            texts = clip_texts(lesson)
            for vid, voice in audio.get("voices", {}).items():
                stale = [k for k, t in texts.items() if k in voice.get("clips", {}) and voice["clips"][k].get("h") != fnv(t)]
                missing = [k for k in texts if k not in voice.get("clips", {})]
                if stale or missing:
                    print(f"warning: lesson {lid}, voice {vid}: {len(stale)} clip(s) stale, {len(missing)} missing; "
                          "re-run render_lesson.py (those clips fall back to browser speech)", file=sys.stderr)
            lesson["audio"] = audio
        lessons[lid] = lesson
    return lessons


def build(folder: Path, out_dir: Path | None = None) -> str:
    meta = json.loads((folder / "meta.json").read_text(encoding="utf-8"))
    chapters = inline_figures(folder, read_chapters(folder))
    cards = json.loads((folder / "cards.json").read_text(encoding="utf-8"))
    widgets_file = folder / "widgets.js"
    widgets = widgets_file.read_text(encoding="utf-8") if widgets_file.exists() else ""
    check_widgets(widgets)
    visuals = HERE / "visuals.js"  # the visual toolkit: schematics, timing, isometric, block diagrams
    lessons = load_lessons(folder, out_dir)
    lesson_css = ""
    if lessons:  # the lesson player, then the lessons' words (and audio timing) as LESSON_DATA
        player = (HERE / "lesson.js").read_text(encoding="utf-8")
        check_widgets(player)
        data = json.dumps(lessons, ensure_ascii=True, separators=(",", ":")).replace("</", "<\\/")
        widgets = player + "\nconst LESSON_DATA = " + data + ";\n" + widgets
        lesson_css = (HERE / "lesson.css").read_text(encoding="utf-8")
    if visuals.exists():
        widgets = visuals.read_text(encoding="utf-8") + "\n" + widgets

    toc: list[str] = []
    numbered = 0
    for match in SECTION.finditer(chapters):
        if match[1]:
            toc.append(f'      <li class="part">{match[1]}</li>')
            continue
        section_id, short = match[2], match[3]
        heading = HEADING.search(chapters, match.end())
        label = short or re.sub(r"<[^>]+>", "", heading[1]).strip()
        if section_id == "start":
            number, label = 0, short or "Start here: the project in 5 minutes"
        else:
            numbered += 1
            number = numbered
        toc.append(f'      <li><a href="#{section_id}"><span class="n">{number}</span>{label}</a></li>')

    script = (
        (HERE / "core.js").read_text(encoding="utf-8")
        .replace("__SLUG__", meta["slug"])
        .replace("__N_CHAPTERS__", str(numbered))
        .replace("__CARDS__", ",\n".join("    " + json.dumps(card, ensure_ascii=False) for card in cards))
        .replace(
            "/* __WIDGETS__: one IIFE per chapter widget goes here, each headed by a comment naming its chapter and the source function it mirrors */",
            widgets,
        )
    )
    # A page with no flashcard widget must not run the flashcard code.
    if 'id="fc-card"' not in chapters:
        raise SystemExit("chapters.html has no flashcard widget (id=fc-card); copy it from chapter-template.html")
    check_script_syntax(script)

    title = html.escape(meta.get("page_title") or meta["title"] + " Textbook")
    return f"""<meta charset="utf-8">
<title>{title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="{html.escape(meta['description'])}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{FONTS}">
<style>{(HERE / 'style.css').read_text(encoding='utf-8')}{lesson_css}</style>

<header class="topbar">
  <span class="brand">{title}</span>
  <label for="look">Look
    <select id="look">
      <option value="textbook">Textbook</option>
      <option value="sepia">Sepia</option>
      <option value="night">Night</option>
      <option value="blueprint">Blueprint</option>
    </select>
  </label>
  <label for="font">Font
    <select id="font">
      <option value="serif">Book serif</option>
      <option value="sans">Clean sans</option>
      <option value="legible">Hyperlegible</option>
    </select>
  </label>
  <label for="size">Size
    <select id="size">
      <option value="s">Small</option>
      <option value="m" selected>Medium</option>
      <option value="l">Large</option>
    </select>
  </label>
  <span class="progress" title="Chapters marked as studied"><span class="bar"><span class="fill" id="progress-fill"></span></span><span id="progress-text">0 of {numbered}</span></span>
</header>

<div class="layout">
<nav class="toc" aria-label="Table of contents">
  <details open>
    <summary>Contents</summary>
    <ol id="toc-list">
{chr(10).join(toc)}
    </ol>
  </details>
</nav>

<main>
{chapters}
</main>
</div>

<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
<script>
{script}</script>
"""


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    output = Path(sys.argv[2])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(build(Path(sys.argv[1]), output.parent), encoding="utf-8", newline="\n")
    print(f"Wrote {output} ({output.stat().st_size:,} bytes)")
