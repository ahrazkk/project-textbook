/* ---------- Lesson player: a narrated, interactive "video overview" of one chapter ----------
   Part of the project-textbook skill (assets/lesson.js + assets/lesson.css). build.py inlines it,
   with the book's lessons (src/lessons/<id>.json) as LESSON_DATA, whenever a book has lessons.
   A book mounts one lesson per chapter from its widgets.js:

       Lesson.mount(document.getElementById("lesson-ch7"), LESSON_DATA.ch7, VIEWS)

   LESSON_DATA.<id> is the lesson's words (scenes, narration, stops) plus, once the voice pipeline
   has run (assets/tts/render_lesson.py), the audio timing of every clip. VIEWS maps each scene id
   to a function (stage, api) that draws the scene's picture and sets api.beats: beat k runs when
   sentence k of the narration starts, so the picture changes as the voice names each part.

   What makes it look like a produced video rather than slides:
     - a 16:9 frame: title band, the picture (a 960 x 400 viewBox), a subtitle band;
     - camera moves (api.focus(target, { zoom })) and a spotlight that glides to what is named;
     - choreographed entrances (kit.enter, kit.drawOn, kit.typeOn, kit.count), all eased;
     - scene transitions, a chapter bar (one segment per scene, sized by its length), theatre view;
     - narration from pre-rendered audio files, with words and beats timed from the audio itself.
   Reduced motion: no camera moves, no draw-on, no transitions; the spotlight still marks the part.
   Browser speech (speechSynthesis) is only a fallback, used when a clip has no audio.
   ASCII only (\u escapes), and never a closing script tag. ---------- */
const Lesson = (function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const VBW = 960;
  const reduced = () => !window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  let uidN = 0;
  const uid = p => (p || "ls") + "-" + (++uidN);

  /* ---- timers: every timer and frame of the scene on screen, so a scene change can cancel them ---- */
  /* beatT: timers a beat started (and the timers those start), so a scene's finish() waits for them and comes last */
  let ctx = { view: [], flow: [], rafs: [], beatT: new Map() }, inBeat = false;
  function later(ms, fn, flow) {
    const c = ctx, d = reduced() && !flow ? Math.min(ms, 60) : ms, track = !flow && inBeat;
    const t = setTimeout(() => {
      if (track) c.beatT.delete(t);
      const was = inBeat; inBeat = track || was;
      try { fn(); } finally { inBeat = was; }
    }, d);
    (flow ? c.flow : c.view).push(t);
    if (track) c.beatT.set(t, Date.now() + d);
    return t;
  }
  function asBeat(fn) { const was = inBeat; inBeat = true; try { fn(); } catch (e) { console.error(e); } finally { inBeat = was; } }
  const EASE = {
    inOut: k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
    out: k => 1 - Math.pow(1 - k, 3),
    back: k => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  };
  function tween(from, to, ms, cb, ease) {
    if (reduced() || ms <= 0) { cb(to); return; }
    const f = ease || EASE.inOut, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / ms); cb(from + (to - from) * f(k)); if (k < 1) ctx.rafs.push(requestAnimationFrame(step)); };
    ctx.rafs.push(requestAnimationFrame(step));
  }

  /* ---- drawing helpers. Fill and stroke go into style: var() colours only work there, and a style
     also wins over the stylesheet's default text colour ---- */
  const STYLED = { fill: 1, stroke: 1, "stop-color": 1 };
  function E(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null) continue;
      if (STYLED[k] && typeof v === "string") e.style.setProperty(k, v); else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  function T(parent, x, y, s, attrs) { const t = E("text", Object.assign({ x: x, y: y }, attrs || {}), parent); t.textContent = s; return t; }
  function H(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  const paint = (node, k, v) => { node.style.setProperty(k, v); return node; };
  const escH = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function svg(stage, label, h) {
    const s = E("svg", { viewBox: "0 0 " + VBW + " " + (h || 400), role: "img", "aria-label": label, class: "ls-svg" });
    stage.appendChild(s); return s;
  }
  function defs(s) { return s.querySelector("defs") || E("defs", {}, s); }
  /* a linear gradient; stops: [[offset, colour, opacity?], ...]; returns "url(#id)" */
  function grad(s, stops, o) {
    o = o || {}; const id = uid("lg");
    const g = E(o.radial ? "radialGradient" : "linearGradient", Object.assign({ id: id }, o.radial ? { cx: o.cx || "50%", cy: o.cy || "40%", r: o.r || "65%" } : { x1: o.x1 || 0, y1: o.y1 || 0, x2: o.x2 || 0, y2: o.y2 == null ? 1 : o.y2 }), defs(s));
    stops.forEach(st => { const n = E("stop", { offset: st[0], "stop-color": st[1] }, g); if (st[2] != null) n.setAttribute("stop-opacity", st[2]); });
    return "url(#" + id + ")";
  }

  /* ---- motion ---- */
  function hide(node) { node.style.visibility = "hidden"; delete node.dataset.in; return node; }
  function wrapped(node) {        // a CSS transform would replace a transform="translate()" attribute, so animate a wrapper
    if (node instanceof SVGElement && node.hasAttribute("transform")) {
      const w = E("g", {}); node.parentNode.insertBefore(w, node); w.appendChild(node); return w;
    }
    return node;
  }
  /* bring a node in: kind "up" (rise and fade), "pop" (scale with a small overshoot), "left", "fade" */
  function enter(node, o) {
    o = o || {};
    if (!node || node.dataset.in) { if (node) node.style.visibility = "visible"; return node; }
    node.dataset.in = "1";
    const run = () => {
      node.style.visibility = "visible";
      if (reduced()) return;
      const t = wrapped(node), kind = o.kind || "up";
      const from = kind === "pop" ? "scale(.8)" : kind === "left" ? "translateX(-16px)" : kind === "right" ? "translateX(16px)" : kind === "fade" ? "none" : "translateY(14px)";
      if (t instanceof SVGElement) { t.style.transformBox = "fill-box"; t.style.transformOrigin = o.origin || "center"; }
      t.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }],
        { duration: o.dur || (kind === "pop" ? 560 : 650), easing: kind === "pop" ? "cubic-bezier(.34,1.56,.64,1)" : "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
    };
    if (o.delay) { node.style.visibility = "hidden"; later(o.delay, run); } else run();
    return node;
  }
  /* draw a stroke on, as if by pen (paths, lines, circles); dashed strokes fade in instead */
  function drawOn(node, o) {
    o = o || {};
    if (!node || node.dataset.in) { if (node) node.style.visibility = "visible"; return node; }
    node.dataset.in = "1";
    if (reduced() || !node.getTotalLength || node.getAttribute("stroke-dasharray")) { delete node.dataset.in; return enter(node, { kind: "fade", delay: o.delay }); }
    const L = node.getTotalLength();
    node.style.visibility = "visible"; node.style.strokeDasharray = L + " " + L; node.style.strokeDashoffset = L;
    const run = () => {
      const a = node.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: o.dur || 900, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" });
      a.onfinish = () => { node.style.strokeDasharray = ""; node.style.strokeDashoffset = ""; a.cancel(); };
    };
    if (o.delay) later(o.delay, run); else run();
    return node;
  }
  /* write a text node out letter by letter */
  function typeOn(node, s, o) {
    o = o || {}; node.style.visibility = "visible"; node.dataset.in = "1";
    if (reduced()) { node.textContent = s; return node; }
    const per = Math.max(12, Math.min(34, (o.dur || 800) / Math.max(1, s.length)));
    let i = 0; node.textContent = "";
    const step = () => { i++; node.textContent = s.slice(0, i); if (i < s.length) later(per, step); };
    later(o.delay || 0, step);
    return node;
  }
  /* count a number up or down: setter(value) */
  function count(from, to, ms, setter) { tween(from, to, ms, setter, EASE.out); }
  /* a brief ring that pulses out from a point (the eye goes to movement) */
  function ping(parent, x, y, tone) {
    if (reduced()) return;
    const c = E("circle", { cx: x, cy: y, r: 8, fill: "none", stroke: tone || "var(--accent)", "stroke-width": 3 }, parent);
    c.style.transformBox = "fill-box"; c.style.transformOrigin = "center";
    c.animate([{ opacity: 0.9, transform: "scale(1)" }, { opacity: 0, transform: "scale(4)" }], { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" }).onfinish = () => c.remove();
  }

  /* ---- generic pictures every book can use ---- */
  /* rolling number drums, like a mechanical hour meter or odometer. o: { digits, decimals, w, h } */
  function drums(parent, x, y, o) {
    o = o || {};
    const n = o.digits || 5, dec = o.decimals || 0, cw = o.w || 34, ch = o.h || 48, gap = 4, fs = Math.round(ch * 0.62);
    const g = E("g", { transform: "translate(" + x + "," + y + ")", class: "ls-drums" }, parent);
    const s = parent.ownerSVGElement || parent, cells = [];
    const shade = grad(s, [[0, "#000", 0.35], [0.22, "#000", 0], [0.78, "#000", 0], [1, "#000", 0.35]]);
    for (let i = 0; i < n + dec; i++) {
      const cx = i * (cw + gap) + (i >= n ? 6 : 0), frac = i >= n;
      E("rect", { x: cx, y: 0, width: cw, height: ch, rx: 4, class: frac ? "ls-drum-bg ls-drum-frac" : "ls-drum-bg" }, g);
      /* a nested svg is the window: it clips the strip, and (unlike a clip-path) keeps the strip out of the
         group's bounding box, so a spotlight on the meter fits the meter */
      const win = E("svg", { x: cx, y: 0, width: cw, height: ch, viewBox: "0 0 " + cw + " " + ch, overflow: "hidden" }, g), inner = E("g", {}, win);
      for (let d = 0; d <= 10; d++) T(inner, cw / 2, ch / 2 + fs * 0.36 + d * ch, String(d % 10), { class: frac ? "ls-drum-d ls-drum-fd" : "ls-drum-d", "text-anchor": "middle", style: "font-size:" + fs + "px" });
      E("rect", { x: cx, y: 0, width: cw, height: ch, rx: 4, fill: shade, "pointer-events": "none" }, g);
      cells.push(inner);
    }
    if (dec) E("circle", { cx: n * (cw + gap) + 1, cy: ch - 7, r: 2.6, class: "ls-drum-dot" }, g);
    function set(v) {
      const total = n + dec, scaled = Math.max(0, v) * Math.pow(10, dec);
      for (let i = 0; i < total; i++) {
        const p = total - 1 - i, unit = Math.pow(10, p), rem = scaled % unit, base = Math.floor(scaled / unit) % 10;
        const t = p === 0 ? scaled - Math.floor(scaled) : Math.max(0, rem - (unit - 1));
        cells[i].setAttribute("transform", "translate(0," + (-(base + t) * ch).toFixed(2) + ")");
      }
    }
    set(o.start || 0);
    return { g: g, set: set, roll: (from, to, ms) => tween(from, to, ms, set, EASE.inOut), width: (n + dec) * (cw + gap) + (dec ? 6 : 0) };
  }
  /* a horizontal gauge with threshold marks. o: { h, max, marks: [{ at, tone, label }], toneOf(v), label, pct } */
  function gauge(parent, x, y, w, o) {
    o = o || {};
    const MAX = o.max || 1, h = o.h || 26, s = parent.ownerSVGElement || parent;
    const g = E("g", { transform: "translate(" + x + "," + y + ")" }, parent), X = v => w * Math.min(v, MAX) / MAX;
    if (o.label) T(g, 0, -12, o.label, { class: "ls-k" });
    E("rect", { x: 0, y: 0, width: w, height: h, rx: h / 2, class: "ls-gauge-bg" }, g);
    for (let k = 1; k < 10; k++) E("line", { x1: X(k * MAX / 10), x2: X(k * MAX / 10), y1: h - 6, y2: h - 2, class: "ls-gauge-tick" }, g);
    const fillG = E("g", {}, g), clip = uid("gc");
    E("rect", { x: 0, y: 0, width: w, height: h, rx: h / 2 }, E("clipPath", { id: clip }, defs(s)));
    fillG.setAttribute("clip-path", "url(#" + clip + ")");
    const fill = E("rect", { x: 0, y: 0, width: w, height: h, class: "ls-gauge-fill" }, fillG);
    E("rect", { x: 0, y: 0, width: w, height: h / 2, fill: "#fff", "fill-opacity": 0.18 }, fillG);
    fill.style.transformBox = "fill-box"; fill.style.transformOrigin = "0 50%"; fill.style.transform = "scaleX(0)";
    (o.marks || []).forEach(m => {
      E("line", { x1: X(m.at), x2: X(m.at), y1: -6, y2: h + 6, stroke: m.tone, "stroke-width": m.weight || 2.5, "stroke-dasharray": m.dash || null }, g);
      if (m.label) T(g, X(m.at) + (m.anchor === "start" ? 5 : -5), h + 22, m.label, { class: "ls-tick", "text-anchor": m.anchor || "end" });
    });
    const pctT = T(g, w + 14, h / 2 + 7, "", { class: "ls-pct" });
    E("rect", { x: -4, y: o.label ? -30 : -10, width: w + 84, height: h + (o.label ? 30 : 10) + 30, fill: "none", stroke: "none", "pointer-events": "none" }, g);  // a fixed box (room for "100%"), so a spotlight does not shrink or grow with the number
    let cur = 0;
    function set(v, tone) {
      cur = v;
      fill.style.transform = "scaleX(" + (Math.max(0, Math.min(v, MAX)) / MAX).toFixed(4) + ")";
      paint(fill, "fill", tone || (o.toneOf ? o.toneOf(v) : "var(--accent)"));
      pctT.textContent = o.pct === false ? "" : Math.round(v * 100) + "%";
    }
    set(0);
    return { g: g, set: set, get: () => cur, x: X };
  }
  /* a callout: a dot on the thing, a leader drawn on, and a label. o: { at:[x,y], to:[x,y], title, sub, tone, anchor } */
  function callout(parent, o) {
    const g = E("g", { class: "ls-callout" }, parent), tone = o.tone || "var(--accent)";
    const mid = o.elbow ? [o.to[0], o.at[1]] : null;
    const d = "M" + o.at[0] + "," + o.at[1] + (mid ? " L" + mid[0] + "," + mid[1] : "") + " L" + o.to[0] + "," + o.to[1];
    const line = E("path", { d: d, fill: "none", stroke: tone, "stroke-width": 1.6 }, g);
    const dot = E("circle", { cx: o.at[0], cy: o.at[1], r: 4.5, fill: tone }, g);
    const ta = o.anchor || "start", dx = ta === "start" ? 8 : ta === "end" ? -8 : 0;
    const t1 = T(g, o.to[0] + dx, o.to[1] + 5, o.title || "", { class: "ls-k2", "text-anchor": ta });
    const t2 = o.sub ? T(g, o.to[0] + dx, o.to[1] + 26, o.sub, { class: "ls-s", "text-anchor": ta }) : null;
    hide(g);
    return { g: g, show(delay) { const d0 = delay || 0; later(d0, () => { g.style.visibility = "visible"; g.dataset.in = "1"; enter(dot, { kind: "pop" }); drawOn(line, { dur: 500 }); enter(t1, { delay: 300, kind: ta === "end" ? "right" : "left" }); if (t2) enter(t2, { delay: 420 }); }); } };
  }

  /* ---- text: sentences and the spoken form ---- */
  function sentences(text) {                  // split on . ! ? followed by a space (so 0.80 stays whole)
    const out = [], re = /[\s\S]*?[.!?]+["'\u201d)]*(?:\s+|$)/g; let m, end = 0;
    while ((m = re.exec(text)) && m[0]) { out.push({ text: m[0], start: m.index }); end = m.index + m[0].length; if (end >= text.length) break; }
    if (end < text.length) out.push({ text: text.slice(end), start: end });
    return out;
  }
  const wordCount = s => s.split(/\s+/).filter(Boolean).length;
  function hash(s) {                           // FNV-1a over UTF-16 units; render_lesson.py computes the same
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  /* the words the voice says, with each spoken word mapped back to the caption's character index */
  function spokenForm(chunk, SPOKEN) {
    const re = /\S+/g; let m, out = ""; const map = [];
    while ((m = re.exec(chunk))) {
      let w = m[0];
      for (const k in SPOKEN) if (w.indexOf(k) === 0) { w = SPOKEN[k] + w.slice(k.length); break; }
      if (out) out += " ";
      map.push([out.length, m.index]); out += w;
    }
    return { text: out, map: map };
  }
  /* the text of every clip a lesson can speak: the narration, each answer's feedback, a drag's "done" */
  function clipText(sc, key) {
    if (key === sc.id) return sc.say;
    const st = sc.stop || {}, m = /\.a(\d+)$/.exec(key);
    if (m && st.opts) { const o = st.opts[+m[1]]; return (o.ok ? "Right. " : "Not quite. ") + o.why + (st.explain ? " " + st.explain : ""); }
    if (/\.done$/.test(key)) return st.done || "";
    return "";
  }

  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.5v14H6zM20 5v14L9.5 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5H18v14h-2.5zM4 5v14l10.5-7z"/></svg>',
    replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1.5L7 6l5 4.5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
    cc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm7.5 5.2a3 3 0 1 0 0 3.6l-1.4-.9a1.4 1.4 0 1 1 0-1.8zm7 0a3 3 0 1 0 0 3.6l-1.4-.9a1.4 1.4 0 1 1 0-1.8z"/></svg>',
    text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v2H4zm0 4h16v2H4zm0 4h16v2H4zm0 4h10v2H4z"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z"/></svg>',
    exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h2v7H3V8h5zm6 0h2v5h5v2h-7zM3 14h7v7H8v-5H3zm11 0h7v2h-5v5h-2z"/></svg>',
    stop: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l6 6-6 6-6-6z"/></svg>',
  };
  const fmtTime = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };

  /* ============================== the player ============================== */
  function mount(root, def, VIEWS) {
    if (!root || !def) return;
    const SC = def.scenes, SPOKEN = def.spoken || {}, AUD = def.audio || null;
    const myCtx = { view: [], flow: [], rafs: [], beatT: new Map() };
    const own = () => { ctx = myCtx; };
    own();
    function clearView() { myCtx.view.forEach(clearTimeout); myCtx.view.length = 0; myCtx.rafs.forEach(cancelAnimationFrame); myCtx.rafs.length = 0; myCtx.beatT.clear(); }
    function clearFlow() { myCtx.flow.forEach(clearTimeout); myCtx.flow.length = 0; }

    /* ---- saved state (this browser only) ---- */
    const KEY = "lesson." + def.id;
    const saved = store.get(KEY, {});
    const S = { at: Math.min(saved.at || 0, SC.length - 1), seen: saved.seen || 0, answers: saved.answers || {}, teach: saved.teach || "", rating: saved.rating || "", finished: !!saved.finished };
    const save = () => store.set(KEY, { at: S.at, seen: S.seen, answers: S.answers, teach: S.teach, rating: S.rating, finished: S.finished });
    const passed = sc => !sc.stop || S.answers[sc.id] != null;

    /* ---- voices: rendered audio first, the browser's speech as a fallback ---- */
    const synth = ("speechSynthesis" in window) ? window.speechSynthesis : null;
    const audioVoices = AUD && AUD.voices ? Object.keys(AUD.voices) : [];
    let rate = store.get(KEY + ".rate", 1), voicePick = store.get("lesson.voice", "");
    let captionsOn = store.get("lesson.cc", true);
    const englishVoices = () => synth ? synth.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang)) : [];
    function currentVoice() {         // "a:<id>" rendered audio, "s:<name>" browser speech, "off"
      if (voicePick === "off") return "off";
      if (/^a:/.test(voicePick) && audioVoices.indexOf(voicePick.slice(2)) >= 0) return voicePick;
      if (/^s:/.test(voicePick) && synth) return voicePick;
      if (audioVoices.length) return "a:" + (AUD.default && audioVoices.indexOf(AUD.default) >= 0 ? AUD.default : audioVoices[0]);
      return synth ? "s:" : "off";
    }
    function clip(key, text) {        // the rendered clip for this text, if its words still match
      const v = currentVoice(); if (!/^a:/.test(v)) return null;
      const c = AUD.voices[v.slice(2)].clips[key];
      if (!c) return null;
      if (c.h !== hash(text)) { if (!clip.warned) { clip.warned = 1; console.warn("lesson " + def.id + ": audio for " + key + " was rendered from different words; re-run render_lesson.py. Using browser speech."); } return null; }
      return c;
    }
    function pickSynthVoice() {
      const vs = englishVoices(); if (!vs.length) return null;
      const want = /^s:/.test(voicePick) ? voicePick.slice(2) : "";
      const named = vs.find(v => v.name === want); if (named) return named;
      const local = vs.filter(v => v.localService), pool = local.length ? local : vs;
      return pool.find(v => /natural/i.test(v.name)) || pool.find(v => /en[-_]CA/i.test(v.lang)) || pool.find(v => /en[-_]US/i.test(v.lang)) || pool[0];
    }
    const audio = new Audio(); audio.preload = "auto";
    if ("preservesPitch" in audio) audio.preservesPitch = true;
    let aud = null;                   // { my, clip, hooks } while a rendered clip is loaded
    const keep = [];                  // Chrome drops onend for utterances that were garbage-collected

    /* Says one clip. hooks: onChunk(k) as sentence k starts, onWord(captionIndex), onTime(fraction), onDone().
       silent: pace by reading speed instead of speaking (no voice, or Step mode). */
    function speak(key, text, hooks, my, silent) {
      const chunks = sentences(text), v = currentVoice();
      const paced = (from) => {
        let t = 0; const total = chunks.reduce((n, c) => n + wordCount(c.text), 0) / 2.6 * 1000 / rate;
        for (let j = from; j < chunks.length; j++) {
          const jj = j, t0 = t;
          later(t, () => { if (my === token) { if (hooks.onChunk) hooks.onChunk(jj); if (hooks.onTime) hooks.onTime(t0 / Math.max(1, total)); } }, true);
          t += wordCount(chunks[j].text) / 2.6 * 1000 / rate;
        }
        later(Math.max(2600, t + 600), () => { if (my === token) { if (hooks.onTime) hooks.onTime(1); if (hooks.onDone) hooks.onDone(); } }, true);
      };
      if (silent || v === "off") { paced(0); return; }
      const c = clip(key, text);
      if (c) {
        aud = { my: my, clip: c, hooks: hooks, k: -1, w: -1 };
        audio.src = (AUD.base || "") + c.file; audio.playbackRate = rate;
        audio.onended = () => { if (aud && aud.my === my && my === token) { aud.done = true; if (hooks.onTime) hooks.onTime(1); if (hooks.onDone) hooks.onDone(); } };
        audio.onerror = () => {           // the file is missing here (book opened without its audio folder)
          if (!aud || aud.my !== my || aud.failed) return;
          aud.failed = true; console.warn("lesson " + def.id + ": could not play " + audio.src + "; using browser speech");
          if (my === token) synthSay(chunks, 0, hooks, my, paced);
        };
        audio.play().then(() => tick(my)).catch(err => { if (err && err.name === "NotAllowedError") { playing = false; updateChrome(); } });
        return;
      }
      if (synth && /^s:/.test(v)) { synthSay(chunks, 0, hooks, my, paced); return; }
      paced(0);
    }
    function tick(my) {
      if (!aud || aud.my !== my || my !== token) return;
      const c = aud.clip, t = audio.currentTime;
      let k = 0; while (k + 1 < c.s.length && c.s[k + 1][0] <= t + 0.02) k++;
      if (k !== aud.k && t + 0.02 >= c.s[k][0]) { for (let j = aud.k + 1; j <= k; j++) if (aud.hooks.onChunk) aud.hooks.onChunk(j); aud.k = k; }
      let w = -1; for (let j = 0; j < c.w.length && c.w[j][0] <= t + 0.03; j++) w = j;
      if (w !== aud.w && w >= 0) { aud.w = w; if (aud.hooks.onWord) aud.hooks.onWord(c.w[w][1]); }
      if (aud.hooks.onTime) aud.hooks.onTime(Math.min(1, t / (c.dur || audio.duration || 1)));
      if (!audio.paused && !audio.ended) myCtx.rafs.push(requestAnimationFrame(() => tick(my)));
    }
    function synthSay(chunks, from, hooks, my, paced) {
      if (!synth) { paced(from); return; }
      synth.cancel();
      let k = from;
      const next = () => {
        if (my !== token) return;
        if (k >= chunks.length) { if (hooks.onTime) hooks.onTime(1); if (hooks.onDone) hooks.onDone(); return; }
        const idx = k, c = chunks[k++], sp = spokenForm(c.text, SPOKEN), u = new SpeechSynthesisUtterance(sp.text), v = pickSynthVoice();
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-CA";
        u.rate = rate; let ended = false;
        const fin = () => { if (ended) return; ended = true; next(); };
        u.onstart = () => { if (my === token) { if (hooks.onChunk) hooks.onChunk(idx); if (hooks.onTime) hooks.onTime(idx / chunks.length); } };
        u.onboundary = e => {
          if (my !== token || !hooks.onWord) return;
          let ci = 0; for (const p of sp.map) { if (p[0] <= e.charIndex) ci = p[1]; else break; }
          hooks.onWord(c.start + ci);
        };
        u.onend = fin;
        u.onerror = e => {
          if (ended) return;
          if (e.error === "interrupted" || e.error === "canceled") return fin();
          ended = true; voicePick = "off"; fillVoices();      // stop retrying a broken engine
          if (my === token) paced(idx);
        };
        keep.push(u); if (keep.length > 20) keep.shift();
        later(sp.text.length * 95 / rate + 5000, fin, true);   // safety net if onend never fires
        synth.speak(u);
      };
      next();
    }
    function hush() { if (synth) synth.cancel(); audio.pause(); aud = null; }

    /* ---- the page parts ---- */
    root.innerHTML = ""; root.classList.add("ls-root");
    const mins = () => {
      const v = currentVoice();
      if (/^a:/.test(v)) return Math.max(1, Math.round(SC.reduce((n, sc) => { const c = AUD.voices[v.slice(2)].clips[sc.id]; return n + (c ? c.dur : wordCount(sc.say) / 2.6); }, 0) / 60 + 2));
      return Math.round(SC.reduce((n, sc) => n + wordCount(sc.say), 0) / 150 + 2);
    };
    const nStops = SC.filter(sc => sc.stop).length;

    const poster = H("div", "ls-poster");
    poster.innerHTML =
      '<div class="ls-wrap"><div class="ls-frame ls-poster-frame"><div class="ls-poster-art"></div>' +
      '<div class="ls-poster-text"><p class="ls-eyebrow"></p><h3></h3><p class="ls-blurb"></p></div>' +
      '<button type="button" class="ls-bigplay" data-go="play" aria-label="Play the lesson with voice">' + ICON.play + '</button></div></div>' +
      '<div class="ls-introbtns"><button type="button" class="ls-btn ls-primary" data-go="play">' + ICON.play + ' Play with voice</button>' +
      '<button type="button" class="ls-btn" data-go="step">Read along, no voice</button><span class="ls-resume"></span></div>';
    poster.querySelector("h3").textContent = def.title;
    poster.querySelector(".ls-blurb").textContent = def.blurb || "";
    const setEyebrow = () => { poster.querySelector(".ls-eyebrow").textContent = "Lesson \u00b7 " + SC.length + " scenes \u00b7 " + nStops + " stops \u00b7 about " + mins() + " minutes"; };
    setEyebrow();
    if (VIEWS.__poster) { try { VIEWS.__poster(poster.querySelector(".ls-poster-art")); } catch (e) { console.error(e); } }

    const player = H("div", "ls-player"); player.hidden = true;
    player.innerHTML =
      '<div class="ls-wrap"><div class="ls-frame">' +
        '<div class="ls-band"><span class="ls-kick"><b class="ls-kn"></b><span class="ls-kt"></span></span><span class="ls-badge"></span></div>' +
        '<div class="ls-view"><div class="ls-spot" aria-hidden="true"></div></div>' +
        '<div class="ls-sub" aria-hidden="true"></div>' +
        '<div class="ls-wait-pill" hidden>Your turn \u2193</div>' +
      '</div>' +
      '<div class="ls-chapters" role="group" aria-label="Scenes"></div>' +
      '<div class="ls-bar">' +
        '<button type="button" class="ls-ib" data-c="back" aria-label="Previous scene" title="Previous scene (\u2190)">' + ICON.prev + '</button>' +
        '<button type="button" class="ls-ib ls-ib-main" data-c="play" aria-label="Play">' + ICON.play + '</button>' +
        '<button type="button" class="ls-ib" data-c="next" aria-label="Next scene" title="Next scene (\u2192)">' + ICON.next + '</button>' +
        '<span class="ls-time" aria-live="off"></span>' +
        '<span class="ls-sp"></span>' +
        '<label class="ls-opt">Voice <select data-c="voice"></select></label>' +
        '<label class="ls-opt">Speed <select data-c="rate"><option value="0.85">0.85\u00d7</option><option value="1">1\u00d7</option><option value="1.15">1.15\u00d7</option><option value="1.3">1.3\u00d7</option><option value="1.5">1.5\u00d7</option></select></label>' +
        '<button type="button" class="ls-ib" data-c="cc" aria-label="Subtitles" title="Subtitles (C)">' + ICON.cc + '</button>' +
        '<button type="button" class="ls-ib" data-c="script" aria-label="Transcript" title="Transcript">' + ICON.text + '</button>' +
        '<button type="button" class="ls-ib" data-c="full" aria-label="Theatre view" title="Theatre view (F)">' + ICON.full + '</button>' +
      '</div></div>' +
      '<div class="ls-stop" hidden></div>' +
      '<div class="ls-script" hidden><p class="ls-script-k">Transcript</p><p class="ls-cap"></p></div>' +
      '<p class="ls-hint">Keys: \u2190 \u2192 scenes \u00b7 space play/pause \u00b7 F theatre \u00b7 C subtitles</p>';
    root.append(poster, player);
    root.tabIndex = -1;

    const $ = s => player.querySelector(s);
    const frame = $(".ls-frame"), view = $(".ls-view"), spot = $(".ls-spot"), sub = $(".ls-sub"), kn = $(".ls-kn"), kt = $(".ls-kt"), badgeEl = $(".ls-badge");
    const chapters = $(".ls-chapters"), timeEl = $(".ls-time"), stopBox = $(".ls-stop"), script = $(".ls-script"), cap = $(".ls-cap"), waitPill = $(".ls-wait-pill");
    const q = s => player.querySelector('[data-c="' + s + '"]');
    const bPlay = q("play"), bNext = q("next"), bBack = q("back"), sVoice = q("voice"), sRate = q("rate"), bCC = q("cc"), bScript = q("script"), bFull = q("full");
    sRate.value = String(rate);
    let scriptOpen = store.get("lesson.script", false);

    function fillVoices() {
      const vs = englishVoices();
      let h = "";
      if (audioVoices.length) h += '<optgroup label="Recorded (natural)">' + audioVoices.map(id => '<option value="a:' + escH(id) + '">' + escH(AUD.voices[id].label || id) + "</option>").join("") + "</optgroup>";
      if (vs.length) h += '<optgroup label="Browser speech">' + vs.map(v => '<option value="s:' + escH(v.name) + '">' + escH(v.name.replace(/^Microsoft /, "")) + (v.localService ? "" : " (online)") + "</option>").join("") + "</optgroup>";
      h += '<option value="off">Off (subtitles only)</option>';
      sVoice.innerHTML = h;
      const v = currentVoice();
      sVoice.value = v === "s:" ? "s:" + ((pickSynthVoice() || {}).name || "") : v;
      if (sVoice.selectedIndex < 0) sVoice.value = "off";
    }
    fillVoices();
    if (synth) { if (synth.addEventListener) synth.addEventListener("voiceschanged", fillVoices); else synth.onvoiceschanged = fillVoices; }

    /* ---- chapter bar: one segment per scene, as long as its narration ---- */
    const durOf = sc => { const v = currentVoice(), c = /^a:/.test(v) ? AUD.voices[v.slice(2)].clips[sc.id] : null; return c ? c.dur : wordCount(sc.say) / 2.6; };
    let durs = [];
    function buildChapters() {
      durs = SC.map(durOf); chapters.innerHTML = "";
      SC.forEach((sc, i) => {
        const b = H("button", "ls-seg"); b.type = "button"; b.style.flexGrow = Math.max(4, durs[i]).toFixed(1);
        b.setAttribute("aria-label", "Scene " + (i + 1) + ": " + sc.title + (sc.stop ? " (has a stop)" : ""));
        b.innerHTML = '<span class="ls-seg-fill"></span>' + (sc.stop ? '<span class="ls-seg-stop">' + ICON.stop + "</span>" : "") + '<span class="ls-seg-tip">' + (i + 1) + ". " + escH(sc.title) + "</span>";
        b.addEventListener("click", () => { if (i <= S.seen) { go(i); } });
        chapters.appendChild(b);
      });
    }
    buildChapters();
    let frac = 0;
    function setProgress(f) {
      frac = Math.max(0, Math.min(1, f));
      chapters.querySelectorAll(".ls-seg").forEach((b, i) => { b.firstChild.style.transform = "scaleX(" + (i < S.at ? 1 : i === S.at ? frac : 0) + ")"; });
      const total = durs.reduce((a, b) => a + b, 0), el = durs.slice(0, S.at).reduce((a, b) => a + b, 0) + frac * (durs[S.at] || 0);
      timeEl.textContent = fmtTime(el) + " / " + fmtTime(total);
    }

    /* ---- camera and spotlight ---- */
    let cam = null, scene = null, focusT = null, focusO = null;
    function camSet(s, tx, ty, instant) {
      if (!cam) return;
      cam.style.transition = instant || reduced() ? "none" : "";
      cam.style.transform = "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) scale(" + s.toFixed(4) + ")";
    }
    function rectOf(target) {          // the target's box in the scene's own (unzoomed) pixels
      const sr = scene.getBoundingClientRect(), k = sr.width / scene.offsetWidth || 1;
      if (Array.isArray(target) && typeof target[0] === "number") target = { x: target[0], y: target[1], w: target[2], h: target[3] };
      if (target && target.w != null && !(target instanceof Element)) {
        const u = scene.offsetWidth / VBW; return { x: target.x * u, y: target.y * u, w: target.w * u, h: target.h * u };
      }
      const list = (Array.isArray(target) ? target : [target]).filter(Boolean);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      list.forEach(n => { const r = (n.lsFrame || n).getBoundingClientRect(); /* n.lsFrame: the part whose box counts */ if (!r.width && !r.height) return; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
      if (x0 > x1) return null;
      return { x: (x0 - sr.left) / k, y: (y0 - sr.top) / k, w: (x1 - x0) / k, h: (y1 - y0) / k };
    }
    /* api.focus(target, { zoom: 1.6 | "auto" | 0, pad, veil: true }). target: an element, a list of
       elements, or a box { x, y, w, h } in the scene's 960-wide units. focus(null) resets. */
    function focus(target, o, instant) {
      if (!scene) return;
      focusT = target; focusO = o || {};
      if (!target) { camSet(1, 0, 0, instant); spot.classList.remove("on"); return; }
      const r = rectOf(target); if (!r) return;
      const W = view.clientWidth, Hh = view.clientHeight, pad = focusO.pad == null ? 12 : focusO.pad, inset = 3;
      let s = 1, tx = 0, ty = 0;
      if (focusO.zoom && !reduced()) {
        s = focusO.zoom === "auto" ? Math.max(1, Math.min(2.2, W * 0.66 / r.w, Hh * 0.7 / r.h)) : focusO.zoom;
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        tx = Math.max(W - W * s, Math.min(0, W / 2 - cx * s)); ty = Math.max(Hh - Hh * s, Math.min(0, Hh / 2 - cy * s));
      }
      camSet(s, tx, ty, instant);
      spot.style.transition = instant || reduced() ? "none" : "";
      const L0 = Math.max(inset, tx + r.x * s - pad), T0 = Math.max(inset, ty + r.y * s - pad);         // keep the ring inside the frame
      const R0 = Math.min(W - inset, tx + (r.x + r.w) * s + pad), B0 = Math.min(Hh - inset, ty + (r.y + r.h) * s + pad);
      spot.style.left = L0.toFixed(1) + "px"; spot.style.top = T0.toFixed(1) + "px";
      spot.style.width = Math.max(0, R0 - L0).toFixed(1) + "px"; spot.style.height = Math.max(0, B0 - T0).toFixed(1) + "px";
      spot.classList.toggle("noveil", focusO.veil === false);
      spot.classList.add("on");
      if (!reduced()) { spot.classList.remove("ping"); void spot.offsetWidth; spot.classList.add("ping"); }
    }
    if (window.ResizeObserver) new ResizeObserver(() => { if (focusT) focus(focusT, focusO, true); }).observe(view);

    /* ---- captions: the subtitle line under the picture and the full transcript ---- */
    let chunks = [], curChunk = -1;
    function renderCaption(text) {
      chunks = sentences(text); curChunk = -1;
      cap.innerHTML = "";
      const re = /\S+/g; let m;
      while ((m = re.exec(text))) { const sp = H("span"); sp.textContent = m[0]; sp.dataset.s = m.index; cap.appendChild(sp); cap.appendChild(document.createTextNode(" ")); }
      sub.innerHTML = ""; sub.classList.remove("on");
    }
    function showSub(k) {
      if (k === curChunk || !chunks[k]) return;
      curChunk = k; const c = chunks[k];
      sub.innerHTML = "";
      const line = H("span", "ls-sub-line"), re = /\S+/g; let m;
      while ((m = re.exec(c.text))) { const sp = H("span"); sp.textContent = m[0]; sp.dataset.s = c.start + m.index; line.appendChild(sp); line.appendChild(document.createTextNode(" ")); }
      sub.appendChild(line); sub.classList.toggle("on", captionsOn);
      if (!reduced()) line.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    }
    function markWord(ix, subOnly) {
      (subOnly ? [sub] : [cap, sub]).forEach(box => {
        let hit = null;
        if (!subOnly && ix >= 0) fireCues(ix);
        box.querySelectorAll("span[data-s]").forEach(sp => { const s0 = +sp.dataset.s; sp.classList.toggle("said", ix >= 0 && s0 < ix); sp.classList.remove("on"); if (s0 <= ix) hit = sp; });
        if (hit && ix >= 0) hit.classList.add("on");
      });
    }

    /* ---- flow ---- */
    let playing = false, token = 0, spoken = false, api = {}, fired = new Set(), cues = [];
    /* api.cues = [["words in the narration", fn], ...]: fn runs as the voice reaches those words (from the
       audio's word timing; without word timing, at about that point of the sentence). Searched in order. */
    function resolveCues(sc) {
      cues = []; let from = 0;
      (api.cues || []).forEach(c => {
        const ix = sc.say.indexOf(c[0], from);
        if (ix < 0) { console.warn("lesson " + def.id + ", scene " + sc.id + ": cue not found in the narration: " + c[0]); return; }
        from = ix + 1; cues.push({ ix: ix, fn: c[1], done: false });
      });
    }
    function fireCues(ix) { cues.forEach(c => { if (!c.done && c.ix <= ix) { c.done = true; asBeat(c.fn); } }); }
    function chunkStart(k, sayIt) {          // sentence k of the scene's narration starts
      beat(k); if (sayIt) showSub(k);
      const c = chunks[k]; if (!c) return;
      const ac = aud && aud.clip && aud.clip.s[k], ms = (ac ? (ac[1] - ac[0]) : wordCount(c.text) / 2.6) * 1000 / rate;
      cues.forEach(q => { if (!q.done && q.ix >= c.start && q.ix < c.start + c.text.length) later((q.ix - c.start) / c.text.length * ms + (ac ? 450 : 0), () => fireCues(q.ix), true); });
    }
    function beat(k) {                     // run every beat up to sentence k that hasn't run yet
      const b = api.beats || {};
      Object.keys(b).map(Number).sort((x, y) => x - y).forEach(j => { if (j <= k && !fired.has(j)) { fired.add(j); asBeat(b[j]); } });
    }
    const allBeats = () => {               // catch up: run every beat, then finish() once the beats' own timers are done
      beat(99); fireCues(1e9);
      const fin = api.finish; if (!fin) return;
      const untracked = (ms, fn) => { const was = inBeat; inBeat = false; later(ms, fn); inBeat = was; };
      const settle = () => {
        if (myCtx.beatT.size) { const wait = Math.max(...myCtx.beatT.values()) - Date.now(); untracked(Math.max(30, wait + 30), settle); return; }
        try { fin(); } catch (e) { console.error(e); }
      };
      untracked(0, settle);
    };
    function updateChrome() {
      const sc = SC[S.at];
      kn.textContent = ("0" + (S.at + 1)).slice(-2); kt.textContent = sc.title;
      bBack.disabled = S.at === 0;
      bNext.disabled = S.at === SC.length - 1 || !passed(sc);
      bNext.title = passed(sc) ? "Next scene (\u2192)" : "Answer the question below first";
      bPlay.innerHTML = playing ? ICON.pause : ICON.play; bPlay.setAttribute("aria-label", playing ? "Pause" : "Play"); bPlay.title = (playing ? "Pause" : "Play") + " (space)";
      chapters.querySelectorAll(".ls-seg").forEach((d, i) => { d.classList.toggle("on", i === S.at); d.classList.toggle("seen", i <= S.seen); d.disabled = i > S.seen; });
      bCC.classList.toggle("on", captionsOn); bCC.setAttribute("aria-pressed", captionsOn);
      bScript.classList.toggle("on", scriptOpen); bScript.setAttribute("aria-pressed", scriptOpen);
      script.hidden = !scriptOpen;
      sub.classList.toggle("on", captionsOn && curChunk >= 0);
      player.classList.toggle("ls-playing", playing);
    }
    function makeApi() {
      return {
        beats: {}, finish: null, reveal: null, drive: null,
        focus: (t, o) => focus(t, o), unfocus: () => focus(null),
        badge: s => { badgeEl.textContent = s || ""; badgeEl.hidden = !s; },
        later: (ms, fn) => later(ms, fn), tween: tween,
      };
    }
    function swapScene(sc) {
      view.querySelectorAll(".ls-cam.ls-leaving").forEach(n => n.remove());
      const old = view.querySelector(".ls-cam");
      if (old) {                       // fade the old scene out; the timer also removes it where animations are paused (a hidden tab)
        old.classList.add("ls-leaving");
        if (reduced()) old.remove();
        else { old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-in", fill: "forwards" }); setTimeout(() => old.remove(), 300); }
      }
      cam = H("div", "ls-cam"); scene = H("div", "ls-scene"); cam.appendChild(scene);
      view.insertBefore(cam, spot);
      frame.classList.toggle("ls-short", !!sc.short);
      focusT = null; spot.classList.remove("on"); spot.style.transition = "none";
      if (!reduced()) scene.animate([{ opacity: 0, transform: "scale(1.035)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: old ? 180 : 0, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
      const band = frame.querySelector(".ls-kick");
      if (!reduced()) band.animate([{ opacity: 0, transform: "translateX(-18px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 220, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
      return scene;
    }
    function go(i) {
      own(); token++; clearView(); clearFlow(); hush();
      S.at = Math.max(0, Math.min(SC.length - 1, i)); S.seen = Math.max(S.seen, S.at); save();
      const sc = SC[S.at];
      const stage = swapScene(sc);
      api = makeApi(); api.badge(""); fired = new Set();
      try { (VIEWS[sc.id] || (() => {}))(stage, api); } catch (e) { console.error("lesson scene " + sc.id, e); }
      renderCaption(sc.say); resolveCues(sc); renderStop(sc); waitPill.hidden = true;
      spoken = false; setProgress(0); updateChrome();
      if (playing) narrate();
      else { const my = token; speak(sc.id, sc.say, { onChunk: k => chunkStart(k, true), onTime: setProgress, onDone: () => { if (my === token) { spoken = true; allBeats(); later(1500, () => { if (my === token) sub.classList.remove("on"); }, true); } } }, my, true); }
    }
    function narrate() {
      const my = token, sc = SC[S.at];
      speak(sc.id, sc.say, { onChunk: k => chunkStart(k, true), onWord: markWord, onTime: setProgress, onDone: () => afterSay(my) }, my);
    }
    function afterSay(my) {
      if (my !== token) return;
      spoken = true; allBeats(); setProgress(1);
      later(900, () => { if (my === token) { sub.classList.remove("on"); markWord(-1); } }, true);
      const sc = SC[S.at];
      if (!passed(sc)) { stopBox.classList.add("ls-wait"); waitPill.hidden = false; return; }
      if (playing && S.at < SC.length - 1) later(1200, () => { if (my === token) go(S.at + 1); }, true);
      if (playing && S.at === SC.length - 1) { playing = false; updateChrome(); }
    }
    function onPassed(key, sayText) {
      save(); updateChrome(); stopBox.classList.remove("ls-wait"); waitPill.hidden = true;
      const my = ++token; clearFlow(); hush(); allBeats();
      const cont = () => {
        if (my !== token || !playing) return;
        if (S.at < SC.length - 1) later(1400, () => { if (my === token) go(S.at + 1); }, true); else { playing = false; updateChrome(); }
      };
      if (sayText && playing && currentVoice() !== "off") speak(key, sayText, { onChunk: k => { renderCaptionFor(sayText); showSub(k); }, onWord: ix => markWord(ix, true), onDone: cont }, my);
      else cont();
    }
    let extraText = "";
    function renderCaptionFor(t) { if (extraText !== t) { extraText = t; chunks = sentences(t); curChunk = -1; } }
    function play() {
      own();
      if (S.at === SC.length - 1 && passed(SC[S.at]) && spoken) { playing = true; go(0); return; }
      playing = true; updateChrome();
      if (aud && aud.my === token && !aud.done && audio.src && audio.paused && !aud.failed) { audio.play().then(() => tick(token)).catch(() => {}); return; }
      if (!passed(SC[S.at]) && spoken) return;      // waiting on the reader
      token++; clearFlow(); extraText = ""; renderCaption(SC[S.at].say); narrate();
    }
    function pause() {
      playing = false;
      if (aud && aud.my === token && !aud.done && !aud.failed) { audio.pause(); clearFlow(); updateChrome(); return; }   // resumes mid-sentence
      token++; clearFlow(); hush(); markWord(-1); allBeats(); updateChrome(); sub.classList.remove("on");
    }

    /* ---- the stops: predict, try, teach back, recall ---- */
    function renderStop(sc) {
      stopBox.innerHTML = ""; stopBox.className = "ls-stop"; stopBox.hidden = !sc.stop;
      if (!sc.stop) return;
      const st = sc.stop, prev = S.answers[sc.id];
      const head = (k, t) => { stopBox.appendChild(H("p", "ls-stop-k", k)); if (t) stopBox.appendChild(H("p", "ls-stop-q", escH(t))); };
      if (st.type === "ask") {
        head("Predict first", st.q);
        const opts = H("div", "ls-opts"), out = H("p", "ls-why");
        out.setAttribute("aria-live", "polite");
        const choose = (i, quiet) => {
          const o = st.opts[i], lead = o.ok ? "Right. " : "Not quite. ";
          opts.querySelectorAll("button").forEach((b, j) => { b.disabled = true; b.classList.toggle("ok", !!st.opts[j].ok); b.classList.toggle("bad", j === i && !o.ok); b.classList.toggle("picked", j === i); });
          out.innerHTML = "<b>" + lead + "</b>" + escH(o.why) + (st.explain ? " " + escH(st.explain) : "");
          if (api.reveal) { try { api.reveal(); } catch (e) { console.error(e); } }
          if (quiet) return;
          S.answers[sc.id] = { pick: i, ok: !!o.ok };
          onPassed(sc.id + ".a" + i, clipText(sc, sc.id + ".a" + i));
        };
        st.opts.forEach((o, i) => {
          const b = H("button", "ls-opt-b"); b.type = "button";
          b.innerHTML = '<span class="ls-opt-l">' + "ABCDEF"[i] + "</span><span>" + escH(o.t) + "</span>";
          b.addEventListener("click", () => choose(i));
          opts.appendChild(b);
        });
        stopBox.append(opts, out);
        if (prev) choose(prev.pick, true);
      } else if (st.type === "try") {
        head("Try it", st.task);
        const row = H("div", "ls-try");
        row.innerHTML = '<label>' + escH(st.label || "Value") + ' <input type="range" min="' + st.min + '" max="' + st.max + '" step="' + st.step + '" value="' + st.start + '" aria-label="' + escH(st.aria || st.label || "Value") + '"></label><b class="ls-tryv"></b><button type="button" class="ls-btn">Show me</button>';
        const out = H("p", "ls-why"); out.setAttribute("aria-live", "polite"); stopBox.append(row, out);
        const r = row.querySelector("input"), v = row.querySelector(".ls-tryv"), showMe = row.querySelector("button");
        const upd = () => {
          const m = +r.value, said = api.drive ? api.drive(m) : null;
          v.textContent = fmt(m, 0) + (st.unit ? " " + st.unit : "");
          r.setAttribute("aria-valuetext", fmt(m, 0) + (st.unit ? " " + st.unit : "") + (said ? ": " + said : ""));
          if (m >= st.goal && S.answers[sc.id] == null) { S.answers[sc.id] = { reached: m }; out.innerHTML = "<b>That's it. </b>" + escH(st.done); onPassed(sc.id + ".done", st.done); }
          else if (S.answers[sc.id] != null) out.innerHTML = "<b>That's it. </b>" + escH(st.done);
        };
        r.addEventListener("input", upd);
        showMe.addEventListener("click", () => tween(+r.value, st.show, 2200, x => { r.value = Math.round(x / st.step) * st.step; upd(); }));
        upd();
      } else if (st.type === "teach") {
        head("Explain it back");
        const ta = H("textarea", "ls-ta"); ta.rows = 4; ta.placeholder = "Type two or three sentences, without scrolling back."; ta.value = S.teach || "";
        ta.setAttribute("aria-label", "Your explanation");
        const b = H("button", "ls-btn ls-primary", "Compare with the model answer"); b.type = "button";
        const model = H("div", "ls-model"); model.hidden = true;
        model.innerHTML = '<p class="ls-stop-k">Model answer</p><p>' + escH(st.model) + '</p><p class="ls-stop-k">How close were you?</p>' +
          '<div class="ls-opts"><button type="button" class="ls-opt-b" data-r="got">Got it</button><button type="button" class="ls-opt-b" data-r="partly">Partly</button><button type="button" class="ls-opt-b" data-r="missed">Missed it</button></div><p class="ls-why"></p>';
        const why = model.querySelector(".ls-why");
        const enable = () => { b.disabled = ta.value.trim().length < 20 || !model.hidden; S.teach = ta.value; save(); };
        ta.addEventListener("input", enable); ta.addEventListener("keydown", e => e.stopPropagation());
        b.addEventListener("click", () => { model.hidden = false; b.disabled = true; });
        const rateIt = (r, quiet) => {
          S.rating = r;
          model.querySelectorAll("[data-r]").forEach(x => x.classList.toggle("ok", x.dataset.r === r));
          const rp = st.replay;
          why.innerHTML = r === "got" ? escH(st.got || "Good.") :
            "Worth one more pass" + (rp ? ': <button type="button" class="ls-link" data-j="' + rp.scene + '">' + escH(rp.text) + "</button>, then try again." : ".");
          const j = why.querySelector("[data-j]"); if (j) j.addEventListener("click", () => { pause(); go(+j.dataset.j); });
          if (quiet) return;
          S.answers[sc.id] = { rating: r }; onPassed(null, null);
        };
        model.querySelectorAll("[data-r]").forEach(x => x.addEventListener("click", () => rateIt(x.dataset.r)));
        stopBox.append(ta, b, model); enable();
        if (prev) { model.hidden = false; b.disabled = true; rateIt(prev.rating || S.rating, true); }
      } else if (st.type === "recall") {
        head("From memory");
        const list = H("ol", "ls-recall");
        st.qs.forEach(qa => {
          const li = H("li"); li.innerHTML = "<p>" + escH(qa[0]) + '</p><button type="button" class="ls-btn">Reveal</button><p class="ls-ans" hidden>' + escH(qa[1]) + "</p>";
          li.querySelector("button").addEventListener("click", e => { li.querySelector(".ls-ans").hidden = false; e.currentTarget.hidden = true; });
          list.appendChild(li);
        });
        const fin = H("button", "ls-btn ls-primary", "Finish the lesson"); fin.type = "button";
        const sumBox = H("div", "ls-sum"); sumBox.hidden = true;
        stopBox.append(list, fin, sumBox);
        const finish = quiet => {
          list.querySelectorAll(".ls-ans").forEach(a => { a.hidden = false; }); list.querySelectorAll("button").forEach(x => { x.hidden = true; });
          const asks = SC.filter(x => x.stop && x.stop.type === "ask"), right = asks.filter(x => S.answers[x.id] && S.answers[x.id].ok).length;
          const F = def.finish || {}, cb = F.done ? document.querySelector('input[data-done="' + F.done + '"]') : null, lab = F.doneLabel || "this chapter";
          sumBox.hidden = false; fin.hidden = true;
          sumBox.innerHTML = "<p><b>Done.</b> Predictions right first time: " + right + " of " + asks.length + ". Explain-back: " + ({ got: "got it", partly: "partly", missed: "missed it" }[S.rating] || "not rated") + ".</p>" +
            (F.next ? "<p>" + F.next + "</p>" : "") +
            (cb ? '<button type="button" class="ls-btn">' + (cb.checked ? "\u2713 " + escH(lab) + " marked as studied" : "Mark " + escH(lab) + " as studied") + "</button>" : "");
          const mb = sumBox.querySelector("button");
          if (mb) mb.addEventListener("click", () => { if (!cb.checked) { cb.checked = true; cb.dispatchEvent(new Event("change")); } mb.textContent = "\u2713 " + lab + " marked as studied"; });
          if (quiet) return;
          S.finished = true; S.answers[sc.id] = { done: true }; onPassed(null, null);
        };
        fin.addEventListener("click", () => finish(false));
        if (prev) finish(true);
      }
    }

    /* ---- theatre view: the whole player fills the screen ---- */
    function setTheatre(on) {
      player.classList.toggle("ls-theatre", on);
      document.documentElement.classList.toggle("ls-theatre-open", on);
      bFull.innerHTML = on ? ICON.exit : ICON.full; bFull.setAttribute("aria-label", on ? "Leave theatre view" : "Theatre view");
      if (focusT) later(60, () => focus(focusT, focusO, true));
    }
    function toggleTheatre() {
      const on = !player.classList.contains("ls-theatre");
      if (on && player.requestFullscreen) player.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement === player) document.exitFullscreen().catch(() => {});
      setTheatre(on);
    }
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && player.classList.contains("ls-theatre")) setTheatre(false); });

    /* ---- wiring ---- */
    function open(mode) {
      poster.hidden = true; player.hidden = false;
      playing = mode === "play";
      go(S.at);
      root.focus({ preventScroll: true });
    }
    poster.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => open(b.dataset.go)));
    const resume = poster.querySelector(".ls-resume");
    if (S.finished) { resume.textContent = "You finished this lesson before; it starts again from the top."; S.at = 0; S.answers = {}; S.seen = 0; S.finished = false; S.rating = ""; }
    else if (S.at > 0) resume.textContent = "You stopped at scene " + (S.at + 1) + "; it picks up from there.";

    bPlay.addEventListener("click", () => playing ? pause() : play());
    bNext.addEventListener("click", () => { if (S.at < SC.length - 1 && passed(SC[S.at])) go(S.at + 1); });
    bBack.addEventListener("click", () => go(S.at - 1));
    const restartVoice = () => { if (playing) { token++; clearFlow(); hush(); narrate(); } };
    sVoice.addEventListener("change", () => { voicePick = sVoice.value; store.set("lesson.voice", voicePick); buildChapters(); setProgress(frac); updateChrome(); setEyebrow(); restartVoice(); });
    sRate.addEventListener("change", () => { rate = +sRate.value; store.set(KEY + ".rate", rate); if (aud && !aud.failed) audio.playbackRate = rate; else restartVoice(); });
    bCC.addEventListener("click", () => { captionsOn = !captionsOn; store.set("lesson.cc", captionsOn); updateChrome(); });
    bScript.addEventListener("click", () => { scriptOpen = !scriptOpen; store.set("lesson.script", scriptOpen); updateChrome(); });
    bFull.addEventListener("click", toggleTheatre);
    root.addEventListener("keydown", e => {
      if (player.hidden || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target, typing = t && (t.tagName === "TEXTAREA" || t.tagName === "SELECT" || (t.tagName === "INPUT" && t.type !== "checkbox"));
      if (typing) return;
      if (e.key === "ArrowRight") { e.preventDefault(); if (S.at < SC.length - 1 && passed(SC[S.at])) go(S.at + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(S.at - 1); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleTheatre(); }
      else if (e.key === "c" || e.key === "C") { e.preventDefault(); bCC.click(); }
      else if (e.key === "Escape" && player.classList.contains("ls-theatre") && !document.fullscreenElement) { setTheatre(false); }
      else if (e.key === " " && !(t.closest && t.closest("button, input, select, textarea, a, [role=button]"))) { e.preventDefault(); playing ? pause() : play(); }
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden && playing) pause(); });
    window.addEventListener("pagehide", () => hush());
    return { go: go, play: play, pause: pause };
  }

  return {
    mount: mount,
    kit: { E: E, T: T, H: H, svg: svg, defs: defs, grad: grad, paint: paint, hide: hide, enter: enter, drawOn: drawOn, typeOn: typeOn, count: count,
      ping: ping, tween: tween, later: later, EASE: EASE, drums: drums, gauge: gauge, callout: callout, uid: uid, reduced: reduced },
    sentences: sentences, hash: hash, clipText: clipText,
  };
})();
window.Lesson = Lesson;
