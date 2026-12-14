---
name: project-textbook
description: Builds a visual-first, interactive HTML study path (short lessons in prerequisite order, one on screen at a time) or a full textbook for any project, with schematics, timing views, block diagrams, 3D, quick checks and flashcards. Use for a textbook, study guide or study path, or to remake one.
---

# Project textbook

Ahraz learns a project by studying a book written for it, then explains it in interviews. The
format is settled. Do not design a new one, and do not publish a plain explainer page instead.

**Two forms, one toolkit:**

- **Study path (the default).** Short lessons of a fixed length (about 6 minutes), shown one at a
  time with Back and Next, in strict prerequisite order: every lesson uses only ideas taught before
  it, and says what it builds on and what comes next. Ideas first, then the project, then the
  resume, and only at the end how to put it into words. Ahraz found this far easier to learn from
  than long chapters: seeing everything at once overwhelmed him. See "The study path" below.
- **Textbook.** The long-chapter book (20 to 24 chapters, scrolling, every chapter with the full
  recipe). Make one only when he asks for a textbook or reference book by that name, or to update a
  book that is already a textbook. Everything from "The book's structure" to "Size" is about it.

Both use the same figures, page shell, flashcards and checks. **Never use analogies** in either
(no "think of it like", no comparison with everyday things): he finds them confusing. Explain with
the real system itself, a picture of it, and its real numbers. A real-world example is fine only
when it is the thing itself (a real I2C read on this board, a real failed CI job).

**Visuals are half of every book, not decoration.** He learns from figures he can poke at, with
words that tell him what to look at. A chapter that explains a mechanism in prose alone is
unfinished. The figures come from one toolkit (`assets/visuals.js`) so every book looks the same:
engineered, precise, interactive, and consistent across the four looks.

**Reference books (read before writing; grep, never read one whole, they are 120 to 300 KB).**
Paths in this skill are relative to the folder this SKILL.md is in, unless they start with `C:\`.

| Book | Canonical for |
|---|---|
| `assets/path-lesson-template.html` | One study-path lesson: length, order of parts, boxes, quick checks |
| `examples/4sight-v1/` (the book's source, in copies of this skill packaged for claude.ai) or, on Ahraz's PC, `C:\Users\1kibr\Desktop\ResumeProjects\4sight\docs\learn\v1_src\` | The visual standard: all four figure kinds, predict blocks, coloured words, figure specs in `figures/`. Build it with `assets/build.py` to see it |
| `C:\Users\1kibr\Desktop\ResumeProjects\4sight\docs\learn\4Sight_visuals_before_after.html` (PC only) | Each old hand-drawn figure next to its toolkit replacement: what "good" looks like |
| `C:\Users\1kibr\Desktop\ResumeProjects\TriageBench\docs\learn\TriageBench_Textbook.html` (PC only) | Structure and writing for a software project |
| `C:\Users\1kibr\Desktop\ResumeProjects\MiniServe\docs\learn\MiniServe_Textbook.html` (PC only) | Structure and writing for a systems / ML-serving project |

TriageBench and MiniServe predate the toolkit: copy their structure and voice, not their diagrams.
All the reference books draw figures 760 wide, the old size: copy what they show, not their
coordinates, and lay new figures out at 960 (see "Figure layout").
Where a `C:\` path does not exist (a claude.ai chat), use `examples/4sight-v1/` and this file alone;
they hold everything the format needs.

## Where it goes

- **In a project (Claude Code):** `docs/learn/<Project>_Study_Path.html` (or `_Textbook.html`), with its source in
  `docs/learn/src/`. It is a local study file. Check whether the project commits it before adding it
  to git (TriageBench does not). Publish it as an Artifact as well when Ahraz wants a link, from the
  same file path so the URL stays the same.
- **In a chat with no project folder (claude.ai):** build in the working folder of the code sandbox
  and give him the finished `.html` file to download. It is one file that opens in any browser.
  Give him the source folder as a `.zip` too, so the book can be updated later without starting over.

## The study path

### Order: nothing before its prerequisites

Plan the whole path before writing any lesson, as `visual_plan.md` plus a lesson list:

1. **List every idea the project needs**, then sort them so each comes after everything it uses.
   A lesson may only use words and ideas from earlier lessons. If two modules need each other,
   split the idea that both use into its own earlier lesson.
2. **Modules, in this order** (drop the ones that do not apply; names are examples):
   - the ideas, simplest first, one module per field (hardware, then software, then AI), each module
     ending with the idea the next one leans on;
   - the project from zero: what it does, one real run step by step, each part, how we know it works,
     the results;
   - for interview prep: his resume lines decoded, then the employer's kind of problems worked
     through with what he has learned;
   - last, "Putting it into words": only now, how to say it in his own words. Teach what he did
     before telling him how to talk about it. No rehearsed scripts to memorize and no "don't say"
     lists: state facts plainly (what was built, what was measured, what was not done) and let him
     choose his words.
3. **A lesson is one idea.** About 350 to 600 words of main text, one figure, about 6 minutes. When
   an idea needs more, make two lessons.

### Lesson recipe

Copy `assets/path-lesson-template.html`. In order:

1. `<p class="eyebrow">`, `<h2>`, an empty `<p class="lmap">` (the build fills "Before this / Next"),
   then `<p class="lead"><b>After this you can:</b> ...</p>`, one concrete thing.
2. **In plain words:** two or three sentences with the whole idea. Define each new term at first use
   with a dotted `.term`. The example is the real system.
3. **The picture**, with one sentence before it saying what to look at: a toolkit figure, a widget or
   a table. Its caption says what to notice.
4. **How it works:** an `ol.steps` walk-through with the project's real numbers, each tagged
   measured, computed or estimate.
5. At most two boxes: `.box.why` labelled "In your projects" (where this shows up, with links; it may
   point ahead), `.box.mistake` ("Common mix-up").
6. `.box.interview` labelled "Explain it out loud": a 30-second prompt and a hidden model answer to
   compare against.
7. `div.checks` with two `details.q` quick checks ("why", "what breaks if", one about the figure), and
   the done box `data-done="<id>"`.

### Files and build

Same folder as a textbook, except: `meta.json` gets `"modules"` (and optionally `"cover"` and
`"minutes"`), and the lessons go in `path/<id>.html` instead of `parts/`. The format is in the
docstring at the top of `assets/build.py`. `cards.json` holds about two cards per lesson.
`python <skill>/assets/build.py docs/learn/src docs/learn/<Project>_Study_Path.html` numbers the
lessons from the module order, writes every Before/Next line, relabels lesson links, and adds the
start page (how to study, the plan, a map with done ticks and "Continue where you stopped"), the
flashcards and the one-at-a-time player (arrow keys, a nudge to try the quick checks before Next, a
Scroll mode toggle). Lesson ids are stable names (`hw3`, `rag2`); never number them by hand.

### Check the order before calling it done

1. `python <skill>/assets/check_path.py docs/learn/src` lists every dotted term used before the
   lesson that defines it, lessons far from the fixed length, any analogy, and lessons missing a
   picture or quick checks. Read each early term in context: define it where it is first used, or
   move a lesson.
2. **The newcomer read-through.** The script cannot see an idea used before it is taught in plain
   words. Have readers (one subagent per module or two, each given only the lessons before its
   range as what it already knows) read the lessons in order and stop at every word, step or claim
   they could not follow from earlier lessons; they add a one-line definition at first use or a link
   back, and report each fix. Rebuild after.
3. Then the checks in "Check before calling it done" below (figures, console, looks).

## How to build one

The shell (stylesheet, topbar, table of contents, progress, flashcards, code highlighting, visual
toolkit) is fixed and lives in `assets/`. You write the content and the figure specs.

1. Make a working folder, `docs/learn/src/`, with:
   - `meta.json`: `{"title": "MiniServe", "slug": "miniserve", "description": "one sentence"}`.
     The page is titled "<title> Textbook"; add `"page_title"` to set the exact title instead.
   - `parts/01_cover.html`, `parts/02_concepts.html`, ...: the `<section class="chapter">` blocks,
     joined in name order (or one `chapters.html`). Copy the patterns in `assets/chapter-template.html`.
   - `figures/<name>.json`: one spec per figure, placed with
     `<div class="vfig" data-kind="flow" data-spec="name"></div>`. Small specs may sit inline.
   - `cards.json`: `[["question", "answer"], ...]`, 30 to 60 cards.
   - `widgets.js` (optional): one IIFE per interactive widget. Widgets can call `V.flow(box, spec)`
     and the other `V.*` drawers.
   - `visual_plan.md`: the plan from "Plan the visuals first", kept for later updates.
   - `lessons/` (later, optional): one narrated lesson per chapter; see "Phase 2: lessons".
2. Run `python <skill>/assets/build.py docs/learn/src docs/learn/<Project>_Textbook.html`
   (`<skill>` is the folder this SKILL.md is in). It needs only Python 3.9+, no packages. It builds
   the table of contents and chapter count and inlines `figures/`. It fails on a missing spec,
   invalid JSON, or a closing script tag in `widgets.js`, and when Node.js is installed it
   syntax-checks the page's whole script, so a typo fails the build instead of blanking the page.
3. Check it (see "Check before calling it done").

Never edit `assets/style.css`, `assets/core.js` or `assets/visuals.js` for one book. A change there
is a change to the format for every future book, so ask first.

## Plan the visuals first

Before writing chapters, write `visual_plan.md`:

1. **The colour map.** Give each major part or concept one tone (`p1` to `p6`, `accent`, `warn`)
   for the whole book. 4Sight v1: blue ultrasonic, orange Arduino and serial, green camera, purple
   audio, red cloud. A serving system might be: blue API, orange scheduler, green model and memory,
   purple output, red failure paths.
2. **One row per chapter:** the idea, the figure kind, what the figure proves, its default state
   (what the reader sees without touching it), and its one interaction.
3. **The misconceptions** that get a `.predict` block (at least three per book).
4. **The formulas** that get a `.dragnum` (any formula the reader should feel, not just read).

What to draw, by kind of idea:

| Idea | Hardware project | Software, ML or systems project |
|---|---|---|
| The whole system (Chapter 1, architecture) | `flow`: sensors, MCU, host, cloud | `flow`: client, services, queues, workers, storage; `groups` for process, host or cloud; moving dots on the data path |
| What happens over time | `wave`: TRIG/ECHO, UART bytes, loop timing | `wave`: one row per request, thread or GPU; phases as bus segments (queue, prefill, decode); 0/1 rows for busy and idle; cursors read latency, `dtCalc` turns it into throughput |
| How things connect electrically | `sch` | not used |
| Physical or spatial structure | `iso`: device, enclosure, sensor cones, camera view | `iso`: memory as blocks (KV-cache pages, buffers), a stack of layers, a rack; Explode lifts one owner's blocks |
| A formula | `.dragnum` + `.calc` | same |
| A common wrong guess | `.predict` | same |
| An algorithm step by step | a widget with Next/Back | same |
| Measured results | a hand-drawn SVG chart in `figure > .canvas` (dataviz rules) | same |

## The book's structure

Chapter 0 is the cover, `id="start"`: eyebrow (project, stage, month), `<h1>`, a plain-language
`.sub` sentence, a `.meta-row` of the real stack, then **"Start here: the whole project in five
minutes"**: the problem, what was built, the result, and how to use the book.

Then numbered chapters grouped into parts with `<!-- part: Part I · Name -->`:

| Part | Chapters |
|---|---|
| Concepts | One chapter per idea, simplest first. Start with "The big picture", which carries the system `flow` figure and states the colour map. |
| The project itself | Architecture and one request's journey (a `flow` plus a `wave` timeline of that journey); code walkthrough; how we know it's correct; results; what's next |
| Interview | Interview prep and flashcards; glossary; review plan and mixed quiz |

The last three chapters and "How we know it's correct" and "Results" are always present.

## The chapter recipe

Every concept chapter has these, in this order:

1. `<p class="eyebrow">Chapter N</p>`, `<h2>`, then a `<p class="lead">`: two or three sentences
   that say the whole idea. Then a **`.tldr`** ("In one minute"): three to five plain bullets a
   tired reader can take in, ending with the one number or rule to remember.
2. `.goals`: "After this chapter you can", three or four things he can *do*.
3. **Intuition** in plain words, before any mechanism, using the real system as the example (never
   an analogy; see the top of this file). Name the parts with coloured words
   (`<strong class="k-p1">ultrasonic sensor</strong>`) in the tone they have in the figures.
4. A **`.predict` block**, when this chapter holds one of the planned misconceptions.
5. **The figure**, right after the intuition: a toolkit figure (or a widget when the idea needs
   steps or a simulation). The sentence before it says what to do with it ("drag the cursors onto
   the echo", "click the scheduler"). Its caption says what to notice.
6. **Mechanism with real numbers** from this project, referring back to the figure ("the 11.6 ms
   between the cursors is the round trip"). A `.dragnum` where a formula matters.
7. **The code**: `<p class="codefile">` naming the file and function, then a short `<pre><code>`.
   Snippets, never whole files.
8. Boxes, where they earn their place:
   - `.box.why`: why it is done this way, or why it is named that
   - `.box.mistake`: the common misconception, stated and corrected
   - `.box.number`: a measured figure worth remembering
   - `.box.interview`: how to say it out loud
   - `ol.steps`: a numbered walk-through, one action per step ("the clerk taps Snap", "the phone saves
     it"), for any process with an order. Prefer it to a long paragraph.
   - `.decision`: in planning and architecture books, one card per real choice: we chose /
     because / instead of / to undo later, with an `.undo.easy|moderate|hard` chip.
   - `.keywords`: "Words from this chapter", a short term-and-meaning recap just before the checks.
9. `.checks`: "Check yourself", two to four `<details class="q">` questions with the answer hidden
   in `<div class="a">`. Ask "what breaks if" and "why", not definitions. At least one question
   should send him back to the figure ("in the timing view, what happens to ECHO if...").
10. `<label class="done-row"><input type="checkbox" data-done="chN"> I've studied this chapter</label>`

## Words and figures together

- **Every mechanism has a figure nearby, and every figure has a sentence pointing at it.** No
  orphan figures, no long mechanism paragraphs without a picture.
- **Same names, same colours.** A part is called the same thing in the prose, the figure label, the
  caption and the code comment, and its word in the prose carries its tone.
- **The default state must teach.** Someone who never touches the figure still sees the point:
  cursors already on the interesting interval, the key net described, the system drawn whole.
- **Captions say what to notice**, in one or two sentences, not what the figure is.
- **Labels on the figure, not in a legend.** Leader lines, not a key to look up.
- **Illustrative is labelled.** Sizes, layouts or timings that are not measured say so in the
  caption.
- **Pictures, not boxes.** Ahraz does not want block flowcharts. In a `flow` figure every person,
  document, device, screen, store, machine and database is drawn as the real thing (`kind`), and
  the picture carries real data from the project: the invoice shows its actual lines and total, the
  screen shows the actual statuses and counts, the card shows the bank and the cardholder (never a
  card number). A plain card node is the exception, for an idea that has no physical form.
- **Put the insight on the figure.** Someone who only looks should learn the main point: use
  `lanes` for parallel paths, an `axis` when timing matters (days, ms), `weight` when volume
  matters (thicker arrow = more dollars or requests), `badge` for counts, `meter` for shares,
  stamps for status (PAID, NOT A BILL), and `notes` for the one or two findings worth writing on
  the picture.

## Rules that are not optional

- **Every number is real.** Tag each with where it came from: `<span class="src m">measured</span>`,
  `<span class="src c">computed</span>` or `<span class="src e">estimate</span>`. A number from a
  results file is measured. If a result is boring or negative, write it as it is. Figure specs
  follow the same rule: timings, sizes and pins come from the project or are marked illustrative.
- **Mechanism first, then a number, then the file and function.**
- **A widget, `.calc` formula or `dtCalc` mirrors real code.** Name the function it copies
  ("same formula as `evals/stats.py wilson()`"). Mark anything illustrative as illustrative.
- **Dotted terms.** First use of a term of art:
  `<span class="term" tabindex="0" data-tip="short definition">term</span>`. Every one also goes in
  the glossary.
- **Plain language.** He is the reader. Define a word before using it. No filler.
- **Interview chapter** has: the 60-second story (numbers only from the Results chapter), resume
  lines with the facts behind each (what was built, measured, or not done), the flashcard widget,
  and "Follow-ups they will ask". Facts to talk from, not a script to memorize.
- **Review chapter** has a spaced plan (Day 1, 2, 4, 7, 14, 30) with a "done when" for each, and a
  mixed quiz of about 12 questions across chapters.

## Visual toolkit

`assets/visuals.js` draws four kinds of figure from a JSON spec. Markup for each, and for the text
helpers, is in `assets/chapter-template.html`.

| Kind | Draws | What the reader can do |
|---|---|---|
| `flow` | Pictorial system and process diagrams: people, documents, cards, screens, stores, machines and databases drawn as themselves with real data on them; swimlanes, a time ruler, weighted edges, callout notes, routed edges with label pills | Click a picture: its links stay lit, the rest fades, its description shows; documents, coins or cards travel along the data links |
| `wave` | Logic-analyzer timing: one row per signal, SI time ruler, decoded buses as hexagons, dimension arrows | Drag two cursors (or use the arrow keys); reads Δt, 1/Δt and a derived value |
| `sch` | Schematics in KiCad's geometry and colours, with a title block | Hover or tap a wire, pin or power symbol: the whole net lights up with its description |
| `iso` | Flat-shaded isometric 3D: boxes, cylinders, sensor cones, camera frustums, leader labels | Drag Explode to lift marked parts, turn the model 90° at a time |

Spec keys (sizes in SVG units unless stated):

- **Every kind:** `w`, `h`, `label` (the aria-label: a full sentence saying what the figure shows),
  `caption` (what to notice), optional `hint` (one line telling the reader what to click).
- **flow:** `nodes {id, x, y, w, h, kind, title, sub, stat, label, tone, badge, night, meter, info}`.
  `kind` draws the picture inside x, y, w, h and puts title, sub (a string or a list of lines) and
  stat under it (`label`: `below`, `right`, `left`, `above`, `none`). Kinds and their data:
  `person {hat, vest, count 1-3}`, `desk {rows}` (a person at a computer), `store {sign}`,
  `card {bank, brand, holder, count}`, `doc {head, ref, meta[], lines:[[text, amount]], hl, total,
  stamp, stack}`, `receipt {head, meta[], lines, total, stamp}`, `statement {head, lines:[[date,
  text, amount]], hl}`, `mail {from, attach}`, `folder {text}`, `db {rows}`, `screen {url, tabs[],
  tab, head, rows:[[text, chip, chipTone]]}` (a page of the app), `phone {screen: "snap"|"list",
  rows}`, `monitor {head, cols[], colw[], rows, hl}` (a desktop program such as Sage), `ai {text}`,
  `script {head}`, `bank {text}`, `excavator`, `truck`, `toolbox`, `gear`, `clock {time}`.
  For software and cloud architecture: `server {text, lines[], count 1-3}` (a rack: a container
  service or worker, one unit per instance), `bucket {text}` (file storage), `shield {text}` (a
  security layer), `lock`, `globe {text}` (the internet or a global front door), `queue {rows}`
  (a stack of work tickets), `building {sign}` (an office or a data centre).
  Any kind also takes `badge` (a count), `night: true` (a moon: runs unattended overnight) and
  `meter {segs:[[value, tone]], max}` (a stacked share bar). Text that does not fit ends in "...":
  shorten it in the spec rather than ship it cut. A node without `kind` is the old card (`glyph`:
  `sensor`, `chip`, `cpu`, `cam`, `wave`, `ear`, `cloud`, `link`, `motor`, `battery`).
  `edges {from, to, label, fromSide, toSide, fromOffset, toOffset, via:[[x,y]], labelAt, tone,
  dashed, flow: true (something moves along it), packet: "doc"|"coin"|"card"|"dot", packets, dur,
  weight (extra stroke width, for volume)}`. A toned edge is drawn in its tone.
  `lanes {x, y, w, h, label, sub, tone}` (swimlanes), `groups {x, y, w, h, label}` (a dashed
  boundary such as an account or a server), `axis {y, x0, x1, from, to, step, every, label,
  marks:[{v, label, top, tone, dx, anchor}]}` (a ruler: place pictures at their day or time),
  `notes {x, y, w, title, text, at:[x,y], tone}` (a callout with a leader line).
  Align ports so edges run straight (same centre y for right-to-left links); use `via` for edges
  that must turn, one column per edge so a bundle never crosses. Leave a gap between pictures wider
  than the edge label (about 6 px per character); a label on a picture or its words logs
  `flow: label ... is hidden under a card`.
  `labelAt` means "about here": the pill is moved onto the nearest point of its own line, so it
  can never float beside it. A port 1 to 12 units off straight is straightened by itself. Layout
  rules and the self-check are in "Figure layout" below.
- **wave:** `t0`, `t1` in seconds, `rowH`. `channels`: `{name, color: 0-7, edges:[[t, 0|1|"x"|"z"]]}`
  or a bus `{name, color, type:"bus", segs:[[t0, t1, "text"]]}`. `color` is the resistor colour
  code (0 black ... 7 violet), as logic analyzers do. `marks [{t, label}]`, `measure [{a, b, ch,
  label}]` (dimension arrows: mid-row on a signal, under the bubbles on a bus), `cursors [ta, tb]`,
  `dtCalc {label, expr in dt, unit, fix}`, `noFreq: true` (hides the 1/Δt readout, for software timelines where a frequency means nothing). Bus text that does not fit is shortened with "…".
- **sch:** `scale` (2.8 suits a 960-wide figure), `pad`, `title` `{text, id, rev, date, sheet}`
  draws a title block. `nets` `{NAME: "what this net carries"}`. `parts`: `ic {id, at:[x,y]
  top-left, size:[w,h], name, value, valueAt, pins:[{n, num, side, pos, net}]}`; `header {id, at:
  pin-1 tip, pins, names, nets, side, name}`; `res`, `res_iec`, `cap`, `pcap`, `diode`, `led`,
  `button` `{id, at: centre, rot, value, nets:[a, b]}`; `gnd`/`vcc {at, net, text}`; `label {at,
  text, net, dir}`. `wires`: `{net, from:"U1.D2" or [x,y], to, via:[[x,y]], mode:"hv"|"vh"}`.
  Pins are `PART.PIN` (`U1.D9`, `R1.1`). Junction dots are added where wires meet mid-segment or
  three ends meet. Units follow KiCad: 10 units = 100 mil. Labels place themselves (beside vertical
  parts, above and below horizontal ones; an IC value moves inside the body when a bottom pin would
  cross it, or set `valueAt`).
- **iso:** `unit` (px per model unit), `origin`, `center` (turn axis), `explode {label, gap,
  start}`, `turn: true`, `shadow`. `parts`: `box {at:[x,y,z], size:[dx,dy,dz], top: decals}`,
  `cyl {at, r, h, axis}`, `wedge {apex, dir, half, r, zones}` (a sensor's cone), `frustum {apex,
  dir, hfov, vfov, r}` (a camera's view). Each part takes `color`, `id`, `label`, `sub`, `anchor`
  (where its leader line points) and `explode` (0 stays, 1 lifts by `gap`).
- **Tones** everywhere: `p1` to `p6`, `accent`, `warn`, `muted`.

Text helpers, no JavaScript needed:

- `.analogy` exists only so old books still build. Do not use it.
- `.predict` (Predict first): a question with two to four options, the answer hidden until the
  reader commits. Wrong options still reveal the why.
- `.dragnum` and `.calc`: a number the reader drags sideways, and results that recompute from it.
- `.k-p1` to `.k-p6`, `.k-accent`, `.k-warn`: colour a word with the tone of its part.

Drawing conventions (from research on explorable explanations, KiCad and logic analyzers):

- **3D stays flat:** true isometric (orthographic, 30°), three tones per colour from one light
  direction (top lightest, right darkest), 1 px edges, one faint contact shadow, no gradients or
  gloss.
- **Schematics follow KiCad:** inputs left, outputs right, power up, ground down; pin numbers
  outside the body, names inside; net labels instead of long wires; a title block.
- **Flow pictures are flat illustrations:** one tone per part (stroke in the tone, a soft tint
  inside), paper-coloured documents with real text in a monospace font, a faint contact shadow, no
  gradients. People read left to right; parallel paths sit in lanes; the thing everything converges
  on sits at the right.
- **Timing views follow logic analyzers:** time left to right on an SI ruler, one row per signal,
  buses as hexagons, Δt between cursors.
- **Controls sit under the figure**, and every animation stops under reduced motion.
- **Never write a closing script tag inside `visuals.js` or `widgets.js`, not even in a comment.**
  The build inlines them into one script element and the page stops working.
- **Keep `visuals.js` and `widgets.js` ASCII**, with `\u2026`-style escapes for anything else. A
  page read in the wrong encoding once turned "…" into three characters and hung a text-fitting
  loop. `build.py` writes `<meta charset="utf-8">` and warns about non-ASCII in `widgets.js`;
  prose and JSON specs may use any character.

## Figure layout: every figure, every book

Ahraz reads these figures closely and notices every line that crosses a word, every arrow with a
kink, and every figure squeezed small. A figure with any of those is not finished.

- **960 wide, every kind.** The page column is 62rem (about 990 px), so a figure with `"w": 960`
  draws at full size. Every kind defaults to 960. Do not draw at 760 (the old width): on a big
  screen the labels shrink and lines crowd. Make the figure taller rather than narrower when it
  needs room, and leave at least 40 units between pictures that a labelled line joins.
- **Plan the grid before the coordinates.** Put pictures in clear columns and rows. Two pictures
  joined by a line share a centre line (same centre y for left-right links, same centre x for
  top-bottom links), so the line is straight. Use `via` only for a line that must turn, and give
  each turning line its own column so a bundle never crosses.
- **Lines never cross words.** A picture's words sit below it by default, so a line must not leave
  or enter a picture through the bottom unless its words are moved: set `label: "above"` (or
  `"right"`, `"left"`) to clear the side its lines use, or enter from the side.
- **Labels sit on a straight run of their own line**, never on a bend, never on another line.
- **Callout notes go in empty space** and must not cover any words or pictures; their leader line
  points at the thing they explain.
- **Words never overlap and never leave the frame.** Timing-view row names stay under about 14
  characters; bus text that would be cut short means the segment or the figure is too small.

**The self-check.** After drawing, every flow figure measures its own text and lines and reports:
a line over words or through a picture it doesn't join, a line across another line's label, words
that overlap or sit under a picture, a note covering words or a picture, words cut off at the
edge, a small step in a line, and a label on a bend. Timing views report a row name that runs into
the trace and bus text that was shortened; schematics report unknown pins. Each problem is a
console warning and is also kept in `window.figureWarnings`. **A book is finished only when
`window.figureWarnings` is undefined after the page loads.** Read it with the browser's JavaScript
tool: the browser pane's console reader can miss warnings, the array can't.

The check measures geometry; it does not judge taste. Still look at every figure (step 4 below).

## Check before calling it done

When no browser is available (a claude.ai chat), the build's own checks are the floor: they must
pass, with Node.js present for the script check. Then tell Ahraz which of the visual checks below
were not done, so he runs them when he opens the file.

1. Serve the folder (`python -m http.server --directory docs/learn`) and open the book; a
   `.claude/launch.json` entry lets the browser pane do this.
2. The console has no errors, and `window.figureWarnings` is undefined (see "Figure layout").
   Fix every warning in the figure's spec, rebuild, reload, read it again. Also check that no
   picture text ends in "..." where the reader needs the whole value.
3. Every `.vfig` drew an SVG, every `.calc` shows a number, every predict block reveals.
4. Look at each figure once at full size: no text on lines, no clipped labels, nothing touching,
   every arrow straight unless it has to turn, nothing squeezed. Screenshots of a wide pane come
   back shrunk; to see a figure big, run this in the page and screenshot (`Z(-1)` removes it):
   `window.Z=i=>{let o=document.getElementById("zz");if(o)o.remove();if(i<0)return;o=document.createElement("div");o.id="zz";o.style.cssText="position:fixed;inset:0;z-index:99999;background:var(--paper)";const c=document.querySelectorAll(".vfig svg")[i].cloneNode(true);c.style.cssText="width:100%;max-width:none;height:auto";o.appendChild(c);document.body.appendChild(o)};Z(0)`
5. Switch through all four looks (Textbook, Sepia, Night, Blueprint): Night draws knockout edges,
   Blueprint draws line art.

## Size

The reference books have 20 to 24 chapters. Match the depth to the project: a full project gets
the full book; a set of changes to an existing project gets 10 to 15 chapters. Do not pad, and do
not cut the recipe to save length.

## Updating or remaking a book

- **Updating:** edit the part files or figure specs and rebuild. When results change, change the
  Results chapter and the numbers in the 60-second story together. If the project has a script that
  fills the results chapter (TriageBench has `scripts/fill_textbook.py`), run that instead of
  typing numbers.
- **Remaking an older book to this standard (MiniServe, TriageBench, ...):**
  1. Grep the old book for its table of contents, its numbers and their sources, its widgets and
     its flashcards. Keep every real number with its tag; re-check any that come from results files.
  2. Keep the `slug` so his studied-chapter progress and settings carry over, and keep the output
     path so a published Artifact keeps its URL.
  3. Write `visual_plan.md` first, then move the chapters into `parts/`, replacing each hand-drawn
     diagram with the toolkit figure the plan names and adding the predict blocks, coloured words
     and draggable numbers.
  4. Keep working widgets; move their diagrams to `V.*` calls where that makes them clearer.
     Redraw any figure that is narrower than 960 at 960, and fix every `window.figureWarnings`
     entry: rebuilding with this toolkit makes the page wider and runs the self-check, so an old
     book's figures will show their problems for the first time.
  5. Rebuild, run the checks above, and republish from the same file path if it was published.

## Phase 2: lessons (video overviews)

**Ask before making any video, and explain what you would make.** Videos are optional and are never
started without his yes. Once the book or path is built and checked, ask once (AskUserQuestion where
it exists, otherwise in your message), and in the question say plainly:

- **What a video is here:** a narrated, animated walk-through of one lesson or chapter, about 3 to 5
  minutes, drawn with the book's own figures, that stops to make him predict, drag a slider,
  explain it back and recall. It sits at the top of its lesson; the lesson stays the reference.
- **Which ones you suggest,** by name, and why those (the mechanisms that move: timing, a request's
  journey, an algorithm step by step), not every lesson.
- **What it costs:** one background agent per video and a review by you, so usage and time grow
  with the count; give the count.
- **The voice:** recorded offline with Kokoro (about 450 MB to install, nothing leaves the
  computer), or the browser's own voice with no install, or captions only.
- **The cheaper choices:** NotebookLM video and slide prompts written from the path (he adds the
  lessons as a source and generates them himself), or links to good existing videos per lesson
  (`videos.json`, shown as "Optional video first"; find and check each link before adding it).

Then make only what he picked.

In a study path, "lesson" means a path lesson, so call these videos when talking to him. A video
for path lesson `hw3` is `src/lessons/hw3.json`, and its `<div class="lesson" id="lesson-hw3">` goes
in `path/hw3.html` right after the lead.

A lesson is a narrated, animated walk-through of one chapter, like a short explainer video, that
stops to make the reader predict, drag, explain it back and recall. It sits at the top of its
chapter ("Watch the lesson first"); the chapter below stays the reference.

**The book comes first.** Write, build and check the whole book before any lesson, so Ahraz can
start reading. Then make lessons chapter by chapter, each one by a background agent (in Claude
Code, one background Agent or side session per chapter), so the book never waits on the videos.
Give each agent: the chapter's part file, this section, the example lesson
(`examples/4sight-v1/lessons/ch3.json` and the Chapter 3 block at the end of its `widgets.js`), and
where to write. Review each lesson yourself (see "Check a lesson") before telling him it is ready.
Render the voice last, once the words are final.

### Files

- `src/lessons/<chapter id>.json`: the words. `{ id, title, blurb, finish: { done, doneLabel, next },
  spoken: { "written form": "how to say it" }, scenes: [...] }`. A scene is
  `{ id, title, say, short?, stop? }`; `say` is the narration, a few sentences. Stops:
  - `ask`: `{ q, opts: [{ t, ok?, why }], explain? }` (a prediction; one option has `ok`).
  - `try`: `{ min, max, step, start, goal, show, task, done, label, aria, unit }` (a slider; passed
    when the value reaches `goal`; "Show me" slides to `show`).
  - `teach`: `{ model, got, replay?: { text, scene } }` (explain it back, then rate yourself).
  - `recall`: `{ qs: [[question, answer], ...] }` (from memory, then reveal).
  `finish.done` is the chapter's id, so finishing the lesson ticks "studied"; `finish.next` is HTML.
- `widgets.js`: one IIFE per lesson that draws the pictures and ends with
  `Lesson.mount(document.getElementById("lesson-<id>"), LESSON_DATA.<id>, VIEWS)`.
- The chapter's part file: `<div class="lesson" id="lesson-<id>"></div>` after the goals box, under
  an `<h3>Watch the lesson first</h3>` and one line. Classes only this lesson uses go in a `<style>`
  at the top of that section, prefixed `ls-`.
- `build.py` adds `assets/lesson.js` and `assets/lesson.css` only to books that have `lessons/`.

### Drawing a scene

`VIEWS[sceneId](stage, api)` draws one scene; `VIEWS.__poster(art)` draws the cover picture.
Draw into `K.svg(stage, "what it shows")` (`K = Lesson.kit`), a 960 by 400 picture (`short: true`
scenes are 960 by 160). Then tell the player what changes when:

| `api.` | Does |
|---|---|
| `beats = { k: fn }` | `fn` runs when sentence `k` of `say` starts (sentences split on . ! ? and a space) |
| `cues = [["exact words", fn]]` | `fn` runs when the voice reaches those words |
| `finish = fn` | the scene's final picture: runs after the narration (or when the reader skips or pauses), once the beats' own timers are done. It must set everything a beat or its timers would |
| `reveal = fn` | runs when an `ask` is answered |
| `drive = v => text` | a `try` slider moved: update the picture, return a few words for screen readers |
| `focus(target, { zoom, pad })` / `unfocus()` | the camera moves and a spotlight rings the target (a node, a list of nodes, or `{ x, y, w, h }`). `zoom: "auto"` fits it; set `node.lsFrame` to the part whose box counts |
| `badge("Example numbers")` | the corner label: say when numbers are illustrative |
| `later(ms, fn)`, `tween(a, b, ms, fn)` | timers and animations that stop when the scene changes |

The kit: `E` (an SVG element; fill and stroke go into `style`, so the look's colours win), `T`
(text), `H` (HTML), `grad`, `hide`, `enter(node, { kind: "up" | "pop" | "left" | "right" | "fade",
delay })`, `drawOn` (a line draws itself), `typeOn`, `count`, `ping`, `drums` (rolling number drums:
a meter, an odometer, a timer), `gauge` (a bar with threshold marks), `callout`. Text classes,
in picture units: `ls-k` (14, caps), `ls-s` (15), `ls-k2` (18, bold), `ls-s2` (18), `ls-h` (22),
`ls-formula` (20, mono), `ls-big` (40).

**The standard for the pictures:**
- Draw real things with real data (the machine, its meter, the sticker, the sensor, the wall, the
  screen the user sees), never boxes and arrows. A toolkit `V.flow` figure is fine for "how the
  parts connect".
- One idea on screen at a time; the camera and spotlight go where the voice is. Something moves or
  appears on every sentence, timed by beats and cues, eased, never jumping.
- Every fact, number and "example"/"guess" label matches the chapter word for word. Change the
  presentation, never the claims; re-check any claim you reword against the code.
- Colours only from the look's variables (`--p1`..`--p6`, `--wc0`..`--wc7`, `--accent`, `--ink`,
  `--ink-2`, `--ink-3`, `--paper`, `--panel`, `--rule`), so all four looks work.
- Nothing overlaps or touches the frame (keep 12 units clear) at any beat; no text smaller than
  `ls-k`. A readout shows the value rounded to the digits it has.

### The voice

Recorded narration, rendered on the user's own computer, is the default; the browser's speech is
the fallback (and the only voice where no audio was rendered).

- `assets/tts/render_lesson.py` renders every clip of every lesson with Kokoro-82M (open weights,
  runs on the CPU, nothing leaves the computer). Setup is about 450 MB: **ask before installing it,
  and never send a book's narration to an online voice service without asking**; the words may
  describe a private codebase. Setup and usage are at the top of the script.
- `python <skill>/assets/tts/render_lesson.py docs/learn/src docs/learn`
  writes `docs/learn/lesson-audio/<id>/<voice>/*.mp3` and `timing.json`; rebuild the book after.
  The voices are **Puck** (`am_puck`, American male, the default) and **Heart** (`af_heart`,
  American female), both offered in the player's Voice menu; Ahraz chose them by ear. Other
  `--voice` flags give other voices; `--scenes 3` records only the first scenes (a one-minute
  preview). To try a new voice, make a `--sample voice_samples/Voice_1_bm_george.mp3` file per
  candidate (default: the first 2 scenes; first letter a/b: American or British, second f/m) and
  send the files to the user to play. Let the user choose by ear; you cannot hear them.
- `spoken` fixes how the voice says tags, file names and numbers ("HC-SR04" is said as letters and
  digits); captions keep the written form.
- Each clip carries a hash of its words. After editing a scene's `say`, re-run the script (it only
  renders what changed); until then that clip falls back to the browser's voice, with a console
  warning.
- The audio files sit next to the HTML and must travel with it. In a claude.ai chat, put the HTML
  and `lesson-audio/` in one zip.

### Check a lesson

1. Build. Without Node.js, check the script in the browser: fetch the page, put its inline script
   into a Blob `<script>`, and read `window.onerror`'s line and column.
2. Choose voice "Off" and step through every scene with Next: let each finish, screenshot it, and
   check one `.ls-cam` is on screen, nothing overlaps or is cut off, and the spotlight fits what it
   rings. Pause mid-scene too: the picture must catch up to the scene's final state.
3. Answer every stop wrong and right; use the slider's "Show me"; finish teach-back and recall.
4. All four looks, theatre mode (F), a phone width, and reduced motion (patch `window.matchMedia` to
   report `reduce`): nothing animates, every final picture still appears.
5. With recorded audio: play two scenes; the caption highlight keeps up, and the beats land on
   their words.
6. The console has no errors.

## Changing this skill

This skill lives at github.com/ahrazkk/project-textbook; commit and push changes there when he asks
for the skill to be updated, and rebuild `project-textbook.zip` in the repo (see its README).
Ahraz also has a copy of this skill uploaded to claude.ai, and that copy is a snapshot. After
changing anything here on his PC, zip this folder as `project-textbook/` (SKILL.md, `assets/`,
`examples/`) into `~/Downloads/project-textbook.zip`, and he uploads that again.

Every book is built from these assets, so a change here reaches every book the next time it is
built. Books already built keep the old copy inlined until they are rebuilt.
