"""Check a study path before calling it done:  python check_path.py <src folder>

Reads meta.json "modules" and path/<id>.html, in path order, and reports:
  - EARLY TERMS: a dotted term (<span class="term">) used in a lesson that comes BEFORE the lesson
    that defines it. Each hit is either a real gap (define it at first use, or move the lesson) or a
    false alarm (a plain English word that happens to be a term elsewhere). Read each one in context.
    "In your projects" boxes (.box.why) and the Before/Next line are skipped: they may point ahead.
  - LENGTH: lessons far from the fixed length (under 250 or over 750 words of main text).
  - ANALOGY: any .analogy box or "think of it like" phrasing (the format uses real examples only).
  - NO PICTURE: lessons with no figure, widget or table.
  - NO CHECKS: lessons without quick checks or the done box.
Exit code 0 when there are no ANALOGY or NO CHECKS problems; the rest are for a person to judge.
Needs only Python 3.9+.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path


def main() -> int:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    src = Path(sys.argv[1])
    meta = json.loads((src / "meta.json").read_text(encoding="utf-8"))
    order = [i for m in meta.get("modules", []) for i in m["lessons"]]
    if not order:
        raise SystemExit("meta.json has no modules: this is not a study path")
    raw = {i: (src / "path" / f"{i}.html").read_text(encoding="utf-8") for i in order}
    defs: dict[str, str] = {}
    text: dict[str, str] = {}
    for i in order:
        s = raw[i]
        for t in re.findall(r'<span class="term"[^>]*>(.*?)</span>', s, re.S):
            t = html.unescape(re.sub(r"<[^>]+>", "", t)).strip()
            if len(t) > 2:
                defs.setdefault(t.lower(), i)
        body = re.sub(r'<div class="box why">.*?</div>', " ", s, flags=re.S)
        body = re.sub(r'<p class="lmap">.*?</p>', " ", body, flags=re.S)
        body = re.sub(r'data-tip="[^"]*"', "", body)
        text[i] = html.unescape(re.sub(r"<[^>]+>", " ", body)).lower()
    pos = {i: k for k, i in enumerate(order)}
    hard = 0
    print("EARLY TERMS (used before the lesson that defines them):")
    n_early = 0
    for i in order:
        hits = [f"{t} (defined in {d})" for t, d in defs.items()
                if pos[d] > pos[i] and re.search(r"(?<![\w-])" + re.escape(t) + r"(?:s|es)?(?![\w-])", text[i])]
        if hits:
            n_early += len(hits)
            print(f"  {i}: " + "; ".join(hits))
    print(f"  {n_early} in total\n")
    for i in order:
        s = raw[i]
        main_text = re.sub(r'<details.*?</details>|<div class="a">.*?</div>|<[^>]+>', " ", s, flags=re.S)
        words = len(re.findall(r"[A-Za-z0-9][\w'.-]*", main_text))
        if words < 250 or words > 750:
            print(f"LENGTH     {i}: {words} words")
        if 'class="analogy"' in s or re.search(r"think of it (like|as)", s, re.I):
            print(f"ANALOGY    {i}: use the real system as the example instead")
            hard += 1
        if not re.search(r'class="vfig"|class="widget"|<table|<svg|<figure', s):
            print(f"NO PICTURE {i}")
        if 'class="checks"' not in s or f'data-done="{i}"' not in s:
            print(f"NO CHECKS  {i}: needs div.checks and the done box with data-done=\"{i}\"")
            hard += 1
    print(f"\n{len(order)} lessons checked; {hard} problem(s) that must be fixed")
    return 1 if hard else 0


if __name__ == "__main__":
    sys.exit(main())
