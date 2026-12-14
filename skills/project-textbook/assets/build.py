"""Assemble a project textbook from its parts, in the MiniServe / TriageBench format.

    python build.py <folder> <output.html>

The folder holds:

    meta.json       {"title": "Myelin Design", "slug": "myelin-design", "description": "one sentence"}
                    optional "page_title": the exact tab and topbar title (default: "<title> Textbook")
                    optional "modules": makes the book a STUDY PATH (the default format; see below)
    chapters.html   the <section class="chapter"> blocks, in order (see chapter-template.html)
      or parts/     *.html files joined in name order (01_cover.html, 02_concepts.html, ...)
    cards.json      [["question", "answer"], ...] for the flashcard deck
    widgets.js      optional: one IIFE per interactive widget
    lessons/        optional: <id>.json, one narrated lesson ("video overview") per chapter; the player
                    (lesson.js, lesson.css) is added only when a book has lessons. Audio timing made by
                    tts/render_lesson.py is read from <output folder>/lesson-audio/<id>/timing.json.
    figures/        optional: visual-toolkit specs. <div class="vfig" data-kind="sch" data-spec="board"></div>
                    is filled with figures/board.json at build time.

Study path: when meta.json has "modules", the book is built from short lessons instead of parts/:

    "modules": [{"key": "A", "title": "How the hardware works", "blurb": "one line",
                 "lessons": ["hw1", "hw2", "hw3"]}, ...]
    "cover":   optional {"eyebrow": "...", "title": "...", "sub": "...", "plan": ["Session 1: ...", ...]}
    "minutes": optional, minutes per lesson shown on the start page (default 6)
    path/<id>.html   one <section class="chapter lesson" id="<id>"> per lesson (path-lesson-template.html)
    videos.json      optional {"<id>": {"title", "url", "channel", "minutes"}}: a link box under the lead

The build numbers the lessons from the module order ("Module A · Lesson 2 of 9", TOC "A2 · ..."),
writes each lesson's "Before this / Next" line, rewrites link text that names a lesson by its id
(<a href="#hw2">HW2</a>) to the label shown, makes the start page (how to study, the plan, a map of
every lesson with done ticks) and the flashcard chapter, and adds the one-lesson-at-a-time player
(path.js, path.css). parts/ and chapters.html are not read in this mode.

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


def path_words(text: str) -> int:
    text = re.sub(r'<details.*?</details>|<div class="a">.*?</div>|<[^>]+>', " ", text, flags=re.S)
    return len(re.findall(r"[A-Za-z0-9][\w'.-]*", text))


def flashcard_section(count: int) -> str:
    """The flashcard widget, cut from chapter-template.html so it always matches core.js."""
    src = (HERE / "chapter-template.html").read_text(encoding="utf-8")
    i = src.find('id="fc-card"')
    a = src.rfind('<div class="widget"', 0, i)
    depth = 0
    for t in re.finditer(r"<div\b|</div>", src[a:]):
        depth += -1 if t[0] == "</div>" else 1
        if depth == 0:
            deck = src[a:a + t.end()]
            break
    return (f'<section class="chapter" id="cards" data-toc="Flashcards">\n<p class="eyebrow">Practice</p>\n'
            f'<h2>Flashcards</h2>\n<p class="lead">{count} cards from the lessons. Answer out loud before you flip.</p>\n'
            f'{deck}\n</section>\n')


def assemble_path(folder: Path, meta: dict, n_cards: int) -> str:
    """Join path/<id>.html in module order, number them, link them, and add the start page and cards."""
    videos_file = folder / "videos.json"
    videos = json.loads(videos_file.read_text(encoding="utf-8")) if videos_file.exists() else {}
    modules = meta["modules"]
    missing = [i for m in modules for i in m["lessons"] if not (folder / "path" / f"{i}.html").exists()]
    if missing:
        raise SystemExit("path/ is missing lessons named in meta.json modules: " + " ".join(missing))
    label, titles, bodies, total = {}, {}, [], 0
    for m in modules:
        for n, i in enumerate(m["lessons"], 1):
            label[i] = f'{m["key"]}{n}'
    for m in modules:
        ids = m["lessons"]
        for n, i in enumerate(ids, 1):
            s = (folder / "path" / f"{i}.html").read_text(encoding="utf-8")
            total += path_words(s)
            h = re.search(r"<h2>(.*?)</h2>", s, re.S)
            titles[i] = re.sub(r"<[^>]+>", "", h[1]).strip() if h else i
            s = re.sub(r"^\s*<!-- part:.*?-->\s*", "", s)
            if n == 1:
                s = f'<!-- part: Module {m["key"]} &middot; {m["title"]} -->\n' + s
            s = re.sub(r'<p class="eyebrow">.*?</p>',
                       f'<p class="eyebrow">Module {m["key"]} &middot; Lesson {n} of {len(ids)}</p>', s, count=1, flags=re.S)
            s = re.sub(r'(<section class="chapter[^"]*" id="' + re.escape(i) + r'")(?: data-toc="[^"]*")?',
                       lambda t: f'{t[1]} data-toc="{label[i]} &middot; {titles[i]}"', s, count=1)
            v = videos.get(i)
            if v:
                mins = f', {v["minutes"]} min' if v.get("minutes") else ""
                box = (f'<p class="vid"><b>Optional video first:</b> <a href="{html.escape(v["url"])}" target="_blank" rel="noopener">'
                       f'{html.escape(v["title"])}</a> ({html.escape(v.get("channel", ""))}{mins}). The lesson stands on its own.</p>')
                s = re.sub(r'(<p class="lead">.*?</p>)', lambda t: t[1] + "\n  " + box, s, count=1, flags=re.S)
            bodies.append((i, s))
    flat = [i for i, _ in bodies]
    tok = re.compile(r"\b(" + "|".join(sorted((re.escape(i) for i in flat), key=len, reverse=True)) + r")\b", re.I)

    def relabel(t: re.Match[str]) -> str:  # link text that names a lesson by its id shows the label instead
        return t[1] + tok.sub(lambda k: label.get(k[1].lower(), k[1]), t[2]) + t[3]

    out = []
    for k, (i, s) in enumerate(bodies):
        prev = f'<a href="#{flat[k-1]}">{titles[flat[k-1]]}</a>' if k else '<a href="#start">the start page</a>'
        nxt = f'<a href="#{flat[k+1]}">{titles[flat[k+1]]}</a>' if k + 1 < len(flat) else '<a href="#cards">the flashcards</a>'
        line = f'<p class="lmap"><span class="lm-from">Before this: {prev}</span> <span class="lm-to">Next: {nxt}</span></p>'
        if '<p class="lmap">' in s:
            s = re.sub(r'<p class="lmap">.*?</p>', line, s, count=1, flags=re.S)
        else:
            s = re.sub(r"(</h2>)", r"\1\n  " + line, s, count=1)
        s = re.sub(r'(<a href="#[^"]+"[^>]*>)(.*?)(</a>)', relabel, s, flags=re.S)
        out.append(s)
    cover = meta.get("cover", {})
    minutes = meta.get("minutes", 6)
    plan = "".join(f"<li>{p}</li>" for p in cover.get("plan", []))
    grid = "".join(
        f'<div class="pm-mod"><h4>Module {m["key"]}: {m["title"]}</h4><p>{m.get("blurb", "")}</p>'
        + "".join(f'<a class="pm-chip" href="#{i}">{label[i]} &middot; {titles[i]}</a>' for i in m["lessons"]) + "</div>"
        for m in modules)
    start = f"""<section class="chapter cover" id="start" data-toc="Start here">
  <p class="eyebrow">{cover.get("eyebrow", meta["title"])}</p>
  <h1>{cover.get("title", meta["title"])}</h1>
  <p class="sub">{cover.get("sub", f"{len(flat)} short lessons, about {minutes} minutes each, one on the screen at a time, each building only on the ones before it.")}</p>
  <a class="pm-resume" href="#start" hidden>Continue</a>
  <div class="tldr"><p><b>How to do each lesson (about {minutes} minutes)</b></p><ol>
    <li>Read "After this you can" so you know the goal.</li>
    <li>Look at the picture before reading the words under it.</li>
    <li>Read the lesson once. Rereading helps less than you would think.</li>
    <li>Look away and explain it out loud in 30 seconds, then open the model answer and compare.</li>
    <li>Answer the quick checks from memory before opening them. Tick the box and press Next (or the right-arrow key).</li>
  </ol>
  <p>Why this way: answering from memory beats rereading for remembering it days later (Roediger &amp; Karpicke, 2006), and sleep after studying helps it stay (Gais, Lucas &amp; Born, 2006).</p></div>
  {f'<h3>Suggested plan</h3><ol class="steps">{plan}</ol>' if plan else ""}
  <h3>The map</h3>
  <p>Click any lesson to jump to it. A tick means you marked it done.</p>
  <div class="pm-grid">{grid}</div>
</section>
"""
    print(f"Study path: {len(flat)} lessons in {len(modules)} modules, {total:,} words, {n_cards} cards")
    return start + "".join(out) + flashcard_section(n_cards)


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
    cards = json.loads((folder / "cards.json").read_text(encoding="utf-8"))
    is_path = bool(meta.get("modules"))
    chapters = assemble_path(folder, meta, len(cards)) if is_path else read_chapters(folder)
    chapters = inline_figures(folder, chapters)
    widgets_file = folder / "widgets.js"
    widgets = widgets_file.read_text(encoding="utf-8") if widgets_file.exists() else ""
    check_widgets(widgets)
    path_css = ""
    if is_path:  # the one-lesson-at-a-time player runs after the book's own widgets
        player = (HERE / "path.js").read_text(encoding="utf-8").replace("__PATH_SLUG__", meta["slug"])
        check_widgets(player)
        widgets = widgets + "\n" + player
        path_css = (HERE / "path.css").read_text(encoding="utf-8")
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

    title = html.escape(meta.get("page_title") or meta["title"] + (" Study Path" if is_path else " Textbook"))
    return f"""<meta charset="utf-8">
<title>{title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="{html.escape(meta['description'])}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{FONTS}">
<style>{(HERE / 'style.css').read_text(encoding='utf-8')}{lesson_css}{path_css}</style>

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
