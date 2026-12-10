# project-textbook

A Claude skill that builds a visual-first, interactive HTML study textbook for any project:
block diagrams, timing views, schematics, isometric 3D, predict-first questions, draggable
formulas, flashcards and a spaced review plan, all in one HTML file that opens in any browser.

The skill's instructions are in [`skills/project-textbook/SKILL.md`](skills/project-textbook/SKILL.md).

## What's in here

```
.claude-plugin/plugin.json        plugin manifest (name + description)
skills/project-textbook/
  SKILL.md                        the instructions Claude follows
  assets/
    build.py                      joins the parts into one HTML file (Python 3.9+, no packages)
    style.css  core.js            the page shell: layout, four looks, progress, flashcards
    visuals.js                    the figure toolkit: flow, wave, sch, iso
    chapter-template.html         copy-paste patterns for every chapter element
    lesson.js  lesson.css         the lesson player: narrated, animated chapter walk-throughs
    tts/render_lesson.py          renders lesson narration offline with Kokoro-82M (optional)
  examples/4sight-v1/             a full example book's source (the visual standard),
                                  with one example lesson (lessons/ch3.json)
```

## Install

**Claude Code (personal skill):** copy the skill folder into your skills folder.

```powershell
git clone https://github.com/ahrazkk/project-textbook.git
Copy-Item -Recurse project-textbook\skills\project-textbook "$HOME\.claude\skills\project-textbook"
```

**claude.ai:** download [`project-textbook.zip`](project-textbook.zip) from this repo (also on
the [Releases](https://github.com/ahrazkk/project-textbook/releases) page) and upload it in
claude.ai's Settings, in the Skills section. Don't unzip it first. It holds one folder,
`project-textbook/`, with `SKILL.md` at its top, which is the layout claude.ai expects.

To rebuild the zip after changing the skill, run this from the repo folder. It keeps
`project-textbook/` at the top. (Windows PowerShell's `Compress-Archive` writes backslashes into
zip paths, so use `tar` instead.)

```powershell
tar.exe -a -c -f project-textbook.zip -C skills project-textbook
```

## Try it

Build the example book to see what the skill produces:

```powershell
python skills\project-textbook\assets\build.py skills\project-textbook\examples\4sight-v1 4sight.html
```

Then open `4sight.html` in a browser.

## Lessons (video overviews)

Once a book is written, each chapter can get a lesson: a narrated, animated walk-through that
stops to ask you to predict, drag a slider, explain it back and recall. The words go in
`src/lessons/<chapter>.json`, the pictures in `widgets.js`; see "Phase 2: lessons" in
[`SKILL.md`](skills/project-textbook/SKILL.md). The example book's Chapter 3 has one.

The voice can be recorded on your own computer, with nothing sent anywhere, using the open-weight
Kokoro-82M model (about 450 MB to set up; see the top of `assets/tts/render_lesson.py`). Without
recorded audio, a lesson uses the browser's built-in voice, or plays with captions only.

## Use it

Ask Claude for "a textbook for this project" (or a study guide). It writes the chapters into
`docs/learn/src/` and builds `docs/learn/<Project>_Textbook.html`.
