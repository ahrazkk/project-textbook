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
  examples/4sight-v1/             a full example book's source (the visual standard)
```

## Install

**Claude Code (personal skill):** copy the skill folder into your skills folder.

```powershell
git clone https://github.com/ahrazkk/project-textbook.git
Copy-Item -Recurse project-textbook\skills\project-textbook "$HOME\.claude\skills\project-textbook"
```

**claude.ai:** download `project-textbook.zip` from the
[Releases](https://github.com/ahrazkk/project-textbook/releases) page (or zip the
`skills/project-textbook` folder yourself, keeping the `project-textbook/` folder at the top),
then upload it in claude.ai's Settings, in the Skills section.

## Try it

Build the example book to see what the skill produces:

```powershell
python skills\project-textbook\assets\build.py skills\project-textbook\examples\4sight-v1 4sight.html
```

Then open `4sight.html` in a browser.

## Use it

Ask Claude for "a textbook for this project" (or a study guide). It writes the chapters into
`docs/learn/src/` and builds `docs/learn/<Project>_Textbook.html`.
