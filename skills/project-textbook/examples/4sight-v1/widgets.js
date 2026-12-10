/* ---------- Chapter 1: system explorer (same parts and links as the Chapter 1 diagram) ---------- */
(function () {
  const box = $("#sys-viz"), info = $("#sys-info");
  if (!box) return;
  const N = {
    usl: { x: 10, y: 20, w: 130, h: 40, t: "HC-SR04 left", what: "Times the echo of a 40 kHz chirp: one distance for everything in its cone, ahead-left.", status: "Known: ultrasonic sensors. Reference: two HC-SR04 angled ~15° out. Confirm: model and count.", why: "About $2, in every kit, 5 V like the Arduino, four wires; works in the dark, in sunlight and on glass.", short: "One number per wide cone (little direction), ~8 Hz each with two taking turns, cross-talk, soft coats absorb the chirp.", v2: "8×8 VL53L5CX time-of-flight (64 zones over 45°, up to 15 Hz), with one ultrasonic kept as a backup." },
    usr: { x: 10, y: 72, w: 130, h: 40, t: "HC-SR04 right", what: "Same as the left sensor, aimed ~15° right. Takes turns with the left one.", status: "Reference design.", why: "Two sensors give left vs right: the minimum useful direction.", short: "Fired together, the two hear each other (cross-talk).", v2: "One 8×8 sensor replaces both; direction comes from its columns." },
    btn: { x: 10, y: 124, w: 130, h: 40, t: "Button", what: "Asks for a scene description. Read on D6 with the internal pull-up (pressed = LOW).", status: "Reference design (the trigger mechanism is a confirm item).", why: "One digital pin, no resistor, reliable in street noise.", short: "None to speak of: buttons are the reliable input.", v2: "Kept: buttons on the microcontroller, short and long press." },
    mic: { x: 10, y: 176, w: 130, h: 40, t: "Microphone (?)", dashed: true, what: "Voice requests. Either on the host (speech-to-text) or a module into the Arduino's A0.", status: "Known it existed. Confirm what it did and where it was wired.", why: "Hands-free questions; impressive in a demo.", short: "On the Arduino, 8-bit 8 kHz audio would use ~69% of the serial link (computed).", v2: "Buttons first (reliable in noise); offline keyword spotting maybe later." },
    cam: { x: 10, y: 262, w: 130, h: 40, t: "USB webcam", what: "Frames for YOLO. Plugs into the host as a USB video (UVC) device.", status: "Known: a camera module. Confirm: that it went to the host (it must have: Chapter 2).", why: "No drivers, cheap, OpenCV reads it in one line.", short: "Frame rate and exposure vary; a pulled cable crashed the single loop.", v2: "Same idea, plus automatic reconnect (built) and a Pi Camera Module 3 on the wearable." },
    ard: { x: 175, y: 60, w: 130, h: 110, t: "Arduino + PCB", what: "Pings left, waits, pings right, waits, reads the button, prints 'D,left,right,button'.", status: "Known: Arduino and a custom PCB. Reference: Nano on a carrier board. Confirm: board and who did the layout.", why: "Cheap, the team knew it, 5 V matches the sensors, USB serial and power in one cable.", short: "2 KB SRAM: it only forwards numbers. If the host dies, nobody is warned.", v2: "RP2350 (Pico 2) running the safety loop in C: ToF → vibration motors, watchdog, standalone mode." },
    ser: { x: 345, y: 28, w: 220, h: 36, t: "Serial reader", what: "A thread that parses each line and keeps only the newest reading, with its time.", status: "Reference design.", why: "readline + split: working in minutes; readable in the Serial Monitor.", short: "No checksum, no sequence numbers, no heartbeat.", v2: "COBS framing, CRC-16, sequence numbers, heartbeats both ways." },
    yolo: { x: 345, y: 82, w: 220, h: 36, t: "YOLOv8 + bearing", what: "Boxes and classes; the box centre becomes a bearing (pinhole model, fx = 457 px at 70°).", status: "Known: OpenCV, YOLOv8, Python.", why: "Best-documented detector of the time, one-line Python API, pretrained on COCO.", short: "COCO has no stairs, curbs, poles or doors; needs NMS.", v2: "YOLO26n (NMS-free): 43.1 ms median per image on this laptop (measured)." },
    fus: { x: 345, y: 136, w: 220, h: 36, t: "Fusion", what: "Pairs each detection with the reading on its side; close readings with no detection become 'obstacle'.", status: "Known: 'fused detections with ultrasonic readings'. Rule: reference.", why: "With two sensors, left/right is all the direction there is.", short: "The nearer object masks the other on the same side; no tracking, so repeats.", v2: "ToF zones under each box, tracker, size and depth cross-checks, unknown obstacles from the grid." },
    aud: { x: 345, y: 190, w: 220, h: 36, t: "Audio: pan + speech", what: "Constant-power stereo panning by bearing; faster beeps when closer; short spoken names.", status: "Known: 'directional / 3D audio'. Reference: stereo panning.", why: "No extra hardware; a few lines of maths.", short: "Covers the ears a blind pedestrian uses; one phrase takes ~1.6 s (measured in v2).", v2: "Vibration for urgent warnings (from the microcontroller); wired bone conduction for earcons and speech; an arbiter." },
    desc: { x: 345, y: 244, w: 220, h: 36, t: "Describe", what: "On a button press, sends what the camera saw to the ChatGPT API and speaks the reply.", status: "Known: ChatGPT API scene descriptions.", why: "Big 'wow' for very little code.", short: "Seconds of latency; needs internet; in one loop it freezes the warnings.", v2: "Claude describe mode in its own thread with a timeout; people's heads blurred on the device first; never 'clear'/'safe'." },
    ear: { x: 610, y: 190, w: 140, h: 36, t: "Earphones", what: "Stereo output from the host's audio jack or USB.", status: "Reference design.", why: "Already owned.", short: "Block traffic sounds; Bluetooth adds roughly 100–300 ms (estimate).", v2: "Wired bone-conduction headphones; vibration motors for warnings." },
    gpt: { x: 610, y: 244, w: 140, h: 36, t: "ChatGPT API", cloud: true, what: "A cloud language model that turns a list of detections (or an image) into one sentence.", status: "Known.", why: "No model to train or host.", short: "Cloud: cost, latency, privacy. Not 'on-device AI'.", v2: "Claude API with on-device blurring; only on request." },
  };
  const E = [
    ["usl", "ard", "ECHO"], ["usr", "ard", "ECHO"], ["btn", "ard", "D6"], ["mic", "ard", "A0 ?", true],
    ["ard", "ser", "text"], ["cam", "yolo", "USB video", false, [[140, 282], [322, 282], [322, 100], [345, 100]]],
    ["ser", "fus", "distances", false, [[345, 46], [336, 46], [336, 154], [345, 154]]],
    ["yolo", "fus", "boxes"], ["fus", "aud", "cues"], ["desc", "aud", "sentence"], ["aud", "ear", "stereo"], ["desc", "gpt", "internet"],
  ];
  const mid = n => [n.x + n.w / 2, n.y + n.h / 2];
  function ends(a, b) {
    const A = N[a], B = N[b];
    if (Math.abs(A.x - B.x) < 5) {  // same column: vertical
      const down = B.y > A.y;
      return [[A.x + A.w / 2, down ? A.y + A.h : A.y], [B.x + B.w / 2, down ? B.y : B.y + B.h]];
    }
    return [[A.x + A.w, mid(A)[1]], [B.x, mid(B)[1]]];
  }
  let sel = "ard";
  function draw() {
    const svg = newSvg(box, 760, 312, "4Sight v1 parts and links; click a part to see its details.");
    const defs = el("defs", null, svg);
    const mk = el("marker", { id: "sysA", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", class: "ah" }, mk);
    el("rect", { x: 330, y: 10, width: 250, height: 296, rx: 6, class: "bx-d" }, svg);
    txt(svg, 455, 300, "HOST: laptop or Raspberry Pi", { "text-anchor": "middle", class: "t-s" });
    E.forEach(([a, b, label, dashed, pts]) => {
      const on = a === sel || b === sel;
      const p = pts || ends(a, b);
      el("polyline", { points: p.map(q => q.join(",")).join(" "), class: on ? "ln-a" : (dashed ? "ln-w" : "ln"), "marker-end": "url(#sysA)", fill: "none" }, svg);
      const k = Math.floor((p.length - 1) / 2), m = [(p[k][0] + p[k + 1][0]) / 2, (p[k][1] + p[k + 1][1]) / 2];
      const vertical = p.length === 2 && Math.abs(p[0][0] - p[1][0]) < 1;
      const fromLeftColumn = N[a].x === 10 && b === "ard";
      // Labels sit where they can't collide: beside vertical arrows, next to the source box for the sensor fan-in.
      const at = vertical ? [m[0] + 6, m[1] + 4] : fromLeftColumn ? [p[0][0] + 4, p[0][1] - 4] : [m[0] + (p.length > 2 ? 4 : 0), m[1] - 4];
      txt(svg, at[0], at[1], label, { "text-anchor": vertical || fromLeftColumn || p.length > 2 ? "start" : "middle", class: on ? "t-a" : "t-s" });
    });
    Object.entries(N).forEach(([k, n]) => {
      const g = el("g", { tabindex: 0, role: "button", "aria-label": n.t, style: "cursor:pointer" }, svg);
      el("rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: 4, class: k === sel ? "bx-a" : (n.cloud ? "bx-w" : (n.dashed ? "bx-d" : "bx")) }, g);
      txt(g, n.x + n.w / 2, n.y + n.h / 2 + 4, n.t, { "text-anchor": "middle", class: "t-b" });
      const pick = () => { sel = k; draw(); };
      g.addEventListener("click", pick);
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    });
    const n = N[sel];
    const links = E.filter(([a, b]) => a === sel || b === sel).map(([a, b, l]) => (a === sel ? "→ " + N[b].t : "← " + N[a].t) + " (" + l + ")").join("\n");
    info.innerHTML = [["user", "What it does", n.what], ["code", "Connections", links || "none"], ["code", "Status", n.status],
      ["tool", "Why it was chosen", n.why], ["assistant", "Where it falls short", n.short], ["tool", "What replaced it in v2", n.v2]]
      .map(([c, w, b]) => `<div class="msg ${c}"><span class="who">${esc(w)}</span><pre>${esc(b)}</pre></div>`).join("");
  }
  draw();
})();

/* ---------- Chapter 2: does a frame fit in 2 KB? (bytes = w x h x c, SRAM = 2,048 B) ---------- */
(function () {
  const W = $("#ram-w"), H = $("#ram-h"), C = $("#ram-c"), out = $("#ram-stats");
  if (!W) return;
  function render() {
    const bytes = Math.max(1, +W.value) * Math.max(1, +H.value) * +C.value;
    const x = bytes / 2048;
    out.innerHTML = stat("Frame bytes", fmt(bytes)) + stat("× Arduino SRAM", fmt(x, x < 10 ? 1 : 0) + "×") + stat("Fits?", x <= 1 ? "yes (nothing left for code)" : "no");
  }
  [W, H, C].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 3: ping simulator. Each sensor reports its nearest echo in its cone (readCm()), -1 past the 25 ms timeout.
   Cone half-angle 17.5 deg about +-15 deg axes (reference mounting). Cross-talk and soft-coat effects are illustrative. ---------- */
(function () {
  const vb = $("#pg-b"), vd = $("#pg-d"), vw = $("#pg-w"), coat = $("#pg-coat"), both = $("#pg-both"), tof = $("#pg-tof");
  const box = $("#pg-viz"), out = $("#pg-stats");
  if (!vb) return;
  const MAXR = 0.025 * 343.4 / 2;           // 4.29 m: the 25 ms timeout
  const CONES = { left: [-32.5, 2.5], right: [-2.5, 32.5] };
  const S = 66, OX = 380, OY = 318;         // 1 m = 66 px; wearer at the bottom centre
  const P = (deg, r) => [OX + r * S * Math.sin(deg * Math.PI / 180), OY - r * S * Math.cos(deg * Math.PI / 180)];
  function personSpan(b, d) { const hw = Math.atan(0.225 / d) * 180 / Math.PI; return [b - hw, b + hw]; }
  function overlaps(a, c) { return a[0] <= c[1] && a[1] >= c[0]; }
  function wallAt(range, W) {               // nearest wall point inside an angular range
    const m = range[0] <= 0 && range[1] >= 0 ? 0 : Math.min(Math.abs(range[0]), Math.abs(range[1]));
    return W / Math.cos(m * Math.PI / 180);
  }
  function sense(range, b, d, W, soft) {
    let r = wallAt(range, W);
    if (!soft && overlaps(personSpan(b, d), range)) r = Math.min(r, d);
    return r <= MAXR ? r : null;
  }
  function arc(svg, a0, a1, r, cls) {
    const pts = [[OX, OY]];
    for (let i = 0; i <= 16; i++) pts.push(P(a0 + (a1 - a0) * i / 16, r));
    el("polygon", { points: pts.map(p => p.join(",")).join(" "), class: cls }, svg);
  }
  function render() {
    const b = +vb.value, d = +vd.value, W = +vw.value, soft = coat.checked;
    let L = sense(CONES.left, b, d, W, soft), R = sense(CONES.right, b, d, W, soft);
    if (both.checked) {                     // each receiver also hears the other's echo (illustrative ghost)
      const l2 = [L, R].filter(v => v !== null), m = l2.length ? Math.min(...l2) : null;
      L = m; R = m;
    }
    const svg = newSvg(box, 760, 330, "Top-down view of the two ultrasonic cones, the person and the wall, with each sensor's reported distance.");
    const wy = OY - W * S;
    if (wy > 8) { el("line", { x1: 40, y1: wy, x2: 720, y2: wy, class: "ln" }, svg); txt(svg, 724, wy + 4, `wall ${W.toFixed(1)} m`, { class: "t-s" }); }
    arc(svg, CONES.left[0], CONES.left[1], MAXR, "c1");
    arc(svg, CONES.right[0], CONES.right[1], MAXR, "c2");
    if (tof.checked) {
      for (let c = 0; c < 8; c++) {
        const a0 = -22.5 + c * 5.625, a1 = a0 + 5.625;
        let r = wallAt([a0, a1], W);
        if (overlaps(personSpan(b, d), [a0, a1])) r = Math.min(r, d);   // light reflects off a coat
        const p = P((a0 + a1) / 2, Math.min(r, 4) + 0.25);
        arc(svg, a0, a1, Math.min(r, 4), "bx-d");
        txt(svg, p[0], p[1], r <= 4 ? r.toFixed(1) : "—", { "text-anchor": "middle", class: "t-m" });
      }
    }
    const pp = P(b, d);
    el("circle", { cx: pp[0], cy: pp[1], r: 0.225 * S, class: soft ? "bx-d" : "bx-w" }, svg);
    const side = b <= 0 ? -1 : 1;   // label on the outer side, away from the ToF zone numbers
    txt(svg, pp[0] + side * (0.225 * S + 6), pp[1] + 4, soft ? "person (soft coat)" : "person", { "text-anchor": side < 0 ? "end" : "start", class: "t-w" });
    [["left", L, -15], ["right", R, 15]].forEach(([n, v, ax]) => {
      if (v === null) return;
      const p = P(ax, v);
      el("line", { x1: OX, y1: OY, x2: p[0], y2: p[1], class: "ln-a" }, svg);
      el("circle", { cx: p[0], cy: p[1], r: 4, class: "bx-a" }, svg);   // where the echo came from
      const q = P(ax * 2.6, 0.55);                                        // label near the wearer, clear of the person
      txt(svg, q[0] + (ax < 0 ? -8 : 8), q[1], `${n} reads ${v.toFixed(2)} m`, { "text-anchor": ax < 0 ? "end" : "start", class: "t-a" });
    });
    el("circle", { cx: OX, cy: OY, r: 7, class: "bx-a" }, svg);
    const show = v => v === null ? "−1 (no echo)" : Math.round(v * 100) + " cm";
    const ms = v => v === null ? "25 (timeout)" : (2 * v / 343.4 * 1000).toFixed(1);
    out.innerHTML = stat("Left reports", show(L)) + stat("Right reports", show(R)) + stat("Echo wait L / R (ms)", ms(L) + " / " + ms(R)) + stat("Each sensor updates", "8.3 Hz") +
      (tof.checked ? stat("v2 ToF", Math.abs(b) > 22.5 + Math.atan(0.225 / d) * 180 / Math.PI ? "person outside its 45° cone" : "8 directions, coat seen") : "");
  }
  [vb, vd, vw, coat, both, tof].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 3: echo calculator. c(T) = 331.3 + 0.606 T; echo = 2d/c; readCm() reports us/58; no echo after 25,000 us ---------- */
(function () {
  const D = $("#echo-d"), T = $("#echo-t"), out = $("#echo-stats");
  if (!D) return;
  function render() {
    const d = +D.value, t = +T.value, c = 331.3 + 0.606 * t, us = 2 * d / c * 1e6;
    const rep = us <= 25000 ? Math.floor(us / 58) : null;
    const err = rep === null ? null : (rep / 100 - d) / d;
    out.innerHTML = stat("Distance", d.toFixed(2) + " m") + stat("Speed of sound", c.toFixed(1) + " m/s") + stat("Echo pulse", (us / 1000).toFixed(2) + " ms") +
      stat("readCm() reports", rep === null ? "−1 (timed out)" : rep + " cm") + stat("Error", err === null ? "unknown" : (err >= 0 ? "+" : "") + (err * 100).toFixed(1) + "%");
  }
  [D, T].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 4: loop timeline. Mirrors loop(): wait for echo (2d/343.4 s, or the timeout), delay(35), twice, then print (~1 ms) ---------- */
(function () {
  const L = $("#lp-l"), R = $("#lp-r"), noto = $("#lp-noto"), box = $("#lp-viz"), out = $("#lp-stats");
  if (!L) return;
  const MAXR = 0.025 * 343.4 / 2;
  function wait(d) { return d <= MAXR ? 2 * d / 343.4 * 1000 : (noto.checked ? 1000 : 25); }
  function render() {
    const segs = [["ping L", wait(+L.value), "c1"], ["delay 35", 35, "bx-d"], ["ping R", wait(+R.value), "c2"], ["delay 35", 35, "bx-d"], ["print", 1, "bx-a"]];
    const loop = segs.reduce((s, x) => s + x[1], 0), total = 2 * loop;
    const svg = newSvg(box, 760, 120, "Two passes of the Arduino loop on a time axis.");
    const x0 = 20, wpx = 720, sc = wpx / total;
    let t = 0;
    for (let k = 0; k < 2; k++) segs.forEach(([name, ms, cls]) => {
      const x = x0 + t * sc, w = Math.max(1.5, ms * sc);
      el("rect", { x, y: 30, width: w, height: 34, class: cls }, svg);
      if (w > 46) txt(svg, x + w / 2, 51, name, { "text-anchor": "middle", class: "t-s" });
      t += ms;
    });
    el("line", { x1: x0, y1: 76, x2: x0 + wpx, y2: 76, class: "ln" }, svg);
    const step = total > 1500 ? 500 : total > 300 ? 50 : 20;
    for (let m = 0; m <= total; m += step) { const x = x0 + m * sc; el("line", { x1: x, y1: 72, x2: x, y2: 80, class: "ln" }, svg); txt(svg, x, 96, m + " ms", { "text-anchor": "middle", class: "t-s" }); }
    txt(svg, x0, 20, "loop 1", { class: "t-s" }); txt(svg, x0 + loop * sc, 20, "loop 2", { class: "t-s" });
    out.innerHTML = stat("One loop", loop.toFixed(1) + " ms") + stat("Each sensor", (1000 / loop).toFixed(1) + " Hz") + stat("Button checked every", loop.toFixed(0) + " ms") +
      stat("Left echo wait", wait(+L.value).toFixed(1) + " ms");
  }
  [L, R, noto].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 6: break the link. v1 = SerialReader.run() (split on commas, 4 fields); v2 = CRC-16 + sequence number + heartbeat age (illustrative bytes) ---------- */
(function () {
  if (!$("#sr-ok")) return;
  let k, seq, gap, v1, v2, log, t;
  function reset() { k = 0; seq = 0; gap = 0; t = 0; v1 = null; v2 = { ok: 0, crc: 0, gaps: 0, status: "linked" }; log = []; render(); }
  function truth() { return [Math.max(40, 220 - 10 * k), 300]; }
  function add(cls, who, body) { log.push([cls, who, body]); }
  function send(kind) {
    t += 0.12; k += 1; seq += 1;
    const [l, r] = truth(), good = `D,${l},${r},0`;
    if (kind === "drop") { gap += 1; add("code", `t=${t.toFixed(2)} s · on the wire`, "(nothing: the line was lost)"); add("assistant", "v1", `Didn't notice. Still believes left = ${v1 ? v1.l : "?"} cm (true now: ${l} cm).`); add("tool", "v2", "Nothing yet; the next frame's sequence number will reveal the gap."); return; }
    if (kind === "half") { const part = good.slice(4); add("code", `t=${t.toFixed(2)} s · on the wire`, part + "   (port just opened mid-line)"); add("assistant", "v1", "Only 3 fields: skipped. Correct, by luck of the format."); add("tool", "v2", "No frame delimiter yet: waits for the next 0x00, then resynchronises."); return; }
    if (kind === "flip") {
      const bad = good.replace(/\d/, ch => String((+ch + 6) % 10));
      add("code", `t=${t.toFixed(2)} s · on the wire`, bad + "   (one digit corrupted)");
      const p = bad.split(","); v1 = { l: +p[1], r: +p[2], t };
      add("assistant", "v1", `Parses fine, so it believes left = ${p[1]} cm. True: ${l} cm.`);
      v2.crc += 1; add("tool", "v2", "CRC-16 mismatch: frame dropped and counted. Keeps the previous good reading, which is 0.12 s old.");
      return;
    }
    add("code", `t=${t.toFixed(2)} s · on the wire`, good);
    v1 = { l, r, t }; add("assistant", "v1", `left = ${l} cm, right = ${r} cm.`);
    v2.ok += 1;
    if (gap) { v2.gaps += gap; add("tool", "v2", `CRC ok. Sequence number jumped by ${gap + 1}: ${gap} frame(s) lost, logged.`); gap = 0; }
    else add("tool", "v2", "CRC ok, sequence in order.");
    v2.status = "linked";
  }
  function dead() {
    t += 2.0;
    add("code", `t=${t.toFixed(2)} s · on the wire`, "(silence for 2 s: cable unplugged)");
    add("assistant", "v1", v1 ? `No age check: still believes left = ${v1.l} cm from ${(t - v1.t).toFixed(1)} s ago. (With fresh(0.5): "range sensor fault".)` : "Never had a reading.");
    add("tool", "v2", "Heartbeat missing for 500 ms: the microcontroller goes standalone and keeps driving the motors from its own sensor; the host says \"range sensor fault\".");
    v2.status = "standalone";
  }
  function render() {
    const age = v1 ? (t - v1.t).toFixed(2) + " s" : "—";
    $("#sr-stats").innerHTML = stat("v1 believes left", v1 ? v1.l + " cm" : "—") + stat("v1 reading age", age) + stat("v2 good frames", v2.ok) + stat("v2 CRC drops", v2.crc) + stat("v2 gaps", v2.gaps) + stat("v2 link", v2.status);
    $("#sr-log").innerHTML = log.slice(-12).map(([c, w, b]) => `<div class="msg ${c}"><span class="who">${esc(w)}</span><pre>${esc(b)}</pre></div>`).join("") ||
      `<div class="msg code"><span class="who">Ready</span><pre>Send a few good lines, then inject faults. The person is walking toward the left sensor.</pre></div>`;
    const lg = $("#sr-log"); lg.scrollTop = lg.scrollHeight;
  }
  $("#sr-ok").addEventListener("click", () => { send("ok"); render(); });
  $("#sr-flip").addEventListener("click", () => { send("flip"); render(); });
  $("#sr-drop").addEventListener("click", () => { send("drop"); render(); });
  $("#sr-half").addEventListener("click", () => { send("half"); render(); });
  $("#sr-dead").addEventListener("click", () => { dead(); render(); });
  $("#sr-reset").addEventListener("click", reset);
  reset();
})();

/* ---------- Chapter 7: camera geometry lab. Same formulas as detect(): fx = (W/2)/tan(FOV/2); bearing = atan((x - W/2)/fx); Z = fx * 1.7 / h ---------- */
(function () {
  const X = $("#cm-x"), Hh = $("#cm-h"), F = $("#cm-f"), cut = $("#cm-cut"), box = $("#cm-viz"), out = $("#cm-stats");
  if (!X) return;
  const W = 640, IH = 480, FX_CODE = 320 / Math.tan(35 * Math.PI / 180);
  const deg = r => r * 180 / Math.PI;
  const clock = b => { const h = Math.round(b / 30) % 12; return (h <= 0 ? h + 12 : h); };
  function render() {
    const x = +X.value, h = +Hh.value, fov = +F.value, fxReal = 320 / Math.tan(fov / 2 * Math.PI / 180);
    const bCode = deg(Math.atan((x - 320) / FX_CODE)), bTrue = deg(Math.atan((x - 320) / fxReal));
    const zCode = FX_CODE * 1.7 / h, zTrue = fxReal * 1.7 / (cut.checked ? h / 0.6 : h);
    const svg = newSvg(box, 760, 300, "Left: the camera frame with the person's box. Right: top view with the true direction and the direction the code computes.");
    const s = 360 / W, fx0 = 20, fy0 = 20;
    el("rect", { x: fx0, y: fy0, width: W * s, height: IH * s, class: "bx-p" }, svg);
    el("line", { x1: fx0 + 320 * s, y1: fy0, x2: fx0 + 320 * s, y2: fy0 + IH * s, class: "ln-w" }, svg);
    const bw = h / 2.8, bottom = cut.checked ? IH : Math.min(IH - 6, 240 + h / 2), top = bottom - h;
    el("rect", { x: fx0 + (x - bw / 2) * s, y: fy0 + Math.max(0, top) * s, width: bw * s, height: (bottom - Math.max(0, top)) * s, class: "bx-a" }, svg);
    txt(svg, fx0 + x * s, fy0 + Math.max(0, top) * s - 4, `${h} px`, { "text-anchor": "middle", class: "t-a" });
    txt(svg, fx0 + 180, fy0 + IH * s + 16, `640 px frame · x = ${x}`, { "text-anchor": "middle", class: "t-s" });
    const cx = 590, cy = 280, len = 220;
    const ray = (b, cls, lab) => { const p = [cx + len * Math.sin(b * Math.PI / 180), cy - len * Math.cos(b * Math.PI / 180)]; el("line", { x1: cx, y1: cy, x2: p[0], y2: p[1], class: cls }, svg); txt(svg, p[0], p[1] - 6, lab, { "text-anchor": "middle", class: cls === "ln-a" ? "t-a" : "t-w" }); };
    const half = fov / 2, e1 = [cx - len * Math.sin(half * Math.PI / 180), cy - len * Math.cos(half * Math.PI / 180)], e2 = [cx + len * Math.sin(half * Math.PI / 180), cy - len * Math.cos(half * Math.PI / 180)];
    el("polygon", { points: `${cx},${cy} ${e1.join(",")} ${e2.join(",")}`, class: "bx-d" }, svg);
    ray(bTrue, "ln-a", "true"); if (Math.abs(bTrue - bCode) > 0.4) ray(bCode, "ln-w", "code");
    el("circle", { cx, cy, r: 6, class: "bx-a" }, svg);
    txt(svg, cx, cy + 16, `lens ${fov}°`, { "text-anchor": "middle", class: "t-s" });
    const pct = v => (v >= 0 ? "+" : "") + (v * 100).toFixed(0) + "%";
    out.innerHTML = stat("fx code / real", `${FX_CODE.toFixed(0)} / ${fxReal.toFixed(0)} px`) + stat("Bearing code / true", `${bCode.toFixed(1)}° / ${bTrue.toFixed(1)}°`) +
      stat("Spoken", `${clock(bCode)} o'clock (true ${clock(bTrue)})`) + stat("Size distance code / true", `${zCode.toFixed(2)} / ${zTrue.toFixed(2)} m`) + stat("Distance error", pct((zCode - zTrue) / zTrue));
  }
  [X, Hh, F, cut].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 8: fusion playground. Mirrors fuse(): side reading (left < -5 deg, right > +5 deg, else nearer), used if under 3 m,
   else the size guess; a reading under 1.2 m with no detection on that side becomes "obstacle". Ping model as in Chapter 3 (no wall). ---------- */
(function () {
  const B = $("#fu-b"), D = $("#fu-d"), Pl = $("#fu-p"), coat = $("#fu-coat"), seen = $("#fu-seen");
  if (!B) return;
  const MAXR = 0.025 * 343.4 / 2, CONES = { left: [-32.5, 2.5], right: [-2.5, 32.5] }, POLE_B = -20;
  const clock = b => { const h = Math.round(b / 30) % 12; return h <= 0 ? h + 12 : h; };
  const band = d => d < 0.75 ? "very close" : d < 1.5 ? "1 metre" : d < 2.5 ? "2 metres" : "3 or more metres";
  function span(b, d) { const hw = Math.atan(0.225 / d) * 180 / Math.PI; return [b - hw, b + hw]; }
  const inC = (s, c) => s[0] <= c[1] && s[1] >= c[0];
  function reading(side, b, d, pole) {
    let r = Infinity;
    if (!coat.checked && inC(span(b, d), CONES[side])) r = Math.min(r, d);
    if (pole < 5 && POLE_B >= CONES[side][0] && POLE_B <= CONES[side][1]) r = Math.min(r, pole);
    return r <= MAXR ? Math.round(r * 100) : -1;
  }
  function render() {
    const b = +B.value, d = +D.value, pole = +Pl.value;
    const L = reading("left", b, d, pole), R = reading("right", b, d, pole);
    const log = [["code", "Sensors", `D,${L},${R},0`]];
    const cues = [];
    if (seen.checked) {
      log.push(["user", "Camera", `person at ${b.toFixed(0)}° (${clock(b)} o'clock); size guess ${d.toFixed(2)} m`]);
      const valid = [L, R].filter(v => v > 0);
      const cm = b < -5 ? L : b > 5 ? R : (valid.length ? Math.min(...valid) : -1);
      if (cm > 0 && cm < 300) cues.push(["person", b, cm / 100, "ultrasonic"]);
      else cues.push(["person", b, d, "size guess"]);
    } else log.push(["user", "Camera", "no detection"]);
    [["left", L, -15], ["right", R, 15]].forEach(([side, cm, ax]) => {
      const onSide = seen.checked && (side === "left" ? b < 0 : b > 0);
      if (cm > 0 && cm < 120 && !onSide) cues.push(["obstacle", ax, cm / 100, "ultrasonic"]);
    });
    cues.forEach(([what, bb, dist, src]) => log.push(["assistant", "Fusion", `${what}, ${clock(bb)} o'clock, ${dist.toFixed(2)} m from ${src}`]));
    const said = cues.map(([w, bb, dist]) => `"${w}, ${clock(bb)} o'clock, ${band(dist)}"`).join(" then ") || "(nothing spoken)";
    log.push(["tool", "Spoken", said]);
    const p = cues.find(c => c[0] === "person");
    let verdict = "matches the truth";
    if (!seen.checked) verdict = L > 0 || R > 0 ? "something is reported, but not named" : "nothing reported: the person is invisible to v1";
    else if (p && Math.abs(p[2] - d) / d > 0.25) verdict = p[3] === "ultrasonic" ? "WRONG distance: the nearer pole masks the person on that side" : "size guess only";
    else if (p && p[3] === "size guess") verdict = coat.checked ? "no echo from the coat: fell back to the size guess" : "fell back to the size guess";
    $("#fu-stats").innerHTML = stat("Truth", `person ${d.toFixed(2)} m, ${clock(b)} o'clock` + (pole < 5 ? `; pole ${pole.toFixed(2)} m, 11 o'clock` : "")) + stat("Verdict", verdict);
    $("#fu-log").innerHTML = log.map(([c, w, t]) => `<div class="msg ${c}"><span class="who">${esc(w)}</span><pre>${esc(t)}</pre></div>`).join("");
  }
  [B, D, Pl, coat, seen].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 9: panning. Same formulas as pan_gains() and beep_interval(); "Play" renders the beeps with the Web Audio API ---------- */
(function () {
  const B = $("#pan-b"), D = $("#pan-d"), out = $("#pan-stats"), box = $("#pan-viz"), play = $("#pan-play");
  if (!B) return;
  function gains(b) { const p = Math.min(1, Math.max(0, (b + 35) / 70)), th = p * Math.PI / 2; return [Math.cos(th), Math.sin(th)]; }
  const interval = d => Math.min(1, Math.max(0.15, d / 2));
  const db = g => g > 0.0001 ? (20 * Math.log10(g)).toFixed(1) + " dB" : "silent";
  function render() {
    const b = +B.value, d = +D.value, [gl, gr] = gains(b);
    out.innerHTML = stat("Left gain", gl.toFixed(3) + " (" + db(gl) + ")") + stat("Right gain", gr.toFixed(3) + " (" + db(gr) + ")") + stat("Beep every", interval(d).toFixed(2) + " s") + stat("Power L²+R²", (gl * gl + gr * gr).toFixed(2));
    const svg = newSvg(box, 760, 170, "Head seen from above with the sound's direction and the loudness in each ear.");
    const cx = 380, cy = 120;
    el("circle", { cx, cy, r: 34, class: "bx-p" }, svg);
    txt(svg, cx, cy + 4, "you", { "text-anchor": "middle", class: "t-s" });
    const bar = (x, g, lab) => { const h = 90 * g; el("rect", { x: x - 14, y: cy + 30 - h, width: 28, height: h, class: "bx-a" }, svg); txt(svg, x, cy + 46, lab, { "text-anchor": "middle", class: "t-s" }); };
    bar(cx - 120, gl, "left ear"); bar(cx + 120, gr, "right ear");
    const r = 100, a = b * Math.PI / 180, p = [cx + r * Math.sin(a), cy - r * Math.cos(a)];
    el("line", { x1: cx, y1: cy, x2: p[0], y2: p[1], class: "ln-a" }, svg);
    el("circle", { cx: p[0], cy: p[1], r: 7, class: "bx-w" }, svg);
    txt(svg, p[0], p[1] - 10, `${b.toFixed(1)}°`, { "text-anchor": "middle", class: "t-w" });
  }
  let ctx = null;
  play.addEventListener("click", () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { play.textContent = "No audio in this browser"; return; }
    ctx = ctx || new AC();
    const [gl, gr] = gains(+B.value), step = interval(+D.value);
    for (let i = 0; i < 4; i++) {
      const t0 = ctx.currentTime + 0.05 + i * step;
      const o = ctx.createOscillator(), env = ctx.createGain(), l = ctx.createGain(), r = ctx.createGain(), m = ctx.createChannelMerger(2);
      o.frequency.value = 880;
      env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.25, t0 + 0.005); env.gain.linearRampToValueAtTime(0, t0 + 0.08);
      l.gain.value = gl; r.gain.value = gr;
      o.connect(env); env.connect(l); env.connect(r); l.connect(m, 0, 0); r.connect(m, 0, 1); m.connect(ctx.destination);
      o.start(t0); o.stop(t0 + 0.1);
    }
  });
  [B, D].forEach(e => ["input", "change"].forEach(ev => e.addEventListener(ev, render)));
  render();
})();

/* ---------- Chapter 12: one obstacle's journey (illustrative; each step's time is computed, measured on v2, or an estimate, as labelled) ---------- */
(function () {
  if (!$("#jr-next")) return;
  const BASE = [
    ["Person steps in, 2 m ahead-left", 0, "", "bearing −20°, distance 2.0 m"],
    ["Chirp to the person and back", 11.6, "computed", "TRIG 10 µs → 8 × 40 kHz → ECHO high for 2 × 2 / 343.4 s"],
    ["Waiting for the left sensor's turn", 60, "computed (0–120, average 60)", "the right sensor was mid-ping"],
    ["Arduino prints the line", 1, "computed", "D,200,410,0   (11 bytes at 11,520 B/s)"],
    ["Reader thread stores it", 0.5, "estimate", "Reading(t=…, left=200, right=410)"],
    ["Next camera frame arrives", 17, "computed (0–33, average 17)", "640×480 frame from the webcam"],
    ["YOLO finds the person", 45, "v2 measured 43–47 ms (YOLO26n); YOLOv8n similar, estimate", "person 0.91 · box centre x = 140 → bearing −21.5°"],
    ["Fusion pairs it with the left reading", 0.2, "v2 decision step measured 0.2 ms", "person, 11 o'clock, 2.0 m from ultrasonic"],
    ["Beep starts in the left ear", 35, "estimate (audio buffer 20–50 ms)", "gains L 0.95 / R 0.30 · one beep a second"],
    ["Speech finishes: \"person, 11 o'clock, 2 metres\"", 1610, "v2 measured 1.61 s", "the name arrives long after the beep"],
  ];
  const GPT = ["Loop is stuck inside the describe call", 3000, "estimate (seconds)", "everything below this waits: no fusion, no beeps"];
  let i = 0;
  const steps = () => $("#jr-gpt").checked ? [...BASE.slice(0, 5), GPT, ...BASE.slice(5)] : BASE;
  function render() {
    const S = steps(), shown = S.slice(0, i + 1);
    let cum = 0; const rows = shown.map(s => { cum += s[1]; return [s, cum]; });
    const beepIdx = S.findIndex(s => s[0].startsWith("Beep")), speechIdx = S.length - 1;
    const tAt = idx => S.slice(0, idx + 1).reduce((a, s) => a + s[1], 0);
    $("#jr-log").innerHTML = rows.map(([s, c]) => `<div class="msg ${s === GPT ? "assistant" : s[2].includes("measured") ? "tool" : s[2].startsWith("computed") ? "code" : "user"}"><span class="who">${esc(s[0])} · +${fmt(s[1], s[1] < 10 ? 1 : 0)} ms → ${fmt(c, 0)} ms</span><pre>${esc(s[3] + (s[2] ? "   [" + s[2] + "]" : ""))}</pre></div>`).join("");
    const lg = $("#jr-log"); lg.scrollTop = lg.scrollHeight;
    $("#jr-stats").innerHTML = stat("Step", `${i + 1} of ${S.length}`) + stat("Time so far", fmt(cum, 0) + " ms") + stat("Beep starts at", fmt(tAt(beepIdx), 0) + " ms") + stat("Speech done at", fmt(tAt(speechIdx), 0) + " ms");
    const svg = newSvg($("#jr-viz"), 760, 90, "Timeline of the journey so far; each step is a segment.");
    const total = tAt(speechIdx), sc = 720 / total;
    let x = 20;
    S.forEach((s, k) => {
      const w = Math.max(2, s[1] * sc);
      el("rect", { x, y: 24, width: w, height: 26, class: k > i ? "bx-d" : s === GPT ? "bx-w" : k === beepIdx ? "bx-a" : "c1" }, svg);
      if (w > 60) txt(svg, x + w / 2, 41, s === GPT ? "describe call" : k === speechIdx ? "speech" : "", { "text-anchor": "middle", class: "t-s" });
      x += w;
    });
    txt(svg, 20, 16, "0 ms", { class: "t-s" }); txt(svg, 740, 16, fmt(total, 0) + " ms", { "text-anchor": "end", class: "t-s" });
    const bx = 20 + tAt(beepIdx) * sc;
    el("line", { x1: bx, y1: 18, x2: bx, y2: 60, class: "ln-a" }, svg); txt(svg, bx + 4, 74, "beep", { class: "t-a" });
  }
  $("#jr-next").addEventListener("click", () => { if (i < steps().length - 1) i++; render(); });
  $("#jr-back").addEventListener("click", () => { if (i > 0) i--; render(); });
  $("#jr-reset").addEventListener("click", () => { i = 0; render(); });
  $("#jr-gpt").addEventListener("change", () => { i = Math.min(i, steps().length - 1); render(); });
  render();
})();

/* ---------- Chapter 16: failure scenarios. v1 = reference design; v2 = design doc section 6.3 and the v2 code (hardware not built yet) ---------- */
(function () {
  const bar = $("#cmp-buttons"), out = $("#cmp-out");
  if (!bar) return;
  const SC = [
    ["Host crashes", ["bad", "Warnings stop: they live in the host's Python loop. Silence looks like a clear path."], ["ok", "The microcontroller sees no heartbeat for 500 ms and goes standalone: its ToF keeps driving the vibration motors; a \"host lost\" pattern every 30 s."]],
    ["Slow cloud call (4 s)", ["bad", "The single loop waits inside the call: no new frames, no beeps for 4 s (5.6 m at walking pace)."], ["ok", "Describe runs in its own thread with a timeout; the safety loop on the microcontroller never knew."]],
    ["Bright sunlight", ["ok", "Ultrasonic is sound: sunlight doesn't matter. (The camera may glare.)"], ["ok", "The ToF's range drops (about 3.5 m dark → 1.1 m at 5 klux, datasheet); the ultrasonic backup keeps working and the warning range shrinks honestly."]],
    ["Glass door ahead", ["ok", "Sound reflects off glass: the sensor reports it; YOLO can't name it, so fusion says \"obstacle\"."], ["ok", "Light passes through glass, so the ToF can miss it: this is exactly why one ultrasonic sensor stays as a backup."]],
    ["Person in a soft coat", ["bad", "The coat absorbs the chirp: no echo. Only a size guess (if seen) or nothing."], ["ok", "Light reflects off fabric: the ToF zones see the person."]],
    ["Two things on the left", ["bad", "One number for the whole left cone: the nearer object masks the other, and the person gets the wrong distance."], ["ok", "8 columns across 45° separate them (inside the cone); each box takes the zones it covers."]],
    ["Sensor cable unplugged", ["bad", "No age check: the last reading stays \"current\". With an age check: \"range sensor fault\"."], ["ok", "Heartbeats both ways: standalone mode on the head, \"range sensor fault\" spoken by the host."]],
    ["Camera fails", ["bad", "OpenCV read fails; unless handled, the loop crashes and the ultrasonic warnings stop with it."], ["ok", "\"Camera fault\" once, automatic reconnect (built and tested), safety loop unaffected."]],
  ];
  let sel = 0;
  function render() {
    bar.innerHTML = SC.map((s, k) => `<button class="btn${k === sel ? " primary" : ""}" type="button" data-k="${k}">${esc(s[0])}</button>`).join("");
    $$("button", bar).forEach(b => b.addEventListener("click", () => { sel = +b.dataset.k; render(); }));
    const [name, v1, v2] = SC[sel];
    const card = (title, [ok, text]) => `<div><h4>${title}</h4><p><span class="verdict ${ok}">${ok === "ok" ? "Handled" : "Fails"}</span> &middot; ${esc(text)}</p></div>`;
    out.innerHTML = card("v1 (reference)", v1) + card("v2 (designed, software-tested)", v2);
  }
  render();
})();

/* ---------- Chapter 17: the upgrade path, one fix per step (costs are estimates) ---------- */
(function () {
  if (!$("#up-next")) return;
  const STEPS = [
    ["v1 as built", "Starting point: Arduino forwards text; one host loop does camera, YOLO, fusion, describe and audio.", "—", "—", "—"],
    ["1. Timeouts and honest unknowns", "Every wait gets a timeout; −1 and stale data become 'unknown'; faults are spoken.", "hours", "silent freezes; a false 'clear'", "fault handling and safety wording rules"],
    ["2. Threads, latest wins", "Serial reader and describe call in their own threads; keep only the newest reading and frame.", "a day", "warnings frozen by the cloud", "app/runtime.py, latest-value slots"],
    ["3. A link you can trust", "CRC-16, sequence numbers and a heartbeat on the serial link.", "a day", "corrupt, lost or dead data unnoticed", "devices/protocol.py (COBS + CRC-16)"],
    ["4. A reflex on the glasses", "A vibration motor driven by the microcontroller whenever anything is under ~1 m, host or no host.", "a motor and a MOSFET driver (a few dollars, estimate)", "no warnings when the host dies", "safety loop + standalone mode"],
    ["5. A sensor with direction", "8×8 ToF on a 3.3 V RP2350; one ultrasonic kept as backup.", "tens of dollars (estimate)", "no direction, cross-talk, 8 Hz", "firmware/ (RP2350, VL53L5CX)"],
    ["6. Say less, feel more", "Tracker and arbiter; haptics for warnings; wired bone conduction for speech.", "days", "sound flood; ears blocked", "fusion/hazards.py, decide/arbiter.py"],
    ["7. Wearable and measured", "Raspberry Pi 5 on the belt with a power bank; power measured with a USB meter.", "about $85 + a power bank (estimate)", "not wearable; unknown battery life", "Phase C of the v2 plan"],
  ];
  let i = 0;
  function render() {
    const s = STEPS[i];
    const svg = newSvg($("#up-viz"), 760, 230, "The system after the current improvement step.");
    const defs = el("defs", null, svg), mk = el("marker", { id: "upA", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", class: "ah" }, mk);
    const bxx = (x, y, w, h, t1, t2, cls) => { el("rect", { x, y, width: w, height: h, rx: 4, class: cls }, svg); txt(svg, x + w / 2, y + h / 2 - (t2 ? 3 : -4), t1, { "text-anchor": "middle", class: "t-b" }); if (t2) txt(svg, x + w / 2, y + h / 2 + 13, t2, { "text-anchor": "middle", class: "t-s" }); };
    const arrow = (x1, y1, x2, y2, lab, cls) => { el("line", { x1, y1, x2, y2, class: cls || "ln", "marker-end": "url(#upA)" }, svg); if (lab) txt(svg, (x1 + x2) / 2, (y1 + y2) / 2 - 6, lab, { "text-anchor": "middle", class: cls === "ln-a" ? "t-a" : "t-s" }); };
    bxx(20, 20, 150, 50, i >= 5 ? "8×8 ToF + 1 US" : "2× HC-SR04", i >= 5 ? "direction, 15 Hz" : "one number per side", i === 5 ? "bx-a" : "bx");
    bxx(20, 100, 150, 70, i >= 5 ? "RP2350" : "Arduino", i >= 4 ? "decides: buzz if < 1 m" : "forwards numbers", i === 4 || i === 5 ? "bx-a" : "bx");
    arrow(95, 70, 95, 100, "", "ln");
    if (i >= 4) { bxx(20, 190, 150, 34, "vibration motor", "", i === 4 ? "bx-a" : "bx"); arrow(95, 170, 95, 190, "", "ln-a"); }
    const hostCls = i === 0 ? "bx-w" : "bx-p";
    el("rect", { x: 250, y: 10, width: 330, height: 214, rx: 6, class: hostCls }, svg);
    txt(svg, 415, 30, i >= 7 ? "Raspberry Pi 5 (belt)" : "Host", { "text-anchor": "middle", class: i === 7 ? "t-a" : "t-b" });
    if (i < 2) { bxx(270, 44, 290, 140, "one loop", "camera · YOLO · fusion · describe · audio", i === 1 ? "bx-a" : "bx"); if (i === 1) txt(svg, 415, 205, "+ timeouts, unknown state, spoken faults", { "text-anchor": "middle", class: "t-a" }); }
    else {
      bxx(270, 44, 135, 40, "reader thread", "latest wins", i === 2 ? "bx-a" : "bx");
      bxx(425, 44, 135, 40, "describe thread", "timeout", i === 2 ? "bx-a" : "bx");
      bxx(270, 100, 290, 46, "perception loop", i >= 6 ? "YOLO · tracker · fusion · arbiter" : "camera · YOLO · fusion", i === 2 || i === 6 ? "bx-a" : "bx");
      bxx(270, 160, 290, 40, i >= 6 ? "earcons + speech (bone conduction)" : "audio", "", i === 6 ? "bx-a" : "bx");
    }
    arrow(170, 135, 250, 135, i >= 3 ? "checked" : "text", i === 3 ? "ln-a" : "ln");
    bxx(610, 80, 130, 60, "user", i >= 6 ? "feels + hears" : "hears", "bx");
    arrow(580, 110, 610, 110, "", "ln");
    $("#up-stats").innerHTML = stat("Step", `${i} of ${STEPS.length - 1}`) + stat("Cost", s[2]) + stat("Risk removed", s[3]);
    $("#up-log").innerHTML = `<div class="msg user"><span class="who">${esc(s[0])}</span><pre>${esc(s[1])}</pre></div>` + (s[4] !== "—" ? `<div class="msg tool"><span class="who">Becomes in v2</span><pre>${esc(s[4])}</pre></div>` : "");
  }
  $("#up-next").addEventListener("click", () => { if (i < STEPS.length - 1) i++; render(); });
  $("#up-back").addEventListener("click", () => { if (i > 0) i--; render(); });
  $("#up-reset").addEventListener("click", () => { i = 0; render(); });
  render();
})();

/* ---------- Chapter 3: lesson (an example of the skill's lesson player).
   The words are in lessons/ch3.json; the player is assets/lesson.js. This block draws each scene and
   times its changes to the narration: beats[k] runs when sentence k starts, cues when the voice
   reaches the quoted words, finish() leaves the scene's final picture. Numbers: Chapter 3's table. ---------- */
(function () {
  "use strict";
  const root = document.getElementById("lesson-ch3");
  if (!root || typeof Lesson === "undefined" || !LESSON_DATA.ch3) return;
  const K = Lesson.kit, E = K.E, T = K.T, enter = K.enter, drawOn = K.drawOn, typeOn = K.typeOn, hide = K.hide, later = K.later, tween = K.tween;

  const C20 = 331.3 + 0.606 * 20;                          // speed of sound at 20 C, m/s (the chapter's formula)
  const echoMs = cm => 2 * cm / 100 / C20 * 1000;
  const shown = cm => Math.round(echoMs(cm) * 10) / 10;       // what the readout shows (its last drum would otherwise sit between digits)

  /* an HC-SR04 board, seen from the front: blue PCB, two silver transducers with mesh */
  function sensor(p, x, y) {
    const g = E("g", { transform: "translate(" + x + "," + y + ")" }, p);
    E("rect", { x: 0, y: 0, width: 46, height: 112, rx: 4, fill: "#1f5fa8", stroke: "rgba(0,0,0,.4)" }, g);
    [28, 84].forEach(cy => {
      E("circle", { cx: 40, cy: cy, r: 21, fill: "#c9ccd1", stroke: "#7d828a", "stroke-width": 2 }, g);
      E("circle", { cx: 40, cy: cy, r: 15, fill: "#3b3e44" }, g);
      for (let i = -12; i <= 12; i += 4) E("line", { x1: 40 + i, y1: cy - 13, x2: 40 + i, y2: cy + 13, stroke: "#5b5f66", "stroke-width": 1 }, g);
    });
    T(g, 8, 60, "HC-SR04", { class: "ls-s", transform: "rotate(-90 8 60)", "text-anchor": "middle", style: "fill:#dfe8f5;font-size:10px" });
    return g;
  }
  /* a brick wall at x, with a ruler from the sensor to it */
  function wall(p, x) {
    const g = E("g", {}, p), bricks = E("g", {}, g);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 2; c++) E("rect", { x: (r % 2 ? -10 : 0) + c * 30, y: 96 + r * 30, width: 28, height: 28, rx: 2, fill: "var(--wc2)", "fill-opacity": 0.75 }, bricks);
    g.setAttribute("clip-path", "inset(0)");
    const move = nx => g.setAttribute("transform", "translate(" + nx + ",0)");
    move(x);
    return { g: g, move: move };
  }
  function stage(st, label) {
    const s = K.svg(st, label);
    const sens = sensor(s, 70, 150);
    const w = wall(s, 760);
    const tx = { x: 116, y: 178 }, rx = { x: 116, y: 234 };
    const stamp = E("g", { transform: "translate(600,30)" }, s);
    T(stamp, 0, -6, "ECHO TIME", { class: "ls-k" });
    const dr = K.drums(stamp, 0, 0, { digits: 2, decimals: 1, w: 30, h: 44 });
    T(stamp, dr.width + 16, 32, "ms", { class: "ls-k2" });
    return { s: s, sens: sens, w: w, tx: tx, rx: rx, stamp: stamp, dr: dr };
  }
  /* three expanding arcs from (x, y), towards +dir; returns the group */
  function chirp(s, x, y, dir, reach, tone, ms) {
    const g = E("g", {}, s);
    for (let i = 0; i < 3; i++) {
      const a = E("path", { d: "", fill: "none", stroke: tone, "stroke-width": 3, "stroke-linecap": "round" }, g);
      later(i * 140, () => tween(0, 1, ms, k => {             // a 30-degree slice of a growing circle, fading as it travels
        const r = 14 + k * reach, dx = dir * r * Math.cos(0.26), dy = r * Math.sin(0.26);
        a.setAttribute("d", "M" + (x + dx) + "," + (y - dy) + " A" + r + "," + r + " 0 0 " + (dir > 0 ? 1 : 0) + " " + (x + dx) + "," + (y + dy));
        a.setAttribute("stroke-opacity", String(k < 0.85 ? 1 - 0.5 * k : Math.max(0, (1 - k) / 0.15 * 0.57)));
      }));
    }
    return g;
  }

  const VIEWS = {
    __poster(art) {
      const s = K.svg(art, "An ultrasonic sensor and a wall", 540);
      sensor(s, 600, 170);
      [40, 80, 120].forEach(r => E("path", { d: "M" + (646 + r * 0.88) + "," + (198 - r * 0.48) + " A" + r + "," + r + " 0 0 1 " + (646 + r * 0.88) + "," + (198 + r * 0.48), fill: "none", stroke: "var(--accent)", "stroke-width": 3, "stroke-linecap": "round" }, s));
    },
    chirp(st, api) {
      const v = stage(st, "A sensor sends a chirp to a wall and times the echo");
      hide(v.stamp); hide(v.w.g);
      const go = () => chirp(v.s, v.tx.x, v.tx.y, 1, 620, "var(--accent)", 1100);
      const back = () => chirp(v.s, 740, v.rx.y, -1, 600, "var(--wc5)", 1100);
      api.beats = {
        0: () => { enter(v.sens, { kind: "left" }); api.focus(v.sens, { pad: 14, zoom: 1.6 }); },
        1: () => { api.unfocus(); go(); },
        2: () => { enter(v.w.g, { kind: "right" }); later(300, back); },
        3: () => { enter(v.stamp, { kind: "pop" }); later(200, () => v.dr.roll(0, shown(200), 1200)); api.focus(v.stamp, { pad: 12 }); },
      };
      api.cues = [["40 kilohertz", () => { const t = T(v.s, 200, 120, "40 kHz", { class: "ls-k2" }); enter(t, { kind: "up" }); }]];
      api.finish = () => { enter(v.sens); enter(v.w.g); enter(v.stamp); v.dr.set(shown(200)); api.unfocus(); };
    },
    formula(st, api) {
      const v = stage(st, "Distance equals speed times time, over two");
      v.dr.set(0);
      const f = [96, 132].map(y => hide(T(v.s, 200, y, "", { class: "ls-formula" })));
      const ruler = hide(E("g", {}, v.s));
      E("path", { d: "M120,366 H756 M120,358 V374 M756,358 V374", stroke: "var(--ink-2)", "stroke-width": 1.6, fill: "none" }, ruler);
      T(ruler, 438, 392, "2 m", { class: "ls-k2", "text-anchor": "middle" });
      api.beats = {
        0: () => typeOn(f[0], "c = 343 m/s  (at 20 \u00b0C)"),
        1: () => { typeOn(f[1], "d = c \u00b7 t / 2"); api.focus(f[1], { pad: 10, zoom: 1.4 }); },
        2: () => { api.unfocus(); enter(ruler, { kind: "fade" }); drawOn(ruler.firstChild, { dur: 700 }); later(500, () => { v.dr.roll(0, shown(200), 1400); api.focus(v.stamp, { pad: 12 }); }); },
      };
      api.finish = () => { typeOn(f[0], "c = 343 m/s  (at 20 \u00b0C)", { dur: 1 }); typeOn(f[1], "d = c \u00b7 t / 2", { dur: 1 }); enter(ruler); v.dr.set(shown(200)); api.unfocus(); };
    },
    rule58(st) {
      const s = K.svg(st, "readCm(): echo microseconds divided by 58");
      T(s, 60, 60, "arduino/4sight_v1.ino \u00b7 readCm()", { class: "ls-k" });
      T(s, 60, 110, "return us ? (long)(us / 58) : -1;", { class: "ls-formula" });
      T(s, 60, 170, "20 \u00b0C: 58.2 \u00b5s per centimetre", { class: "ls-s2" });
      T(s, 60, 206, "\u221210 \u00b0C: a wall at 2.00 m reads 2.12 m (6% too far)", { class: "ls-s2" });
    },
    coat(st, api) {
      const v = stage(st, "A person in a thick coat, 1 m from the sensor");
      v.w.move(860); v.dr.set(0);
      const person = E("g", { transform: "translate(300,110)" }, v.s);
      E("circle", { cx: 30, cy: 22, r: 20, fill: "#e0b48f" }, person);
      E("path", { d: "M0,58 Q30,40 60,58 L66,210 H-6 Z", fill: "#4b3b5c" }, person);
      api.reveal = () => { chirp(v.s, v.tx.x, v.tx.y, 1, 170, "var(--accent)", 700); later(900, () => api.focus(person, { pad: 14 })); };
    },
    try(st, api) {
      const v = stage(st, "Drag the wall; the echo time follows");
      const X = cm => 120 + cm / 400 * 680;
      const lab = T(v.s, 0, 390, "", { class: "ls-k2", "text-anchor": "middle" });
      const ruler = E("path", { d: "", stroke: "var(--ink-2)", "stroke-width": 1.6, fill: "none" }, v.s);
      api.drive = cm => {
        v.w.move(X(cm)); v.dr.set(shown(cm));
        ruler.setAttribute("d", "M120,366 H" + X(cm) + " M120,358 V374 M" + X(cm) + ",358 V374");
        lab.setAttribute("x", (120 + X(cm)) / 2); lab.textContent = fmt(cm / 100, 1) + " m";
        return "echo " + fmt(echoMs(cm), 1) + " ms";
      };
      api.drive(100);
    },
    recall(st) {
      const s = K.svg(st, "Recall", 160);
      T(s, 480, 76, "From memory", { class: "ls-big", "text-anchor": "middle" });
      T(s, 480, 112, "answer in your head first, then reveal", { class: "ls-s2", "text-anchor": "middle" });
    },
  };
  Lesson.mount(root, LESSON_DATA.ch3, VIEWS);
})();
