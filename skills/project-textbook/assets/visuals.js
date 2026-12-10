/* ================== Visual toolkit (assets/visuals.js) ==================
   Declarative figures: a div with class "vfig" and data-kind="iso|sch|wave|flow" that contains one JSON script tag
   (type "application/json") holding the spec; it is drawn on load. See chapter-template.html for the exact markup.
   Widgets can also call V.iso(box, spec), V.sch(...), V.wave(...), V.flow(...).
   NEVER write a closing script tag anywhere in this file, even in a comment: the build inlines it into one script element.
   Keep this file ASCII: write other characters as \u escapes, so a page read in the wrong encoding still works.
   Everything is inline SVG coloured by CSS variables, so all four looks work. Rules behind the choices are in SKILL.md
   ("Visual toolkit"): KiCad symbol geometry, logic-analyzer conventions, isometric 3-tone shading (IBM / Ciechanowski style). */
const V = (() => {
  const reduced = () => !window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  let uid = 0;
  const nid = p => `${p}${++uid}`;
  // Every layout problem a figure finds is said in the console AND kept in window.figureWarnings, so a check script
  // (or the browser tool) can read the full list; a finished book has none.
  const warn = m => { console.warn(m); (window.figureWarnings = window.figureWarnings || []).push(m); };
  function arrowDefs(svg, id, cls) {
    const defs = el("defs", null, svg);
    const m = el("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", class: cls || "ah" }, m);
    return defs;
  }
  function halo(t) { t.setAttribute("paint-order", "stroke"); t.classList.add("halo"); return t; }
  function caption(box, text) {     // plain text, plus <b>...</b> and <code>...</code> (built as elements, never innerHTML)
    if (!text) return; const p = document.createElement("p"); p.className = "vcap"; box.appendChild(p);
    let cur = p;
    String(text).split(/(<\/?(?:b|code)>)/).forEach(s => {
      const m = /^<(\/?)(b|code)>$/.exec(s);
      if (m) { if (m[1]) cur = p; else { cur = document.createElement(m[2]); p.appendChild(cur); } }
      else if (s) cur.appendChild(document.createTextNode(s));
    });
  }
  function controls(box) { const d = document.createElement("div"); d.className = "controls vctl"; box.appendChild(d); return d; }

  /* ---------------- ISO: isometric 3D (true isometric, 30 deg) ----------------
     Axes: x -> screen right-down, y -> left-down, z up. Visible faces: +z top (.t), +y left (.l), +x right (.r).
     part types: box {at:[x,y,z], size:[dx,dy,dz]}, cyl {at:[cx,cy,z0], r, h, axis:"z"|"x"|"y"}, wedge {apex, dir, half, r, zones},
     frustum {apex, dir, hfov, vfov, r}, label-only via "anchor". color: "p1".."p6" | "accent" | "muted" | "warn". */
  const C30 = Math.cos(Math.PI / 6);
  function iso(box, spec) {
    box.innerHTML = "";
    const W = spec.w || 960, H = spec.h || 360, u = spec.unit || 24, O = spec.origin || [W / 2, H * 0.62];
    const center = spec.center || [0, 0];
    let turn = 0, t = spec.explode ? (spec.explode.start || 0) : 0;
    const wrap = document.createElement("div"); wrap.className = "viz"; box.appendChild(wrap);
    function rot([x, y, z]) {        // rotate the model about z through `center` by turn * 90 deg
      let dx = x - center[0], dy = y - center[1];
      for (let k = 0; k < turn; k++) [dx, dy] = [-dy, dx];
      return [center[0] + dx, center[1] + dy, z];
    }
    const P = p => { const [x, y, z] = rot(p); return [O[0] + (x - y) * C30 * u, O[1] + ((x + y) / 2 - z) * u]; };
    const depth = p => { const [x, y, z] = rot(p); return x + y + z; };
    const poly = (g, pts, cls) => el("polygon", { points: pts.map(p => P(p).map(v => v.toFixed(1)).join(",")).join(" "), class: cls }, g);
    function hull(pts) {               // monotone chain convex hull (screen space)
      const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = [];
      for (const p of s) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (const p of s.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
      return lo.slice(0, -1).concat(up.slice(0, -1));
    }
    function boxBounds(part, dz) {
      const [x, y, z] = part.at, [a, b, c] = part.size;
      const corners = [[x, y], [x + a, y], [x, y + b], [x + a, y + b]].map(([px, py]) => rot([px, py, 0]));
      const xs = corners.map(q => q[0]), ys = corners.map(q => q[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z0: z + dz, z1: z + c + dz };
    }
    const unrot = ([x, y, z]) => { let dx = x - center[0], dy = y - center[1]; for (let k = 0; k < turn; k++) [dx, dy] = [dy, -dx]; return [center[0] + dx, center[1] + dy, z]; };
    function drawBox(g, part, dz) {
      const b = boxBounds(part, dz);   // bounds in rotated space; convert corners back so P() re-applies the rotation
      const R = (x, y, z) => unrot([x, y, z]);
      poly(g, [R(b.x0, b.y1, b.z0), R(b.x1, b.y1, b.z0), R(b.x1, b.y1, b.z1), R(b.x0, b.y1, b.z1)], "l");
      poly(g, [R(b.x1, b.y0, b.z0), R(b.x1, b.y1, b.z0), R(b.x1, b.y1, b.z1), R(b.x1, b.y0, b.z1)], "r");
      poly(g, [R(b.x0, b.y0, b.z1), R(b.x1, b.y0, b.z1), R(b.x1, b.y1, b.z1), R(b.x0, b.y1, b.z1)], "t");
      if (part.top) {                  // a flat decal on the top face, e.g. a chip: [x, y, dx, dy] in part-local units
        part.top.forEach(([lx, ly, ldx, ldy, cls]) => {
          const [x, y] = part.at, z = b.z1 + 0.001;
          poly(g, [[x + lx, y + ly, z], [x + lx + ldx, y + ly, z], [x + lx + ldx, y + ly + ldy, z], [x + lx, y + ly + ldy, z]], cls || "decal");
        });
      }
    }
    function ring(c, r, axis, n) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
        pts.push(axis === "z" ? [c[0] + ca, c[1] + sa, c[2]] : axis === "x" ? [c[0], c[1] + ca, c[2] + sa] : [c[0] + ca, c[1], c[2] + sa]);
      }
      return pts;
    }
    function drawCyl(g, part, dz) {
      const axis = part.axis || "z", [cx, cy, cz] = part.at, h = part.h, r = part.r;
      const a = [cx, cy, cz + dz], bEnd = axis === "z" ? [cx, cy, cz + h + dz] : axis === "x" ? [cx + h, cy, cz + dz] : [cx, cy + h, cz + dz];
      const r1 = ring(a, r, axis, 28), r2 = ring(bEnd, r, axis, 28);
      const H2 = hull(r1.concat(r2).map(P));
      el("polygon", { points: H2.map(p => p.map(v => v.toFixed(1)).join(",")).join(" "), class: axis === "z" ? "l" : "t" }, g);
      if (axis === "z") {              // right half of the body in the darker tone
        const half = hull(r1.concat(r2).filter(p => (rot(p)[0] - rot(p)[1]) >= (rot(a)[0] - rot(a)[1]) - 1e-9).map(P));
        el("polygon", { points: half.map(p => p.map(v => v.toFixed(1)).join(",")).join(" "), class: "r" }, g);
      }
      const nearEnd = depth(bEnd) >= depth(a) ? r2 : r1;
      el("polygon", { points: nearEnd.map(P).map(p => p.map(v => v.toFixed(1)).join(",")).join(" "), class: axis === "z" ? "t" : (axis === "x" ? "r" : "l") }, g);
    }
    function drawWedge(g, part, dz) {
      const [ax, ay, az] = part.apex, R = part.r, half = part.half, dir = part.dir || 0, z = az + dz, n = 18;
      const pts = [[ax, ay, z]];
      for (let i = 0; i <= n; i++) { const a = (dir - half + 2 * half * i / n) * Math.PI / 180; pts.push([ax + R * Math.cos(a), ay + R * Math.sin(a), z]); }
      poly(g, pts, "fov");
      for (let k = 1; k < (part.zones || 0); k++) {
        const a = (dir - half + 2 * half * k / part.zones) * Math.PI / 180;
        const p1 = P([ax, ay, z]), p2 = P([ax + R * Math.cos(a), ay + R * Math.sin(a), z]);
        el("line", { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: "fov-line" }, g);
      }
    }
    function drawFrustum(g, part, dz) {
      const [ax, ay, az] = part.apex, R = part.r, d = (part.dir || 0) * Math.PI / 180;
      const f = [Math.cos(d), Math.sin(d), 0], right = [-Math.sin(d), Math.cos(d), 0], up = [0, 0, 1];
      const th = Math.tan(part.hfov / 2 * Math.PI / 180), tv = Math.tan(part.vfov / 2 * Math.PI / 180);
      const A = [ax, ay, az + dz];
      const corner = (sh, sv) => [0, 1, 2].map(i => A[i] + R * (f[i] + sh * th * right[i] + sv * tv * up[i]));
      const cs = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
      for (let i = 0; i < 4; i++) poly(g, [A, cs[i], cs[(i + 1) % 4]], "fov fov-side");   // the four faces make it read as a pyramid
      poly(g, cs, "fov");
      cs.forEach(c => { const p1 = P(A), p2 = P(c); el("line", { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: "fov-line" }, g); });
    }
    function anchorOf(part, dz) {
      if (part.anchor) return [part.anchor[0], part.anchor[1], part.anchor[2] + dz];
      if (part.type === "box") { const [x, y, z] = part.at, [a, b, c] = part.size; return [x + a / 2, y + b / 2, z + c + dz]; }
      if (part.type === "cyl") { const [x, y, z] = part.at; return part.axis === "z" || !part.axis ? [x, y, z + part.h + dz] : [x, y, z + dz]; }
      if (part.type === "wedge" || part.type === "frustum") { const [x, y, z] = part.apex, a = (part.dir || 0) * Math.PI / 180, R = part.r * 0.75; return [x + R * Math.cos(a), y + R * Math.sin(a), z + dz]; }
      return [0, 0, dz];
    }
    function render() {
      const svg = newSvg(wrap, W, H, spec.label || "Isometric figure");
      svg.classList.add("iso");
      const gap = spec.explode ? (spec.explode.gap || 1.5) : 0;
      const items = spec.parts.map(p => {
        const dz = t * gap * (p.explode || 0);
        const a = anchorOf(p, dz);
        return { p, dz, d: p.type === "box" ? depth([p.at[0] + p.size[0] / 2, p.at[1] + p.size[1] / 2, p.at[2] + dz]) : depth(a) + (p.type === "wedge" || p.type === "frustum" ? 100 : 0), a };
      });
      if (spec.shadow !== false) {    // one flat contact shadow under everything (ground plane z = 0)
        const pts = [];
        spec.parts.filter(p => p.type === "box" || p.type === "cyl").forEach(p => {
          if (p.type === "box") { const [x, y] = p.at, [a, b] = p.size; [[x, y], [x + a, y], [x, y + b], [x + a, y + b]].forEach(([px, py]) => pts.push(P([px + 0.25, py + 0.25, 0]))); }
          else ring([p.at[0], p.at[1], 0], p.r, "z", 12).forEach(q => pts.push(P(q)));
        });
        if (pts.length > 2) el("polygon", { points: hull(pts).map(p => p.join(",")).join(" "), class: "shadow" }, svg);
      }
      items.sort((A, B) => A.d - B.d).forEach(({ p, dz }) => {
        const g = el("g", { class: `part pp-${p.color || "muted"}${p.ghost ? " ghost" : ""}` }, svg);
        if (p.id) g.setAttribute("data-part", p.id);
        if (p.type === "box") drawBox(g, p, dz);
        else if (p.type === "cyl") drawCyl(g, p, dz);
        else if (p.type === "wedge") drawWedge(g, p, dz);
        else if (p.type === "frustum") drawFrustum(g, p, dz);
      });
      // Leader-line labels in side gutters, sorted by height, at least 18 px apart.
      const labs = items.filter(i => i.p.label).map(i => ({ text: i.p.label, sub: i.p.sub, at: P(i.a), color: i.p.color || "muted", id: i.p.id }));
      const left = labs.filter(l => l.at[0] < W / 2).sort((a, b) => a.at[1] - b.at[1]);
      const right = labs.filter(l => l.at[0] >= W / 2).sort((a, b) => a.at[1] - b.at[1]);
      [[left, 14, "start"], [right, W - 14, "end"]].forEach(([list, gx, anchor]) => {
        let last = -1e9;
        list.forEach(l => {
          const y = Math.max(l.at[1], last + (l.sub ? 32 : 20)); last = y;
          const ex = anchor === "start" ? gx + 128 : gx - 128;
          el("circle", { cx: l.at[0], cy: l.at[1], r: 2.6, class: "lead-dot" }, svg);
          el("polyline", { points: `${l.at[0]},${l.at[1]} ${ex},${y} ${anchor === "start" ? ex - 6 : ex + 6},${y}`, class: "lead" }, svg);
          halo(txt(svg, anchor === "start" ? gx : gx, y - 3, l.text, { "text-anchor": anchor, class: `lab k-${l.color}` }));
          if (l.sub) halo(txt(svg, gx, y + 12, l.sub, { "text-anchor": anchor, class: "t-s" }));
        });
      });
    }
    render();
    if (spec.explode || spec.turn) {
      const ctl = controls(box);
      if (spec.explode) {
        const lab = document.createElement("label"); lab.textContent = (spec.explode.label || "Explode") + " ";
        const r = document.createElement("input"); r.type = "range"; r.min = 0; r.max = 1; r.step = 0.01; r.value = t;
        r.setAttribute("aria-valuetext", "exploded " + Math.round(t * 100) + "%");
        r.addEventListener("input", () => { t = +r.value; r.setAttribute("aria-valuetext", "exploded " + Math.round(t * 100) + "%"); render(); });
        lab.appendChild(r); ctl.appendChild(lab);
      }
      if (spec.turn) {
        ["Turn left", "Turn right"].forEach((name, k) => {
          const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = name;
          b.addEventListener("click", () => { turn = (turn + (k ? 1 : 3)) % 4; render(); });
          ctl.appendChild(b);
        });
      }
    }
    caption(box, spec.caption);
    return { set(v) { t = v; render(); } };
  }

  /* ---------------- SCH: schematic kit (KiCad geometry, 10 units = 100 mil) ----------------
     parts: ic {id, at:[x,y] top-left, size:[w,h], name, value, pins:[{n, num, side:"left|right|top|bottom", pos, net}]}
            header {id, at: pin-1 tip, pins:N, names:[], nets:[], side:"left|right", name}
            res|res_iec|cap|pcap|diode|led|button {id, at: centre, rot:0|90|180|270, value, nets:[n1, n2]}
            gnd|vcc {at, net, text}   label {at, text, net, dir:"left|right"}
     wires: {net, from:"U1.D2"|[x,y], to:"J1.2"|[x,y], via:[[x,y]...], mode:"hv"|"vh"}  Junction dots are automatic. */
  function sch(box, spec) {
    box.innerHTML = "";
    const S = spec.scale || 2.2, W = spec.w || 960, H = spec.h || 380;
    const wrap = document.createElement("div"); wrap.className = "viz"; box.appendChild(wrap);
    const svg = newSvg(wrap, W, H, spec.label || "Schematic");
    svg.classList.add("sch");
    const g = el("g", { transform: `translate(${spec.pad || 20},${spec.pad || 20}) scale(${S})` }, svg);
    const pinTips = {};                // "U1.D2" -> [x,y]
    const LEN = 10;
    const T = (p, x, y, s, cls, anchor, extra) => txt(p, x, y, s, Object.assign({ class: cls, "text-anchor": anchor || "middle" }, extra || {}));
    const rotPt = ([x, y], r) => r === 90 ? [-y, x] : r === 180 ? [-x, -y] : r === 270 ? [y, -x] : [x, y];
    const SYM = {                      // geometry around the centre; pins: [[x,y] tips]; ext: drawn extent [x0, y0, x1, y1] for labels
      res: { pins: [[0, -15], [0, 15]], ext: [-4, -15, 4, 15], draw: q => { q.line(0, -15, 0, -10, "pin"); q.line(0, 10, 0, 15, "pin"); q.path("M0,-10 L0,-9 L4,-7.5 L-4,-4.5 L4,-1.5 L-4,1.5 L4,4.5 L-4,7.5 L0,9 L0,10", "body"); } },
      res_iec: { pins: [[0, -15], [0, 15]], ext: [-4, -15, 4, 15], draw: q => { q.line(0, -15, 0, -10, "pin"); q.line(0, 10, 0, 15, "pin"); q.rect(-4, -10, 8, 20, "body"); } },
      cap: { pins: [[0, -15], [0, 15]], ext: [-8, -15, 8, 15], draw: q => { q.line(0, -15, 0, -3, "pin"); q.line(0, 3, 0, 15, "pin"); q.line(-8, -3, 8, -3, "plate"); q.line(-8, 3, 8, 3, "plate"); } },
      pcap: { pins: [[0, -15], [0, 15]], ext: [-9, -15, 9, 15], draw: q => { q.line(0, -15, 0, -4, "pin"); q.line(0, 4, 0, 15, "pin"); q.rect(-9, -4, 18, 2, "body"); q.rect(-9, 2, 18, 2, "body solid"); q.line(-7, -9, -3, -9, "pin"); q.line(-5, -11, -5, -7, "pin"); } },
      diode: { pins: [[-15, 0], [15, 0]], ext: [-15, -5, 15, 5], draw: q => { q.line(-15, 0, -5, 0, "pin"); q.line(5, 0, 15, 0, "pin"); q.path("M5,-5 L5,5 L-5,0 Z", "body"); q.line(-5, -5, -5, 5, "body"); } },
      led: { pins: [[-15, 0], [15, 0]], ext: [-15, -13, 15, 5], draw: q => { SYM.diode.draw(q); q.path("M-3,-7 L-9,-13 M-9,-13 L-6,-13 M-9,-13 L-9,-10 M2,-7 L-4,-13 M-4,-13 L-1,-13 M-4,-13 L-4,-10", "pin"); } },
      button: { pins: [[-20, 0], [20, 0]], ext: [-20, -12, 20, 2], draw: q => { q.line(-20, 0, -10, 0, "pin"); q.line(10, 0, 20, 0, "pin"); q.circle(-8, 0, 2, "body"); q.circle(8, 0, 2, "body"); q.line(-10, -5, 10, -5, "body"); q.line(0, -5, 0, -12, "body"); } },
    };
    function drawer(parent, at, r) {
      const tf = ([x, y]) => { const [a, b] = rotPt([x, y], r); return [at[0] + a, at[1] + b]; };
      return {
        line: (x1, y1, x2, y2, cls) => { const a = tf([x1, y1]), b = tf([x2, y2]); return el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls }, parent); },
        rect: (x, y, w, h, cls) => { const a = tf([x, y]), b = tf([x + w, y + h]); return el("rect", { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(b[0] - a[0]), height: Math.abs(b[1] - a[1]), class: cls }, parent); },
        circle: (x, y, rr, cls) => { const a = tf([x, y]); return el("circle", { cx: a[0], cy: a[1], r: rr, class: cls }, parent); },
        path: (d, cls) => el("path", { d: d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => tf([+x, +y]).join(",")), class: cls }, parent),
      };
    }
    const netEls = [];
    function tagNet(e, net) { if (net) { e.setAttribute("data-net", net); netEls.push(e); } return e; }
    spec.parts.forEach(p => {
      const pg = el("g", { class: "sym" }, g);
      if (p.type === "ic") {
        const [x, y] = p.at, [w, h] = p.size;
        el("rect", { x, y, width: w, height: h, class: "body fill" }, pg);
        T(pg, x, y - 4, p.id || "", "ref", "start");
        T(pg, x + w, y - 4, p.name || "", "val", "end");
        if (p.value) {                 // KiCad puts the value under the body; move it inside when a bottom pin would cross it
          const half = String(p.value).length * 1.35 + 3;
          const clear = (p.pins || []).every(q => q.side !== "bottom" || Math.abs(q.pos - w / 2) > half);
          const at = p.valueAt || (clear ? "below" : "inside");
          if (Array.isArray(at)) T(pg, x + at[0], y + at[1], p.value, "val", "start");
          else if (at === "inside") T(pg, x + w / 2, y + h / 2 + 1.5, p.value, "val");
          else T(pg, x + w / 2, y + h + 9, p.value, "val");
        }
        (p.pins || []).forEach(pin => {
          const s = pin.side, pos = pin.pos;
          const base = s === "left" ? [x, y + pos] : s === "right" ? [x + w, y + pos] : s === "top" ? [x + pos, y] : [x + pos, y + h];
          const tip = s === "left" ? [x - LEN, y + pos] : s === "right" ? [x + w + LEN, y + pos] : s === "top" ? [x + pos, y - LEN] : [x + pos, y + h + LEN];
          tagNet(el("line", { x1: tip[0], y1: tip[1], x2: base[0], y2: base[1], class: "pin" }, pg), pin.net);
          const nx = s === "left" ? base[0] + 2 : s === "right" ? base[0] - 2 : base[0], ny = s === "top" ? base[1] + 6 : s === "bottom" ? base[1] - 2 : base[1] + 1.7;
          T(pg, nx, ny, pin.n, "pname", s === "left" ? "start" : s === "right" ? "end" : "middle");
          if (pin.num !== undefined) {   // beside the pin line, never on it: above a horizontal pin, left of a vertical one
            if (s === "left" || s === "right") T(pg, (tip[0] + base[0]) / 2, base[1] - 1.2, String(pin.num), "pnum");
            else T(pg, tip[0] - 1.2, (tip[1] + base[1]) / 2 + 1.5, String(pin.num), "pnum", "end");
          }
          pinTips[`${p.id}.${pin.n}`] = tip; if (pin.num !== undefined) pinTips[`${p.id}.${pin.num}`] = tip;
        });
      } else if (p.type === "header") {
        const [x, y] = p.at, n = p.pins, right = p.side === "right";
        const bx = right ? x - 25 : x + 15;
        el("rect", { x: bx, y: y - 5, width: 10, height: 10 * (n - 1) + 10, class: "body fill" }, pg);
        T(pg, bx + 5, y - 9, p.id || "", "ref");
        if (p.name) T(pg, right ? bx - 3 : bx + 13, y - 9, p.name, "val", right ? "end" : "start");
        for (let i = 0; i < n; i++) {
          const py = y + 10 * i, base = right ? x - 15 : x + 15;
          tagNet(el("line", { x1: x, y1: py, x2: base, y2: py, class: "pin" }, pg), p.nets && p.nets[i]);
          el("rect", { x: right ? bx + 5 : bx, y: py - 0.5, width: 5, height: 1, class: "body solid" }, pg);
          T(pg, (x + base) / 2, py - 1.2, String(i + 1), "pnum");
          if (p.names && p.names[i]) T(pg, right ? bx - 2 : bx + 12, py + 1.7, p.names[i], "pname", right ? "end" : "start");
          pinTips[`${p.id}.${i + 1}`] = [x, py]; if (p.names && p.names[i]) pinTips[`${p.id}.${p.names[i]}`] = [x, py];
        }
      } else if (SYM[p.type]) {
        const r = p.rot || 0, q = drawer(pg, p.at, r);
        SYM[p.type].draw(q);
        SYM[p.type].pins.forEach((pt, i) => { const [a, b] = rotPt(pt, r); pinTips[`${p.id}.${i + 1}`] = [p.at[0] + a, p.at[1] + b]; });
        // Labels clear the drawn symbol: beside a vertical part, ref above and value below a horizontal one (KiCad's habit).
        const [t1, t2] = SYM[p.type].pins.map(pt => rotPt(pt, r)), e = SYM[p.type].ext;
        const cs = [[e[0], e[1]], [e[2], e[1]], [e[0], e[3]], [e[2], e[3]]].map(c => rotPt(c, r));
        const ex1 = Math.max(...cs.map(c => c[0])), ey0 = Math.min(...cs.map(c => c[1])), ey1 = Math.max(...cs.map(c => c[1]));
        if (t1[0] === t2[0]) {
          T(pg, p.at[0] + ex1 + 2, p.at[1] - 2, p.id || "", "ref", "start");
          if (p.value) T(pg, p.at[0] + ex1 + 2, p.at[1] + 4, p.value, "val", "start");
        } else {
          T(pg, p.at[0], p.at[1] + ey0 - 2.5, p.id || "", "ref");
          if (p.value) T(pg, p.at[0], p.at[1] + ey1 + 6.5, p.value, "val");
        }
        if (p.nets) pg.querySelectorAll(".pin").forEach((e, i) => tagNet(e, p.nets[Math.min(i, p.nets.length - 1)]));
      } else if (p.type === "gnd") {
        const [x, y] = p.at;
        tagNet(el("line", { x1: x, y1: y, x2: x, y2: y + 5, class: "pin" }, pg), p.net || "GND");
        el("path", { d: `M${x - 5},${y + 5} L${x + 5},${y + 5} L${x},${y + 10} Z`, class: "body" }, pg);
        pinTips[p.id || `GND@${x},${y}`] = [x, y];
      } else if (p.type === "vcc") {
        const [x, y] = p.at;
        tagNet(el("line", { x1: x, y1: y, x2: x, y2: y - 8, class: "pin" }, pg), p.net);
        el("path", { d: `M${x - 3},${y - 5} L${x},${y - 9} L${x + 3},${y - 5}`, class: "body" }, pg);
        T(pg, x, y - 12, p.text || p.net || "VCC", "val");
      } else if (p.type === "label") {
        const [x, y] = p.at, l = (p.text || p.net).length * 2.9 + 4, dir = p.dir === "left" ? -1 : 1;
        const d = dir > 0 ? `M${x},${y} L${x + 3},${y - 3} L${x + 3 + l},${y - 3} L${x + 3 + l},${y + 3} L${x + 3},${y + 3} Z` : `M${x},${y} L${x - 3},${y - 3} L${x - 3 - l},${y - 3} L${x - 3 - l},${y + 3} L${x - 3},${y + 3} Z`;
        tagNet(el("path", { d, class: "glabel" }, pg), p.net);
        T(pg, x + dir * (3 + l / 2), y + 1.7, p.text || p.net, "lbl");
      }
    });
    const tip = ref => Array.isArray(ref) ? ref : (pinTips[ref] || (warn("schematic: unknown pin " + ref), [0, 0]));
    const segs = [];
    (spec.wires || []).forEach(w => {
      const pts = [tip(w.from)].concat(w.via || [], [tip(w.to)]), out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = out[out.length - 1], b = pts[i];
        if (a[0] !== b[0] && a[1] !== b[1]) out.push((w.mode || "hv") === "hv" ? [b[0], a[1]] : [a[0], b[1]]);
        out.push(b);
      }
      tagNet(el("polyline", { points: out.map(p => p.join(",")).join(" "), class: "wire" }, g), w.net);
      for (let i = 1; i < out.length; i++) segs.push({ a: out[i - 1], b: out[i], net: w.net });
      w._ends = [out[0], out[out.length - 1]];
    });
    // Junction dots: a wire end landing inside another segment of the same net, or 3+ ends meeting.
    const key = p => p.join(",");
    const ends = {};
    (spec.wires || []).forEach(w => w._ends.forEach(p => { ends[key(p)] = (ends[key(p)] || 0) + 1; }));
    const dots = new Set();
    (spec.wires || []).forEach(w => w._ends.forEach(p => {
      if (ends[key(p)] >= 3) dots.add(key(p) + "|" + w.net);
      segs.forEach(s => {
        if (s.net !== w.net) return;
        const inside = (s.a[0] === s.b[0] && p[0] === s.a[0] && p[1] > Math.min(s.a[1], s.b[1]) && p[1] < Math.max(s.a[1], s.b[1])) ||
          (s.a[1] === s.b[1] && p[1] === s.a[1] && p[0] > Math.min(s.a[0], s.b[0]) && p[0] < Math.max(s.a[0], s.b[0]));
        if (inside) dots.add(key(p) + "|" + w.net);
      });
    }));
    dots.forEach(k => { const [pt, net] = k.split("|"); const [x, y] = pt.split(",").map(Number); tagNet(el("circle", { cx: x, cy: y, r: 1.8, class: "junction" }, g), net); });
    if (spec.title) {                  // ISO 7200-style title block, bottom right
      const tb = spec.title, bw = 260, bh = 52, x = W - bw - 10, y = H - bh - 10, tg = el("g", { class: "tblock" }, svg);
      el("rect", { x, y, width: bw, height: bh, class: "tb" }, tg);
      el("line", { x1: x, y1: y + 22, x2: x + bw, y2: y + 22, class: "tb" }, tg);
      [x + 100, x + 140, x + 205].forEach(lx => el("line", { x1: lx, y1: y + 22, x2: lx, y2: y + bh, class: "tb" }, tg));
      txt(tg, x + 8, y + 16, tb.text, { class: "tb-title" });
      [["Doc", tb.id, x + 6], ["Rev", tb.rev, x + 106], ["Date", tb.date, x + 146], ["Sheet", tb.sheet, x + 211]].forEach(([k, v, lx]) => {
        txt(tg, lx, y + 32, k, { class: "tb-k" }); txt(tg, lx, y + 46, v || "", { class: "tb-v" });
      });
    }
    const read = document.createElement("p"); read.className = "vcap"; read.textContent = spec.hint || "Hover or tap a wire to highlight its whole net.";
    box.appendChild(read);
    const base = read.textContent;
    function hi(net) { netEls.forEach(e => e.classList.toggle("hi", e.getAttribute("data-net") === net)); read.textContent = net ? `Net ${net}${spec.nets && spec.nets[net] ? ": " + spec.nets[net] : ""}` : base; }
    netEls.forEach(e => { e.addEventListener("pointerenter", () => hi(e.getAttribute("data-net"))); e.addEventListener("click", () => hi(e.getAttribute("data-net"))); });
    svg.addEventListener("pointerleave", () => hi(null));
    caption(box, spec.caption);
  }

  /* ---------------- WAVE: logic-analyzer timing view ----------------
     channels: {name, color:0..7 (resistor code), edges:[[t, level], ...]} level 0 | 1 | "x" | "z"; times in seconds
               {name, color, type:"bus", segs:[[t0, t1, "text"], ...]} decoded bytes / states as hexagon bubbles
     marks: [{t, label}]  measure: [{a, b, ch, label}]  cursors: [ta, tb] (draggable, show dt and 1/dt) */
  const SI = t => { const a = Math.abs(t); return a >= 1 ? fmt(t, 3) + " s" : a >= 1e-3 ? fmt(t * 1e3, a >= 1e-2 ? 1 : 2) + " ms" : a >= 1e-6 ? fmt(t * 1e6, 1) + " \u00b5s" : fmt(t * 1e9, 0) + " ns"; };
  function tickLabel(t, step) {        // unit chosen by the tick step, decimals only when the step needs them
    const [k, u] = step >= 1 ? [1, "s"] : step >= 1e-3 ? [1e3, "ms"] : step >= 1e-6 ? [1e6, "\u00b5s"] : [1e9, "ns"];
    const dec = Math.max(0, Math.ceil(-Math.log10(step * k) - 1e-9));
    return fmt(t * k, dec) + " " + u;
  }
  function niceStep(span, n) { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
  function wave(box, spec) {
    box.innerHTML = "";
    const W = spec.w || 960, GUT = 118, RH = spec.rowH || 34, TOP = 30, chans = spec.channels;
    const H = TOP + chans.length * RH + 28;
    const t0 = spec.t0 || 0, t1 = spec.t1, X = t => GUT + (t - t0) / (t1 - t0) * (W - GUT - 14);
    const Tm = x => t0 + (x - GUT) / (W - GUT - 14) * (t1 - t0);
    let cur = spec.cursors ? spec.cursors.slice() : null;
    const wrap = document.createElement("div"); wrap.className = "viz"; box.appendChild(wrap);
    const read = document.createElement("div"); read.className = "stats"; box.appendChild(read);
    let checked = false;   // text checks run on the first draw only, not on every cursor move
    function render() {
      const svg = newSvg(wrap, W, H, spec.label || "Timing diagram");
      svg.classList.add("wave");
      el("rect", { x: GUT, y: TOP - 4, width: W - GUT - 14, height: chans.length * RH + 4, class: "wv-bg" }, svg);
      const step = niceStep(t1 - t0, 6);
      for (let t = Math.ceil(t0 / step) * step; t <= t1 + 1e-12; t += step) {
        const x = X(t);
        el("line", { x1: x, y1: TOP - 8, x2: x, y2: TOP + chans.length * RH, class: "wv-grid" }, svg);
        if (cur && cur.some(ct => Math.abs(X(ct) - x) < 24)) continue;   // a cursor flag sits here: drop the label, keep the grid line
        const edge = x > W - 40 ? "end" : "middle";                     // the last label stays inside the frame
        txt(svg, edge === "end" ? Math.min(x + 6, W - 2) : x, TOP - 12, tickLabel(t, step), { "text-anchor": edge, class: "wv-tick" });
      }
      chans.forEach((c, i) => {
        const y0 = TOP + i * RH, hi = y0 + 7, lo = y0 + RH - 9, mid = (hi + lo) / 2;
        el("rect", { x: 8, y: y0 + 8, width: 10, height: 14, rx: 2, class: `wv-chip wc${c.color || 0}` }, svg);
        const nm = txt(svg, 24, y0 + 20, c.name, { class: "wv-name" });
        if (!checked && nm && nm.getComputedTextLength && nm.getComputedTextLength() > GUT - 30) warn(`wave: row name "${c.name}" runs into the trace; shorten it to about 14 characters`);
        el("line", { x1: GUT, y1: y0 + RH - 1, x2: W - 14, y2: y0 + RH - 1, class: "wv-sep" }, svg);
        if (c.type === "bus") {
          (c.segs || []).forEach(([a, b, text]) => {
            const xa = X(a), xb = X(b), cap = Math.min((xb - xa) / 4, 5);
            el("path", { d: `M${xa},${mid} L${xa + cap},${hi} L${xb - cap},${hi} L${xb},${mid} L${xb - cap},${lo} L${xa + cap},${lo} Z`, class: `wv-bus wc${c.color || 0}` }, svg);
            const room = xb - xa - 2 * cap;
            let s = String(text); while (s.length > 1 && s.length * 6.6 > room) s = s.slice(0, -2) + "\u2026";
            if (!checked && s !== String(text)) warn(`wave: bus text "${text}" is cut to "${s}"; widen the segment, widen the figure or shorten the words`);
            if (room > 8) txt(svg, (xa + xb) / 2, mid + 4, s, { "text-anchor": "middle", class: "wv-bus-t" });
          });
          return;
        }
        let d = "", last = null;
        const ev = c.edges.slice().sort((a, b) => a[0] - b[0]);
        const lv = v => v === 1 ? hi : v === 0 ? lo : mid;
        ev.forEach(([t, v], k) => {
          const x = Math.max(GUT, X(t)), y = lv(v);
          if (k === 0) d += `M${GUT},${y} `;
          else d += `L${x},${lv(last)} L${x},${y} `;
          last = v;
        });
        d += `L${W - 14},${lv(last)}`;
        el("path", { d, class: `wv-trace wc${c.color || 0}` }, svg);
        // Pulses narrower than 2 px are widened so they stay visible.
        for (let k = 0; k + 1 < ev.length; k++) if (ev[k][1] === 1 && X(ev[k + 1][0]) - X(ev[k][0]) < 2) el("rect", { x: X(ev[k][0]), y: hi, width: 2, height: lo - hi, class: `wv-pulse wc${c.color || 0}` }, svg);
      });
      (spec.measure || []).forEach(m => {
        // Mid-row on a signal (clear of a high pulse's trace); on a bus, under the phase bubbles so their names stay readable.
        const bus = chans[m.ch] && chans[m.ch].type === "bus", xa = X(m.a), xb = X(m.b);
        const y = bus ? TOP + m.ch * RH + RH - 5 : TOP + m.ch * RH + RH / 2 + 1;
        el("line", { x1: xa, y1: y, x2: xb, y2: y, class: "wv-meas", "marker-start": "url(#wvA)", "marker-end": "url(#wvA)" }, svg);
        halo(txt(svg, (xa + xb) / 2, bus ? y + 4 : y - 3, `${m.label ? m.label + ": " : ""}${SI(m.b - m.a)}`, { "text-anchor": "middle", class: "wv-meas-t" }));
      });
      arrowDefs(svg, "wvA", "ah-a");
      (spec.marks || []).forEach(m => {
        const x = X(m.t);
        el("line", { x1: x, y1: TOP - 4, x2: x, y2: TOP + chans.length * RH, class: "wv-mark" }, svg);
        const endSide = x > W - 170;
        halo(txt(svg, endSide ? x - 3 : x + 3, TOP + chans.length * RH + 14, m.label, { class: "wv-mark-t", "text-anchor": endSide ? "end" : "start" }));
      });
      if (cur) cur.forEach((t, k) => {
        const x = X(t), g = el("g", { class: "wv-cursor", tabindex: 0, role: "slider", "aria-label": `Cursor ${k ? "B" : "A"}`, "aria-valuetext": SI(t) }, svg);
        el("line", { x1: x, y1: TOP - 6, x2: x, y2: TOP + chans.length * RH, class: "wv-cur" }, g);
        el("rect", { x: x - 9, y: TOP - 26, width: 18, height: 14, rx: 3, class: "wv-cur-h" }, g);
        txt(g, x, TOP - 15, k ? "B" : "A", { "text-anchor": "middle", class: "wv-cur-t" });
        el("rect", { x: x - 8, y: TOP - 26, width: 16, height: chans.length * RH + 24, class: "hit" }, g);
        g.addEventListener("pointerdown", e => {
          e.preventDefault(); g.setPointerCapture(e.pointerId);
          const move = ev => { const r = svg.getBoundingClientRect(); const sx = (ev.clientX - r.left) * W / r.width; cur[k] = Math.min(t1, Math.max(t0, Tm(sx))); render(); };
          g.addEventListener("pointermove", move);
          g.addEventListener("pointerup", () => g.removeEventListener("pointermove", move), { once: true });
        });
        g.addEventListener("keydown", e => {
          const stepT = (t1 - t0) / 200;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); cur[k] = Math.min(t1, Math.max(t0, cur[k] + (e.key === "ArrowRight" ? stepT : -stepT))); render(); svg.querySelectorAll(".wv-cursor")[k].focus(); }
        });
      });
      if (cur) { const dt = Math.abs(cur[1] - cur[0]); read.innerHTML = stat("Cursor A", SI(cur[0])) + stat("Cursor B", SI(cur[1])) + stat("\u0394t", SI(dt)) + (spec.noFreq ? "" : stat("1/\u0394t", dt > 0 ? fmt(1 / dt, 1 / dt >= 100 ? 0 : 1) + " Hz" : "\u2014")) +(spec.dtNote ? stat(spec.dtNote[0], spec.dtNote[1](dt)) : "") +
        (spec.dtCalc ? stat(spec.dtCalc.label, fmt(new Function("dt", "return (" + spec.dtCalc.expr + ");")(dt), spec.dtCalc.fix || 0) + (spec.dtCalc.unit ? " " + spec.dtCalc.unit : "")) : ""); }
      checked = true;
    }
    render();
    caption(box, spec.caption);
    return { render };
  }

  /* ---------------- FLOW: polished block diagram ----------------
     nodes: {id, x, y, w, h, title, sub, tag, tone:"p1".."p6"|"accent"|"warn"|"muted", glyph, info}
     edges: {from, to, label, fromSide, toSide:"left|right|top|bottom", tone, flow:true (moving dots), dashed,
             weight (extra stroke width: show volume), packet:"doc"|"coin"|"card"|"dot" (what travels), packets (how many)}
     groups: {x, y, w, h, label}    lanes: {y, h, label, sub, tone, x, w}    notes: {x, y, w, title, text, at:[x,y], tone}
     axis: {y, x0, x1, from, to, step, every, label, marks:[{v, label, top, tone, dx, anchor}]}
     A node with "kind" is drawn as a picture of the real thing (see ART below) instead of a card. */
  const GLYPH = {
    chip: "M3,3h10v10h-10z M5,0v3 M8,0v3 M11,0v3 M5,13v3 M8,13v3 M11,13v3 M0,5h3 M0,8h3 M0,11h3 M13,5h3 M13,8h3 M13,11h3",
    cam: "M1,4h10v8h-10z M11,6l4,-2v8l-4,-2 M4,4l1,-2h3l1,2",
    wave: "M2,8a6,6 0 0 1 12,0 M5,8a3,3 0 0 1 6,0 M8,8v0.1",
    cloud: "M4,12h8a3,3 0 0 0 0,-6a4,4 0 0 0 -8,-1a3,3 0 0 0 0,7z",
    cpu: "M2,2h12v12h-12z M5,5h6v6h-6z",
    ear: "M5,13c3,0 2,-3 4,-4c2,-1 3,-3 2,-5c-1,-3 -6,-3 -7,1",
    sensor: "M2,5h12v6h-12z M5,8m-2,0a2,2 0 1 0 4,0a2,2 0 1 0 -4,0 M11,8m-2,0a2,2 0 1 0 4,0a2,2 0 1 0 -4,0",
    motor: "M8,8m-6,0a6,6 0 1 0 12,0a6,6 0 1 0 -12,0 M8,2v12 M2,8h12",
    battery: "M1,4h12v8h-12z M13,6h2v4h-2 M3,6v4 M6,6v4",
    link: "M3,8h10 M10,5l3,3l-3,3 M6,5l-3,3l3,3",
  };
  /* Pictures for flow nodes: node.kind draws the real object (a person, an invoice, a card, a screen ...)
     inside the node's box (x, y, w, h) instead of a card, and puts title / sub / stat under it
     (node.label: "below" (default) | "right" | "left" | "above" | "none"). Text inside a picture is real
     example data from the project; it is shortened with an ellipsis when it does not fit.
       person {hat, vest, count 1-3}        desk {rows}                      store {sign}
       card {bank, brand, holder, count}    doc {head, ref, meta[], lines:[[text, amount]], hl, total, stamp, stack}
       receipt {head, meta[], lines, total, stamp}   statement {head, lines:[[date, text, amount]], hl: index or [indexes]}
       mail {from, attach}                  folder {text}                    db {rows:[[text, value]]}
       screen {url, tabs[], tab, head, rows:[[text, chip, chipTone]]}       phone {screen:"snap"|"list", rows}
       monitor {head, cols[], colw[], rows:[[cells]], hl}                   ai {text}     script {head}
       bank {text}   excavator   truck   toolbox   gear   clock {time:"01:15"}
       server {text, lines[], count 1-3}    bucket {text}    shield {text}    lock    globe {text}
       queue {rows}    building {sign}
     Any kind also takes badge (a count in a circle), night: true (a moon: it runs overnight) and
     meter {segs:[[value, tone]], max} (a stacked bar under the picture: shares you can see at a glance). */
  const CW = { t: 4.85, tb: 5.2, tt: 5.6 };   // approximate character widths of the picture fonts
  const fit = (s, px, cw) => { s = String(s); const k = Math.max(1, Math.floor(px / cw)); return s.length > k ? s.slice(0, k - 1) + "\u2026" : s; };
  function page(a, w, h, f, cls) {
    el("path", { d: `M0,0 H${w - f} L${w},${f} V${h} H0 Z`, class: cls || "ar-paper" }, a);
    if (f) el("path", { d: `M${w - f},0 V${f} H${w} Z`, class: "ar-fold" }, a);
  }
  function rows(a, x, y, w, yMax, list, hl) { // [text, amount] rows; hl: indexes to highlight; returns the next baseline
    hl = [].concat(hl == null ? [] : hl);
    for (const [i, r] of list.entries()) {
      if (y > yMax) { txt(a, x, y - 2, "\u2026", { class: "ar-t" }); return y + 10; }
      if (hl.includes(i)) el("rect", { x: x - 3, y: y - 8, width: w + 6, height: 10.5, rx: 1.5, class: "ar-hl" }, a);
      const amt = r[1] == null ? "" : String(r[1]), aw = amt ? amt.length * CW.t + 6 : 0;
      txt(a, x, y, fit(r[0], w - aw, CW.t), { class: "ar-t" });
      if (amt) txt(a, x + w, y, amt, { class: "ar-t", "text-anchor": "end" });
      y += 10;
    }
    return y;
  }
  function bars(a, x, y, w, yMax) {          // grey placeholder lines when a picture has no real text
    const L = [0.9, 0.7, 0.8, 0.55, 0.75, 0.6];
    for (let i = 0; y + 3 <= yMax && i < 6; i++, y += 8) el("rect", { x, y, width: w * L[i], height: 3, rx: 1.5, class: "ar-ph" }, a);
    return y;
  }
  function stamp(a, s, cx, cy) {
    const g = el("g", { transform: `rotate(-9 ${cx} ${cy})`, class: "ar-stamp" }, a), w = s.length * 6.4 + 12;
    el("rect", { x: cx - w / 2, y: cy - 8, width: w, height: 16, rx: 2 }, g);
    txt(g, cx, cy + 3.5, s, { "text-anchor": "middle" });
  }
  function docText(a, n, w, h) {
    el("rect", { x: 0, y: 0, width: 3, height: h, class: "ar-edge" }, a);
    let y = 14; const x = 9, iw = w - 17;
    if (n.head) { txt(a, x, y, fit(n.head, iw - 8, CW.tt), { class: "ar-tt" }); y += 10; }
    if (n.ref) { txt(a, x, y, fit(n.ref, iw, CW.t), { class: "ar-t" }); y += 10; }
    (n.meta || []).forEach(m => { txt(a, x, y, fit(m, iw, CW.t), { class: "ar-t" }); y += 10; });
    const foot = n.total ? 16 : 6;
    if (n.lines) { el("path", { d: `M${x},${y - 5} H${x + iw}`, class: "ar-ink" }, a); y = rows(a, x, y + 5, iw, h - foot - 8, n.lines, n.hl); }
    else y = bars(a, x, y + 1, iw, h - foot - 4);
    if (n.total != null) {
      const ty = Math.min(y + 5, h - 6);
      el("path", { d: `M${x},${ty - 9} H${x + iw}`, class: "ar-ink" }, a);
      txt(a, x, ty, "TOTAL", { class: "ar-tb" }); txt(a, x + iw, ty, String(n.total), { class: "ar-tb", "text-anchor": "end" });
    }
    if (n.stamp) stamp(a, n.stamp, w / 2, h * 0.62);
  }
  function fitBox(a, n, W, H) { const s = Math.min(n.w / W, n.h / H); return el("g", { transform: `translate(${((n.w - W * s) / 2).toFixed(1)},${(n.h - H * s).toFixed(1)}) scale(${s.toFixed(3)})` }, a); }
  function gear(a, cx, cy, R) {
    let d = ""; const k = 8;
    for (let i = 0; i < k * 4; i++) { const t = i / (k * 4) * 2 * Math.PI, r = i % 4 < 2 ? R : R * 0.74; d += (i ? "L" : "M") + (cx + r * Math.cos(t)).toFixed(1) + "," + (cy + r * Math.sin(t)).toFixed(1); }
    el("path", { d: d + "Z", class: "ar-solid" }, a); el("circle", { cx, cy, r: R * 0.32, class: "ar-hole" }, a);
  }
  const star = (cx, cy, R) => { const q = R * 0.1; return `M${cx},${cy - R} Q${cx + q},${cy - q} ${cx + R},${cy} Q${cx + q},${cy + q} ${cx},${cy + R} Q${cx - q},${cy + q} ${cx - R},${cy} Q${cx - q},${cy - q} ${cx},${cy - R} Z`; };
  function moon(a, x, y, r) { el("path", { d: `M${x},${y - r} A${r},${r} 0 1 0 ${x},${y + r} A${r * 0.72},${r} 0 1 1 ${x},${y - r} Z`, class: "ar-moon" }, a); }
  function badge(a, x, y, s) { const w = Math.max(18, s.length * 6.6 + 10); el("rect", { x: x - w / 2, y: y - 9, width: w, height: 18, rx: 9, class: "ar-badge" }, a); txt(a, x, y + 3.7, s, { class: "ar-badge-t", "text-anchor": "middle" }); }
  const ART = {
    person(a, n) {
      const cnt = Math.min(n.count || 1, 3), s = Math.min(n.h, cnt > 1 ? n.w * 0.58 : n.w * 0.9);
      const one = (cx, s) => {
        const top = n.h - s, hr = s * 0.17, hy = top + s * 0.27, sy = top + s * 0.53, bw = s * 0.37, g = el("g", null, a);
        el("path", { d: `M${cx - bw},${n.h} C${cx - bw},${sy + s * 0.08} ${cx - bw * 0.7},${sy} ${cx},${sy} C${cx + bw * 0.7},${sy} ${cx + bw},${sy + s * 0.08} ${cx + bw},${n.h} Z`, class: "ar-tone" }, g);
        if (n.vest) { [0.74, 0.88].forEach(f => el("path", { d: `M${cx - bw * 0.86},${top + s * f} H${cx + bw * 0.86}`, class: "ar-stripe" }, g)); el("path", { d: `M${cx},${sy + 2} V${n.h}`, class: "ar-ink" }, g); }
        el("circle", { cx, cy: hy, r: hr, class: "ar-skin" }, g);
        if (n.hat) {
          el("path", { d: `M${cx - hr * 1.08},${hy - hr * 0.12} A${hr * 1.08},${hr * 1.08} 0 0 1 ${cx + hr * 1.08},${hy - hr * 0.12} Z`, class: "ar-hat" }, g);
          el("rect", { x: cx - hr * 1.42, y: hy - hr * 0.24, width: hr * 2.84, height: hr * 0.28, rx: hr * 0.12, class: "ar-hat" }, g);
        }
      };
      const at = cnt === 1 ? [[0, 1]] : cnt === 2 ? [[-0.34, 0.86], [0.2, 1]] : [[-0.5, 0.84], [0.5, 0.84], [0, 1]];
      at.forEach(([dx, k]) => one(n.w / 2 + dx * s, s * k));
    },
    desk(a, n) {
      const w = n.w, h = n.h, dy = h * 0.78, mx = w * 0.5, my = h * 0.08, mw = w * 0.5, mh = h * 0.56;
      ART.person(a, { w: w * 0.5, h: h * 1.02, hat: n.hat });       // seated: the desk hides the lower body
      el("rect", { x: mx, y: my, width: mw, height: mh, rx: 3, class: "ar-device" }, a);
      el("rect", { x: mx + 3, y: my + 3, width: mw - 6, height: mh - 6, rx: 1.5, class: "ar-screen" }, a);
      if (n.rows) rows(a, mx + 6, my + 13, mw - 12, my + mh - 8, n.rows); else bars(a, mx + 7, my + 8, mw - 14, my + mh - 6);
      el("path", { d: `M${mx + mw / 2 - 3},${my + mh} h6 l2,${dy - my - mh} h-10 Z`, class: "ar-device" }, a);
      el("rect", { x: 0, y: dy, width: w, height: 6, rx: 2, class: "ar-desk" }, a);
      el("path", { d: `M${w * 0.06},${dy + 6} V${h} M${w * 0.94},${dy + 6} V${h}`, class: "ar-ink" }, a);
    },
    store(a, n) {
      const w = n.w, h = n.h, sh = h * 0.22, ah = h * 0.13, k = 6, sw = w / k;
      el("rect", { x: w * 0.04, y: sh, width: w * 0.92, height: h - sh, class: "ar-paper" }, a);
      el("rect", { x: 0, y: 0, width: w, height: sh, rx: 2, class: "ar-solid" }, a);
      if (n.sign) txt(a, w / 2, sh / 2 + 3.3, fit(n.sign, w - 10, CW.tt), { class: "ar-on", "text-anchor": "middle" });
      for (let i = 0; i < k; i++) el("path", { d: `M${i * sw},${sh} h${sw} v${ah} a${sw / 2},${sw / 3} 0 0 1 ${-sw},0 z`, class: i % 2 ? "ar-paper" : "ar-tone" }, a);
      const wy = sh + ah + sw / 3 + 4, wh = h - wy - h * 0.08;
      el("rect", { x: w * 0.1, y: wy, width: w * 0.46, height: wh, class: "ar-glass" }, a);
      [0.45, 0.9].forEach(f => {
        const yy = wy + wh * f; el("path", { d: `M${w * 0.1},${yy} H${w * 0.56}`, class: "ar-ink" }, a);
        for (let j = 0; j < 3; j++) el("rect", { x: w * (0.14 + j * 0.13), y: yy - wh * 0.28, width: w * 0.08, height: wh * 0.28, class: "ar-tone" }, a);
      });
      el("rect", { x: w * 0.64, y: wy, width: w * 0.24, height: h - wy, class: "ar-tone" }, a);
      el("circle", { cx: w * 0.84, cy: wy + (h - wy) * 0.55, r: 1.6, class: "ar-knob" }, a);
    },
    card(a, n) {
      const k = Math.min(n.count || 1, 3), cw = Math.min(n.w - 7 * (k - 1), (n.h - 7 * (k - 1)) * 1.586), ch = cw / 1.586, x0 = n.w - cw, y0 = n.h - ch;
      for (let i = k - 1; i >= 1; i--) el("rect", { x: x0 - 7 * i, y: y0 - 7 * i, width: cw, height: ch, rx: ch * 0.08, class: "ar-tone" }, a);
      el("rect", { x: x0, y: y0, width: cw, height: ch, rx: ch * 0.08, class: "ar-solid" }, a);
      if (n.bank) txt(a, x0 + cw * 0.08, y0 + ch * 0.2, n.bank, { class: "ar-on" });
      const cx = x0 + cw * 0.09, cy = y0 + ch * 0.32, chw = cw * 0.16, chh = ch * 0.22;
      el("rect", { x: cx, y: cy, width: chw, height: chh, rx: 2, class: "ar-chip" }, a);
      el("path", { d: `M${cx},${cy + chh / 2} H${cx + chw} M${cx + chw / 2},${cy} V${cy + chh}`, class: "ar-chipl" }, a);
      for (let i = 1; i <= 3; i++) el("path", { d: `M${cx + chw + 4 + i * 3},${cy + chh / 2 - i * 2.3} a${i * 2.5},${i * 2.5} 0 0 1 0,${i * 4.6}`, class: "ar-onl" }, a);
      txt(a, x0 + cw * 0.08, y0 + ch * 0.7, fit("\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022", cw * 0.84, 4.2), { class: "ar-onm" });
      if (n.holder) txt(a, x0 + cw * 0.08, y0 + ch * 0.89, fit(String(n.holder).toUpperCase(), cw * 0.58, 4.6), { class: "ar-ons" });
      if (n.brand) txt(a, x0 + cw * 0.92, y0 + ch * 0.89, n.brand, { class: "ar-brand", "text-anchor": "end" });
    },
    doc(a, n) {
      const k = Math.min(n.stack || 0, 3), pw = n.w - k * 4, ph = n.h - k * 4;
      for (let i = k; i >= 1; i--) page(el("g", { transform: `translate(${i * 4},${(k - i) * 4})` }, a), pw, ph, 0);
      const f = el("g", { transform: `translate(0,${k * 4})` }, a);
      page(f, pw, ph, Math.min(12, pw * 0.14));
      docText(f, n, pw, ph);
    },
    receipt(a, n) {
      const w = n.w, h = n.h, z = 4, k = Math.max(4, Math.round(w / 9));
      let d = `M0,0 H${w} V${h - z}`;
      for (let i = 0; i < k; i++) d += ` L${(w - (i + 0.5) * w / k).toFixed(1)},${h} L${(w - (i + 1) * w / k).toFixed(1)},${h - z}`;
      el("path", { d: d + " Z", class: "ar-paper" }, a);
      let y = 13;
      if (n.head) { txt(a, w / 2, y, fit(n.head, w - 10, CW.tt), { class: "ar-tt", "text-anchor": "middle" }); y += 10; }
      (n.meta || []).forEach(m => { txt(a, w / 2, y, fit(m, w - 10, CW.t), { class: "ar-t", "text-anchor": "middle" }); y += 10; });
      if (n.head || n.meta) el("path", { d: `M6,${y - 5} H${w - 6}`, class: "ar-ink dash" }, a);
      y = n.lines ? rows(a, 6, y + 5, w - 12, h - 26, n.lines) : bars(a, 6, y + 1, w - 12, h - (n.total != null ? 24 : 8));
      if (n.total != null) { const ty = Math.min(y + 6, h - 10); el("path", { d: `M6,${ty - 9} H${w - 6}`, class: "ar-ink dash" }, a); txt(a, 6, ty, "TOTAL", { class: "ar-tb" }); txt(a, w - 6, ty, String(n.total), { class: "ar-tb", "text-anchor": "end" }); }
      if (n.stamp) stamp(a, n.stamp, w / 2, h * 0.6);
    },
    statement(a, n) {
      const w = n.w, h = n.h, hl = [].concat(n.hl == null ? [] : n.hl);
      page(a, w, h, 0);
      el("rect", { x: 0, y: 0, width: w, height: 16, class: "ar-solid" }, a);
      if (n.head) txt(a, 6, 11.3, fit(n.head, w - 12, CW.tt), { class: "ar-on" });
      if (!n.lines) { bars(a, 6, 24, w - 12, h - 6); return; }
      let y = 29;
      n.lines.forEach((r, i) => {
        if (y > h - 5) return;
        if (hl.includes(i)) el("rect", { x: 2, y: y - 8, width: w - 4, height: 11, rx: 1.5, class: "ar-hl" }, a);
        const amt = r[2] == null ? "" : String(r[2]), dw = r[0] ? String(r[0]).length * CW.t + 6 : 0;
        if (r[0]) txt(a, 6, y, r[0], { class: "ar-t" });
        txt(a, 6 + dw, y, fit(r[1], w - 18 - dw - amt.length * CW.t, CW.t), { class: "ar-t" });
        txt(a, w - 6, y, amt, { class: "ar-t", "text-anchor": "end" });
        y += 11;
      });
    },
    mail(a, n) {
      const w = n.w, h = n.h, ey = n.attach ? h * 0.3 : h * 0.12;
      if (n.attach) { const g = el("g", { transform: `translate(${w * 0.18},2) rotate(-5)` }, a); page(g, w * 0.48, h * 0.62, 6); txt(g, 6, 12, fit(n.attach, w * 0.48 - 14, CW.tt), { class: "ar-tt" }); bars(g, 6, 17, w * 0.48 - 14, h * 0.28); }
      el("rect", { x: 0, y: ey, width: w, height: h - ey, rx: 3, class: "ar-tone" }, a);
      el("path", { d: `M1.5,${ey + 1.5} L${w / 2},${ey + (h - ey) * 0.56} L${w - 1.5},${ey + 1.5}`, class: "ar-line" }, a);
      el("path", { d: `M1.5,${h - 1.5} L${w * 0.4},${ey + (h - ey) * 0.46} M${w - 1.5},${h - 1.5} L${w * 0.6},${ey + (h - ey) * 0.46}`, class: "ar-line thin" }, a);
      if (n.from) halo(txt(a, w / 2, h - 5, fit(n.from, w - 12, CW.t), { class: "ar-t", "text-anchor": "middle" }));
    },
    folder(a, n) {
      const w = n.w, h = n.h, ty = h * 0.14, fy = h * 0.36;
      el("path", { d: `M0,${ty + 2} V3 a3,3 0 0 1 3,-3 H${w * 0.36} l${w * 0.07},${ty} H${w - 3} a3,3 0 0 1 3,3 V${h - 3} a3,3 0 0 1 -3,3 H3 a3,3 0 0 1 -3,-3 Z`, class: "ar-tone" }, a);
      page(el("g", { transform: `translate(${w * 0.1},${ty + 3})` }, a), w * 0.6, h * 0.5, 6);
      page(el("g", { transform: `translate(${w * 0.3},${ty + 8})` }, a), w * 0.6, h * 0.5, 6);
      el("rect", { x: 0, y: fy, width: w, height: h - fy, rx: 3, class: "ar-tone front" }, a);
      if (n.text) txt(a, w / 2, fy + (h - fy) / 2 + 3.5, fit(n.text, w - 12, CW.tt), { class: "ar-tt", "text-anchor": "middle" });
    },
    db(a, n) {
      const w = n.w, h = n.h, ry = Math.min(h * 0.12, w * 0.16), rx = w / 2;
      el("path", { d: `M0,${ry} V${h - ry} A${rx},${ry} 0 0 0 ${w},${h - ry} V${ry}`, class: "ar-tone" }, a);
      el("ellipse", { cx: rx, cy: ry, rx, ry, class: "ar-cap" }, a);
      if (n.rows) rows(a, 8, ry * 2 + 11, w - 16, h - ry - 8, n.rows);
      else [0.4, 0.66].forEach(f => el("path", { d: `M0,${h * f} A${rx},${ry} 0 0 0 ${w},${h * f}`, class: "ar-line thin" }, a));
    },
    screen(a, n) {
      const w = n.w, h = n.h, bh = 14, on = n.tab || 0;
      el("rect", { x: 0, y: 0, width: w, height: h, rx: 5, class: "ar-paper" }, a);
      el("path", { d: `M0,${bh} V5 a5,5 0 0 1 5,-5 H${w - 5} a5,5 0 0 1 5,5 V${bh} Z`, class: "ar-bar" }, a);
      ["warn", "p5", "p3"].forEach((t, i) => el("circle", { cx: 8 + i * 7, cy: bh / 2, r: 2.2, class: `ar-light tone-${t}` }, a));
      if (n.url) { el("rect", { x: 32, y: 3, width: w - 38, height: bh - 6, rx: 4, class: "ar-url" }, a); txt(a, 37, bh - 4.3, fit(n.url, w - 48, 4.4), { class: "ar-url-t" }); }
      let y = bh;
      if (n.tabs) {
        let x = 6; y += 4;
        n.tabs.forEach((t, i) => { const tw = t.length * 4.6 + 8; if (x + tw > w - 4) return; el("rect", { x, y, width: tw, height: 11, rx: 2, class: i === on ? "ar-tab on" : "ar-tab" }, a); txt(a, x + 4, y + 8, t, { class: i === on ? "ar-tab-t on" : "ar-tab-t" }); x += tw + 3; });
        y += 11; el("path", { d: `M0,${y} H${w}`, class: "ar-ink" }, a);
      }
      y += 12;
      if (n.head) { txt(a, 7, y, fit(n.head, w - 14, CW.tb), { class: "ar-tb" }); y += 12; }
      (n.rows || []).forEach(r => {
        if (y > h - 4) return;
        const chip = r[1] ? String(r[1]) : "", cw2 = chip ? chip.length * 4.5 + 8 : 0;
        txt(a, 7, y, fit(r[0], w - 18 - cw2, CW.t), { class: "ar-t" });
        if (chip) { const g = el("g", { class: `tone-${r[2] || n.tone || "muted"}` }, a); el("rect", { x: w - 6 - cw2, y: y - 7.5, width: cw2, height: 10, rx: 5, class: "ar-pill" }, g); txt(g, w - 6 - cw2 / 2, y, chip, { class: "ar-pill-t", "text-anchor": "middle" }); }
        y += 13;
      });
      if (!n.rows && !n.head) bars(a, 7, y - 6, w - 14, h - 6);
    },
    phone(a, n) {
      const pw = Math.min(n.w, n.h * 0.52), ph = n.h, x0 = (n.w - pw) / 2, sx = x0 + 3.5, sw = pw - 7, sy = 9, sh = ph - 18;
      el("rect", { x: x0, y: 0, width: pw, height: ph, rx: pw * 0.16, class: "ar-device" }, a);
      el("rect", { x: sx, y: sy, width: sw, height: sh, rx: 3, class: "ar-screen" }, a);
      el("rect", { x: x0 + pw * 0.38, y: 3.5, width: pw * 0.24, height: 2.4, rx: 1.2, class: "ar-knob" }, a);
      if (n.screen === "snap") {
        const rw = sw * 0.58, rh = sh * 0.52, rx0 = sx + (sw - rw) / 2, ry0 = sy + sh * 0.12, c = 5;
        ART.receipt(el("g", { transform: `translate(${rx0.toFixed(1)},${ry0.toFixed(1)})` }, a), { w: rw, h: rh });
        [[rx0 - 3, ry0 - 3, 1, 1], [rx0 + rw + 3, ry0 - 3, -1, 1], [rx0 - 3, ry0 + rh + 3, 1, -1], [rx0 + rw + 3, ry0 + rh + 3, -1, -1]].forEach(([x, y, dx, dy]) => el("path", { d: `M${x},${y + dy * c} V${y} H${x + dx * c}`, class: "ar-line" }, a));
        el("circle", { cx: sx + sw / 2, cy: sy + sh - 9, r: 5.5, class: "ar-solid" }, a);
      } else if (n.rows) rows(a, sx + 4, sy + 12, sw - 8, sy + sh - 4, n.rows);
      else bars(a, sx + 4, sy + 6, sw - 8, sy + sh - 4);
    },
    monitor(a, n) {
      const w = n.w, h = n.h, mh = h * 0.84, sx = 4, sw = w - 8;
      el("rect", { x: 0, y: 0, width: w, height: mh, rx: 4, class: "ar-device" }, a);
      el("rect", { x: sx, y: 4, width: sw, height: mh - 8, rx: 1.5, class: "ar-screen" }, a);
      el("path", { d: `M${w * 0.44},${mh} L${w * 0.41},${h - 3} H${w * 0.59} L${w * 0.56},${mh} Z`, class: "ar-device" }, a);
      el("rect", { x: w * 0.32, y: h - 3, width: w * 0.36, height: 3, rx: 1.5, class: "ar-device" }, a);
      el("rect", { x: sx, y: 4, width: sw, height: 12, class: "ar-solid" }, a);
      if (n.head) txt(a, sx + 4, 13, fit(n.head, sw - 8, CW.tt), { class: "ar-on" });
      const cols = n.cols || [], cw = n.colw || cols.map(() => 1 / Math.max(1, cols.length)), xs = [];
      let x = sx + 4; cw.forEach(f => { xs.push(x); x += (sw - 8) * f; });
      let y = 26;
      if (cols.length) { cols.forEach((c, i) => txt(a, xs[i], y, fit(c, (sw - 8) * cw[i] - 3, 4.6), { class: "ar-th" })); el("path", { d: `M${sx + 2},${y + 3} H${sx + sw - 2}`, class: "ar-ink" }, a); y += 13; }
      const hl = [].concat(n.hl == null ? [] : n.hl);
      (n.rows || []).forEach((r, j) => {
        if (y > mh - 6) return;
        if (hl.includes(j)) el("rect", { x: sx + 1, y: y - 8, width: sw - 2, height: 11, class: "ar-hl" }, a);
        r.forEach((c, i) => { if (xs[i] != null) txt(a, xs[i], y, fit(c, (sw - 8) * cw[i] - 3, CW.t), { class: "ar-t" }); });
        y += 11;
      });
      if (!n.rows) bars(a, sx + 4, y - 4, sw - 8, mh - 6);
    },
    ai(a, n) {
      const s = Math.min(n.w, n.h), x0 = (n.w - s) / 2, y0 = (n.h - s) / 2, p = s * 0.15, b = s - 2 * p;
      for (let i = 0; i < 4; i++) {
        const t = p + b * (i + 0.5) / 4;
        el("path", { d: `M${x0 + t},${y0} v${p} M${x0 + t},${y0 + s} v${-p} M${x0},${y0 + t} h${p} M${x0 + s},${y0 + t} h${-p}`, class: "ar-line" }, a);
      }
      el("rect", { x: x0 + p, y: y0 + p, width: b, height: b, rx: 6, class: "ar-tone" }, a);
      el("rect", { x: x0 + p + 5, y: y0 + p + 5, width: b - 10, height: b - 10, rx: 3, class: "ar-paper" }, a);
      const cx = x0 + s / 2, cy = y0 + s / 2 - (n.text ? 5 : 0);
      el("path", { d: star(cx, cy, b * 0.24), class: "ar-solid" }, a);
      el("path", { d: star(cx + b * 0.22, cy - b * 0.2, b * 0.09), class: "ar-solid" }, a);
      if (n.text) txt(a, cx, y0 + p + b - 9, fit(n.text, b - 14, CW.tt), { class: "ar-tt", "text-anchor": "middle" });
    },
    script(a, n) {
      const w = n.w, h = n.h;
      page(a, w, h, Math.min(12, w * 0.14));
      el("rect", { x: 0, y: 0, width: 3, height: h, class: "ar-edge" }, a);
      let y = 14;
      if (n.head) { txt(a, 9, y, fit(n.head, w - 24, CW.t), { class: "ar-tm" }); y += 8; }
      for (const [ind, f] of [[0, 0.55], [1, 0.62], [2, 0.42], [1, 0.5], [2, 0.66], [1, 0.3], [0, 0.2]]) {
        if (y + 4 > h - 6) break;
        el("rect", { x: 9 + ind * 7, y, width: (w - 30) * f, height: 3, rx: 1.5, class: ind ? "ar-ph" : "ar-code" }, a); y += 7.5;
      }
      gear(a, w - 13, h - 13, Math.min(10, w * 0.12));
    },
    bank(a, n) {
      const w = n.w, h = n.h, ph = h * 0.26, fh = h * 0.13, bh = h * 0.12, k = 4, cw = w * 0.1;
      el("path", { d: `M${w / 2},0 L${w},${ph} H0 Z`, class: "ar-tone" }, a);
      el("rect", { x: w * 0.04, y: ph, width: w * 0.92, height: fh, class: "ar-solid" }, a);
      if (n.text) txt(a, w / 2, ph + fh / 2 + 3.3, fit(n.text, w * 0.86, CW.tt), { class: "ar-on", "text-anchor": "middle" });
      for (let i = 0; i < k; i++) el("rect", { x: w * 0.12 + i * (w * 0.76 - cw) / (k - 1), y: ph + fh, width: cw, height: h - bh - ph - fh, class: "ar-paper" }, a);
      el("rect", { x: 0, y: h - bh, width: w, height: bh, rx: 1.5, class: "ar-tone" }, a);
    },
    excavator(a, n) {
      const g = fitBox(a, n, 120, 80);
      el("rect", { x: 42, y: 62, width: 74, height: 16, rx: 8, class: "ar-dark" }, g);
      [50, 64, 78, 92, 106].forEach(x => el("circle", { cx: x, cy: 70, r: 3.8, class: "ar-hole" }, g));
      el("rect", { x: 50, y: 54, width: 58, height: 8, rx: 2, class: "ar-dark" }, g);
      el("path", { d: "M56,54 V18 a3,3 0 0 1 3,-3 H74 l4,19 H112 a4,4 0 0 1 4,4 V54 Z", class: "ar-solid" }, g);
      el("path", { d: "M60,20 H72 l3,12 H60 Z", class: "ar-glass" }, g);
      el("path", { d: "M58,44 L36,12 L13,44", class: "ar-arm" }, g);
      el("path", { d: "M15,40 L3,52 Q7,63 23,58 L21,46 Z", class: "ar-solid" }, g);
      el("circle", { cx: 36, cy: 12, r: 2.4, class: "ar-hole" }, g);
    },
    truck(a, n) {
      const g = fitBox(a, n, 120, 70);
      el("path", { d: "M4,18 H78 L74,48 H10 Z", class: "ar-solid" }, g);
      el("path", { d: "M80,24 H100 L114,40 V52 H80 Z", class: "ar-tone" }, g);
      el("path", { d: "M86,29 H99 L108,40 H86 Z", class: "ar-glass" }, g);
      el("rect", { x: 6, y: 48, width: 108, height: 6, rx: 2, class: "ar-dark" }, g);
      [22, 41, 97].forEach(x => { el("circle", { cx: x, cy: 59, r: 9, class: "ar-dark" }, g); el("circle", { cx: x, cy: 59, r: 3.4, class: "ar-hole" }, g); });
    },
    toolbox(a, n) {
      const g = fitBox(a, n, 100, 70);
      el("path", { d: "M34,22 V12 a4,4 0 0 1 4,-4 H62 a4,4 0 0 1 4,4 V22", class: "ar-line thick" }, g);
      el("rect", { x: 4, y: 22, width: 92, height: 46, rx: 4, class: "ar-solid" }, g);
      el("rect", { x: 4, y: 22, width: 92, height: 13, rx: 4, class: "ar-tone" }, g);
      el("rect", { x: 43, y: 30, width: 14, height: 9, rx: 1.5, class: "ar-chip" }, g);
    },
    /* Cloud and software pictures (added 2026-12-08 for architecture books). */
    server(a, n) {                      // a rack of 1-3 server units: a container service, a worker, a VM
      const k = Math.min(n.count || 1, 3), gap = 4, uh = (n.h - gap * (k - 1)) / k;
      for (let i = 0; i < k; i++) {
        const y = i * (uh + gap);
        el("rect", { x: 0, y, width: n.w, height: uh, rx: 4, class: "ar-solid" }, a);
        [0, 1].forEach(j => el("circle", { cx: n.w - 9 - j * 8, cy: y + uh / 2, r: 2.4, class: `ar-light tone-${j ? "p3" : "p5"}` }, a));
        for (let v = 0; v < 3; v++) el("rect", { x: 8 + v * 6, y: y + uh * 0.28, width: 2.4, height: uh * 0.44, rx: 1, class: "ar-ph" }, a);
        const t = i === 0 ? n.text : (n.lines || [])[i - 1];
        if (t) txt(a, 30, y + uh / 2 + 3.3, fit(t, n.w - 56, CW.tt), { class: "ar-on" });
      }
    },
    bucket(a, n) {                      // a storage bucket: a pail with files in it
      const w = n.w, h = n.h, ry = Math.min(6, h * 0.08), top = h * 0.26;
      page(el("g", { transform: `translate(${w * 0.2},${top - h * 0.24}) rotate(-6)` }, a), w * 0.34, h * 0.36, 5);
      page(el("g", { transform: `translate(${w * 0.44},${top - h * 0.2}) rotate(5)` }, a), w * 0.34, h * 0.36, 5);
      el("path", { d: `M${w * 0.06},${top - 2} Q${w / 2},${-h * 0.18} ${w * 0.94},${top - 2}`, class: "ar-line" }, a);
      el("path", { d: `M0,${top} L${w * 0.1},${h - ry} A${w * 0.4},${ry} 0 0 0 ${w * 0.9},${h - ry} L${w},${top} Z`, class: "ar-tone" }, a);
      el("ellipse", { cx: w / 2, cy: top, rx: w / 2, ry, class: "ar-cap" }, a);
      if (n.text) txt(a, w / 2, top + (h - top) / 2 + 4, fit(n.text, w * 0.78, CW.tt), { class: "ar-tt", "text-anchor": "middle" });
    },
    shield(a, n) {                      // a security layer
      const s = Math.min(n.w, n.h * 0.86), x0 = (n.w - s) / 2, h = s * 1.16;
      const sh = (x, y, w, hh) => `M${x + w / 2},${y} L${x + w},${y + hh * 0.16} V${y + hh * 0.5} C${x + w},${y + hh * 0.78} ${x + w * 0.72},${y + hh * 0.92} ${x + w / 2},${y + hh} C${x + w * 0.28},${y + hh * 0.92} ${x},${y + hh * 0.78} ${x},${y + hh * 0.5} V${y + hh * 0.16} Z`;
      el("path", { d: sh(x0, 0, s, h), class: "ar-tone" }, a);
      el("path", { d: sh(x0 + s * 0.12, s * 0.1, s * 0.76, h * 0.78), class: "ar-paper" }, a);
      if (n.text) txt(a, n.w / 2, h * 0.5, fit(n.text, s * 0.64, CW.tt), { class: "ar-tt", "text-anchor": "middle" });
      else el("path", { d: `M${x0 + s * 0.32},${h * 0.46} L${x0 + s * 0.46},${h * 0.6} L${x0 + s * 0.7},${h * 0.32}`, class: "ar-line thick" }, a);
    },
    lock(a, n) {                        // a padlock: something locked or encrypted
      const s = Math.min(n.w, n.h * 0.8), x0 = (n.w - s) / 2, by = n.h * 0.42;
      el("path", { d: `M${x0 + s * 0.24},${by} V${by - s * 0.22} A${s * 0.26},${s * 0.26} 0 0 1 ${x0 + s * 0.76},${by - s * 0.22} V${by}`, class: "ar-line thick" }, a);
      el("rect", { x: x0, y: by, width: s, height: n.h - by, rx: 5, class: "ar-solid" }, a);
      el("circle", { cx: n.w / 2, cy: by + (n.h - by) * 0.42, r: s * 0.08, class: "ar-hole" }, a);
      el("rect", { x: n.w / 2 - s * 0.03, y: by + (n.h - by) * 0.42, width: s * 0.06, height: (n.h - by) * 0.3, class: "ar-hole" }, a);
    },
    globe(a, n) {                       // the internet, or a global front door (load balancer)
      const r = Math.min(n.w, n.h) / 2 - 1, cx = n.w / 2, cy = n.h / 2;
      el("circle", { cx, cy, r, class: "ar-tone" }, a);
      el("circle", { cx, cy, r: r - 3, class: "ar-paper" }, a);
      [0.45, 0.85].forEach(f => el("ellipse", { cx, cy, rx: (r - 3) * f, ry: r - 3, class: "ar-line thin" }, a));
      [-0.45, 0, 0.45].forEach(f => { const yy = cy + (r - 3) * f, hw = Math.sqrt(Math.max(0, (r - 3) ** 2 - ((r - 3) * f) ** 2)); el("path", { d: `M${cx - hw},${yy} H${cx + hw}`, class: "ar-line thin" }, a); });
      el("path", { d: `M${cx},${cy - r + 3} V${cy + r - 3}`, class: "ar-line thin" }, a);
      if (n.text) halo(txt(a, cx, cy + 3.5, fit(n.text, r * 1.7, CW.tt), { class: "ar-tt", "text-anchor": "middle" }));
    },
    queue(a, n) {                       // a queue of work tickets, newest at the back
      const list = n.rows || [["task"], ["task"], ["task"]], k = Math.min(list.length, 4), off = 6;
      const tw = n.w - off * (k - 1), th = n.h - off * (k - 1);
      for (let i = k - 1; i >= 0; i--) {
        const g = el("g", { transform: `translate(${i * off},${(k - 1 - i) * off})` }, a);
        page(g, tw, th, 0);
        el("rect", { x: 0, y: 0, width: 4, height: th, class: "ar-edge" }, g);
        if (i === 0) rows(g, 9, 13, tw - 16, th - 4, list);
      }
    },
    building(a, n) {                    // an office or a data centre
      const w = n.w, h = n.h, sh = n.sign ? h * 0.16 : 0, cols = Math.max(2, Math.round(w / 18)), rws = Math.max(2, Math.round((h - sh) / 20));
      el("rect", { x: w * 0.04, y: sh, width: w * 0.92, height: h - sh, class: "ar-tone" }, a);
      if (n.sign) { el("rect", { x: 0, y: 0, width: w, height: sh, rx: 2, class: "ar-solid" }, a); txt(a, w / 2, sh / 2 + 3.3, fit(n.sign, w - 10, CW.tt), { class: "ar-on", "text-anchor": "middle" }); }
      const gw = w * 0.92 / cols, gh = (h - sh - h * 0.12) / rws;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rws; j++) el("rect", { x: w * 0.04 + i * gw + gw * 0.2, y: sh + 5 + j * gh + gh * 0.18, width: gw * 0.6, height: gh * 0.56, class: "ar-glass" }, a);
      el("rect", { x: w / 2 - w * 0.07, y: h - h * 0.12, width: w * 0.14, height: h * 0.12, class: "ar-solid" }, a);
    },
    gear(a, n) { gear(a, n.w / 2, n.h / 2, Math.min(n.w, n.h) / 2 - 1); },
    clock(a, n) {
      const r = Math.min(n.w, n.h) / 2 - 1, cx = n.w / 2, cy = n.h / 2;
      el("circle", { cx, cy, r, class: "ar-tone" }, a); el("circle", { cx, cy, r: r - 4, class: "ar-paper" }, a);
      for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; el("path", { d: `M${cx + (r - 6) * Math.sin(t)},${cy - (r - 6) * Math.cos(t)} L${cx + (r - 9) * Math.sin(t)},${cy - (r - 9) * Math.cos(t)}`, class: "ar-ink" }, a); }
      const [hh, mm] = String(n.time || "10:10").split(":").map(Number), ha = ((hh % 12) + mm / 60) * Math.PI / 6, ma = mm * Math.PI / 30;
      el("path", { d: `M${cx},${cy} L${cx + r * 0.45 * Math.sin(ha)},${cy - r * 0.45 * Math.cos(ha)} M${cx},${cy} L${cx + r * 0.7 * Math.sin(ma)},${cy - r * 0.7 * Math.cos(ma)}`, class: "ar-line thick" }, a);
    },
  };
  function artLabels(n) {
    const L = [];
    if (n.title) L.push([n.title, "ar-title", 6.9]);
    [].concat(n.sub || []).forEach(s => L.push([s, "ar-sub", 5.9]));
    if (n.stat) L.push([n.stat, "ar-stat", 6.7]);
    return L;
  }
  function artBox(n) {                 // the picture plus its words, for overlap checks
    const L = artLabels(n), pos = n.label || "below", m = n.meter ? 11 : 0;
    const lw = Math.max(0, ...L.map(([s, , c]) => s.length * c)), lh = L.length * 14;
    if (pos === "none" || !L.length) return { x: n.x, y: n.y, w: n.w, h: n.h + m };
    if (pos === "right" || pos === "left") { const y = Math.min(n.y, n.y + n.h / 2 - lh / 2); return { x: pos === "right" ? n.x : n.x - 10 - lw, y, w: n.w + 10 + lw, h: Math.max(n.y + n.h + m, n.y + n.h / 2 + lh / 2) - y }; }
    const w = Math.max(n.w, lw);
    if (pos === "above") return { x: n.x + n.w / 2 - w / 2, y: n.y - 8 - lh, w, h: n.h + m + 8 + lh };
    return { x: n.x + n.w / 2 - w / 2, y: n.y, w, h: n.h + m + 8 + lh };
  }
  function artRects(n) {               // the picture and its words as two boxes, so a pill beside a short title is not flagged
    const L = artLabels(n), pos = n.label || "below", m = n.meter ? 11 : 0, pic = { x: n.x, y: n.y, w: n.w, h: n.h + m };
    if (pos === "none" || !L.length) return [pic];
    const lw = Math.max(...L.map(([s, , c]) => s.length * c)), lh = L.length * 14;
    if (pos === "right") return [pic, { x: n.x + n.w + 10, y: n.y + n.h / 2 - lh / 2, w: lw, h: lh }];
    if (pos === "left") return [pic, { x: n.x - 10 - lw, y: n.y + n.h / 2 - lh / 2, w: lw, h: lh }];
    if (pos === "above") return [pic, { x: n.x + n.w / 2 - lw / 2, y: n.y - 8 - lh, w: lw, h: lh }];
    return [pic, { x: n.x + n.w / 2 - lw / 2, y: n.y + n.h + m + 5, w: lw, h: lh }];
  }
  const nodeRects = n => (n.kind && ART[n.kind]) ? artRects(n) : [{ x: n.x, y: n.y, w: n.w, h: n.h }];
  function drawArt(g, n) {
    const b = artBox(n), pos = n.label || "below", m = n.meter ? 11 : 0;
    el("rect", { x: b.x - 6, y: b.y - 6, width: b.w + 12, height: b.h + 10, rx: 8, class: "ar-hit" }, g);
    if (!["doc", "receipt", "statement", "screen", "mail", "script", "folder"].includes(n.kind) || n.shadow) el("ellipse", { cx: n.x + n.w / 2, cy: n.y + n.h + 0.5, rx: n.w * 0.42, ry: 2.6, class: "ar-shadow" }, g);
    else el("rect", { x: n.x + 2.5, y: n.y + 3, width: n.w, height: n.h, rx: 3, class: "ar-shadow" }, g);
    const a = el("g", { transform: `translate(${n.x},${n.y})` }, g);
    ART[n.kind](a, n);
    if (n.night) moon(a, n.w + 2, 6, 6.5);
    if (n.badge != null) badge(a, n.w - 2, 0, String(n.badge));
    if (n.meter) {
      const segs = n.meter.segs || [], tot = n.meter.max || segs.reduce((s, q) => s + q[0], 0) || 1, y = n.y + n.h + 5;
      el("rect", { x: n.x, y, width: n.w, height: 6, rx: 3, class: "ar-ph" }, g);
      let x = n.x;
      segs.forEach(([v, t]) => { const w = n.w * v / tot; el("rect", { x: x.toFixed(1), y, width: Math.max(0, w - 1).toFixed(1), height: 6, class: `ar-meter tone-${t}` }, g); x += w; });
    }
    const L = artLabels(n);
    if (pos !== "none") L.forEach(([s, cls], i) => {
      let x, y, anchor = "middle";
      if (pos === "right" || pos === "left") { x = pos === "right" ? n.x + n.w + 10 : n.x - 10; y = n.y + n.h / 2 - (L.length - 1) * 7 + 4.5 + i * 14; anchor = pos === "right" ? "start" : "end"; }
      else if (pos === "above") { x = n.x + n.w / 2; y = n.y - 8 - (L.length - 1 - i) * 14; }
      else { x = n.x + n.w / 2; y = n.y + n.h + m + 16 + i * 14; }
      txt(g, x, y, s, { class: cls, "text-anchor": anchor });
    });
  }
  function packet(svg, kind, tone) {  // what travels along a flowing edge
    const g = el("g", { class: `fl-pk tone-${tone}` }, svg);
    if (kind === "doc") { el("path", { d: "M-5,-6.5 H2.5 L5,-4 V6.5 H-5 Z", class: "fl-pk-doc" }, g); el("path", { d: "M-3,-2.5 H3 M-3,0.5 H3 M-3,3.5 H1", class: "fl-pk-l" }, g); }
    else if (kind === "coin") { el("circle", { r: 6, class: "fl-pk-coin" }, g); txt(g, 0, 3.2, "$", { class: "fl-pk-ct", "text-anchor": "middle" }); }
    else if (kind === "card") { el("rect", { x: -7, y: -4.5, width: 14, height: 9, rx: 1.5, class: "fl-pk-card" }, g); el("path", { d: "M-7,-1.5 H7", class: "fl-pk-l" }, g); }
    else el("circle", { r: 3.2, class: "fl-dot" }, g);
    return g;
  }
  function flow(box, spec) {
    box.innerHTML = "";
    const W = spec.w || 960, H = spec.h || 300;
    const wrap = document.createElement("div"); wrap.className = "viz"; box.appendChild(wrap);
    const info = document.createElement("p"); info.className = "vcap"; box.appendChild(info);
    const N = Object.fromEntries(spec.nodes.map(n => [n.id, n]));
    let sel = spec.select || null;
    const side = (n, s) => s === "left" ? [n.x, n.y + n.h / 2] : s === "right" ? [n.x + n.w, n.y + n.h / 2] : s === "top" ? [n.x + n.w / 2, n.y] : [n.x + n.w / 2, n.y + n.h];
    const out = (p, s, d) => s === "left" ? [p[0] - d, p[1]] : s === "right" ? [p[0] + d, p[1]] : s === "top" ? [p[0], p[1] - d] : [p[0], p[1] + d];
    function route(e) {
      const A = N[e.from], B = N[e.to];
      const fs = e.fromSide || (B.x >= A.x + A.w ? "right" : B.x + B.w <= A.x ? "left" : B.y > A.y ? "bottom" : "top");
      const ts = e.toSide || (fs === "right" ? "left" : fs === "left" ? "right" : fs === "bottom" ? "top" : "bottom");
      const shift = (p, s, o) => o ? (s === "left" || s === "right" ? [p[0], p[1] + o] : [p[0] + o, p[1]]) : p;
      const a = shift(side(A, fs), fs, e.fromOffset), b = shift(side(B, ts), ts, e.toOffset);
      const facing = (fs === "bottom" && ts === "top") || (fs === "top" && ts === "bottom") || (fs === "right" && ts === "left") || (fs === "left" && ts === "right");
      const gap = facing ? (fs === "bottom" || fs === "top" ? Math.abs(b[1] - a[1]) : Math.abs(b[0] - a[0])) : 28;
      const stub = Math.min(14, gap / 2);
      if (facing && !e.via && (fs === "bottom" || fs === "top" ? a[0] === b[0] : a[1] === b[1])) return [a, b];   // aligned: straight
      if (facing && !e.via) {          // nearly aligned: a 1-12 unit step reads as a mistake, so meet in the middle when both ends allow it
        const k = fs === "bottom" || fs === "top" ? 0 : 1, mid = (a[k] + b[k]) / 2, lo = n => k ? n.y + 4 : n.x + 4, hi = n => k ? n.y + n.h - 4 : n.x + n.w - 4;
        if (Math.abs(a[k] - b[k]) <= 12 && mid >= lo(A) && mid <= hi(A) && mid >= lo(B) && mid <= hi(B)) { a[k] = mid; b[k] = mid; return [a, b]; }
      }
      const a2 = out(a, fs, stub), b2 = out(b, ts, stub);
      let pts;
      if (e.via) {                     // explicit waypoints; corners are inserted to keep every segment orthogonal
        const raw = [a2, ...e.via, b2], ortho = [raw[0]];
        for (let i = 1; i < raw.length; i++) {
          const p = ortho[ortho.length - 1], q = raw[i];
          if (p[0] !== q[0] && p[1] !== q[1]) ortho.push([q[0], p[1]]);
          ortho.push(q);
        }
        pts = [a, ...ortho, b];
      } else if ((fs === "left" || fs === "right") && (ts === "left" || ts === "right")) { const mx = (a2[0] + b2[0]) / 2; pts = [a, a2, [mx, a2[1]], [mx, b2[1]], b2, b]; }
      else if ((fs === "top" || fs === "bottom") && (ts === "top" || ts === "bottom")) { const my = (a2[1] + b2[1]) / 2; pts = [a, a2, [a2[0], my], [b2[0], my], b2, b]; }
      else pts = [a, a2, (fs === "left" || fs === "right") ? [b2[0], a2[1]] : [a2[0], b2[1]], b2, b];
      return pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
    }
    function onLine(at, pts) {        // labelAt means "about here": the pill always sits on its own line, so it can't drift off when the layout moves
      let best = null, bd = Infinity;
      for (let i = 1; i < pts.length; i++) {
        const [px, py] = pts[i - 1], [qx, qy] = pts[i];
        const x = Math.max(Math.min(px, qx), Math.min(Math.max(px, qx), at[0])), y = Math.max(Math.min(py, qy), Math.min(Math.max(py, qy), at[1])), d = Math.hypot(x - at[0], y - at[1]);
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (bd > 40) warn(`flow: labelAt [${at}] is ${Math.round(bd)} units from its line; the label was moved onto the line`);
      return best;
    }
    function rounded(pts, r) {        // orthogonal polyline with rounded corners
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
        const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), rr = Math.min(r, l1 / 2, l2 / 2);
        if (rr < 0.5) { d += ` L${x},${y}`; continue; }
        const ax = x - (x - px) / l1 * rr, ay = y - (y - py) / l1 * rr, bx = x + (nx - x) / l2 * rr, by = y + (ny - y) / l2 * rr;
        d += ` L${ax.toFixed(1)},${ay.toFixed(1)} Q${x},${y} ${bx.toFixed(1)},${by.toFixed(1)}`;
      }
      return d + ` L${pts[pts.length - 1][0]},${pts[pts.length - 1][1]}`;
    }
    function render() {
      const svg = newSvg(wrap, W, H, spec.label || "Block diagram");
      svg.classList.add("flow");
      const mk = nid("fa"); arrowDefs(svg, mk, "ah");
      const mka = nid("fa"); const defs = arrowDefs(svg, mka, "ah-a");
      const marks = {};
      const marker = (cls, tone, wgt) => {   // one arrowhead per tone and weight, sized in page units so thick edges keep a sane head
        const key = cls + tone + wgt;
        if (!marks[key]) {
          const id = nid("fa"), s = 9 + wgt * 2.2;
          const m = el("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerUnits: "userSpaceOnUse", markerWidth: s, markerHeight: s, orient: "auto-start-reverse" }, defs);
          el("path", { d: "M0,0 L10,5 L0,10 z", class: `${cls} tone-${tone}` }, m);
          marks[key] = id;
        }
        return marks[key];
      };
      (spec.lanes || []).forEach(l => {     // swimlanes: one band per actor or path
        const g = el("g", { class: `tone-${l.tone || "muted"}` }, svg), x = l.x || 0;
        el("rect", { x, y: l.y, width: l.w || W - x, height: l.h, rx: 6, class: "fl-lane" }, g);
        if (l.label) txt(g, x + 10, l.y + 15, String(l.label).toUpperCase(), { class: "fl-lane-t" });
        if (l.sub) txt(g, x + 10, l.y + 28, l.sub, { class: "fl-lane-s" });
      });
      if (spec.axis) {                       // a time (or any) ruler: {y, x0, x1, from, to, step, every, label, marks:[{v, label, top, tone, anchor}]}
        const A = spec.axis, X = v => A.x0 + (v - A.from) / (A.to - A.from) * (A.x1 - A.x0), g = el("g", { class: "fl-axis" }, svg), st = A.step || 1;
        el("path", { d: `M${A.x0},${A.y} H${A.x1}`, class: "fl-axis-l" }, g);
        for (let k = 0, v = A.from; v <= A.to + 1e-9; k++, v = A.from + k * st) {
          el("path", { d: `M${X(v)},${A.y} v4`, class: "fl-axis-l" }, g);
          if (k % (A.every || 1) === 0) txt(g, X(v), A.y + 15, String(+v.toFixed(3)), { class: "fl-axis-t", "text-anchor": "middle" });
        }
        if (A.label) txt(g, A.x1, A.y + 29, A.label, { class: "fl-axis-t", "text-anchor": "end" });
        (A.marks || []).forEach(m => {
          const mg = el("g", { class: `tone-${m.tone || "accent"}` }, g), top = m.top == null ? A.y - 40 : m.top;
          el("path", { d: `M${X(m.v)},${top} V${A.y}`, class: "fl-mark" }, mg);
          el("path", { d: `M${X(m.v) - 4},${A.y - 6} h8 l-4,6 z`, class: "fl-mark-h" }, mg);
          if (m.label) txt(mg, X(m.v) + (m.dx || 0), top - 5, m.label, { class: "fl-mark-t", "text-anchor": m.anchor || "middle" });
        });
      }
      (spec.groups || []).forEach(gr => { el("rect", { x: gr.x, y: gr.y, width: gr.w, height: gr.h, rx: 10, class: "fl-group" }, svg); txt(svg, gr.x + 12, gr.y + 18, gr.label, { class: "fl-group-t" }); });
      const live = sel ? new Set(spec.edges.filter(e => e.from === sel || e.to === sel).flatMap(e => [e.from, e.to])) : null;
      const boxes = spec.nodes.flatMap(nodeRects), routes = [], groupOf = {};
      spec.edges.forEach((e, i) => {
        const pts = route(e), d = rounded(pts, 8), on = sel && (e.from === sel || e.to === sel);
        routes.push([e, pts]);
        const id = nid("fp"), tone = e.tone || "muted", wgt = e.weight || 0;
        const p = el("path", { id, d, class: `fl-edge${on ? " on" : ""}${e.dashed ? " dashed" : ""}${tone !== "muted" ? " toned" : ""}${sel && !on ? " dim" : ""} tone-${tone}`,
          "marker-end": `url(#${on ? (wgt ? marker("ah-a", "accent", wgt) : mka) : (tone !== "muted" || wgt ? marker("ah-t", tone, wgt) : mk)})` }, svg);
        if (wgt) p.style.strokeWidth = (1.6 + wgt).toFixed(1) + "px";
        if (e.flow && !reduced()) {
          const dur = e.dur || 2.4, cnt = e.packets || 1;
          for (let j = 0; j < cnt; j++) {
            const pk = packet(svg, e.packet || "dot", e.tone || "accent");
            const am = el("animateMotion", { dur: dur + "s", repeatCount: "indefinite", begin: (-(i * 0.35 + j * dur / cnt)) + "s" }, pk);   // negative start: already moving on load, never parked at (0,0)
            el("mpath", { href: "#" + id }, am);
          }
        }
        if (e.label) {
          let k = 0;                   // the label goes on the longest segment, where it can't sit on a card
          for (let j = 1; j < pts.length - 1; j++) if (Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]) > Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1])) k = j;
          const m = e.labelAt ? onLine(e.labelAt, pts) : [(pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2];
          const w = e.label.length * 6.1 + 12, tw = w - 12;
          // Cards are drawn over labels. The pill may tuck under a card edge, but text under a card is a layout bug: say so.
          if (boxes.some(n => m[0] + tw / 2 > n.x && m[0] - tw / 2 < n.x + n.w && m[1] + 6 > n.y && m[1] - 6 < n.y + n.h))
            warn(`flow: label "${e.label}" (${e.from} to ${e.to}) is hidden under a card; widen the gap or set labelAt`);
          const pg = el("g", { class: `tone-${tone}${sel && !on ? " dim" : ""}` }, svg);
          el("rect", { x: m[0] - w / 2, y: m[1] - 9, width: w, height: 17, rx: 8.5, class: `fl-pill${on ? " on" : ""}${tone !== "muted" ? " toned" : ""}` }, pg);
          txt(pg, m[0], m[1] + 3.5, e.label, { "text-anchor": "middle", class: "fl-pill-t" });
        }
      });
      spec.nodes.forEach(n => {
        const art = n.kind && ART[n.kind];
        if (n.kind && !art) warn(`flow: node ${n.id} has unknown kind "${n.kind}"`);
        const g = el("g", { class: `${art ? "ar" : "fl-node"} tone-${n.tone || "muted"}${sel === n.id ? " sel" : ""}${live && !live.has(n.id) ? " dim" : ""}`, tabindex: 0, role: "button", "aria-label": n.title || n.id }, svg);
        groupOf[n.id] = g;
        const pick = () => { sel = sel === n.id ? null : n.id; render(); };
        g.addEventListener("click", pick);
        g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } });
        if (art) { drawArt(g, n); return; }
        el("rect", { x: n.x + 2, y: n.y + 3, width: n.w, height: n.h, rx: 8, class: "fl-shadow" }, g);
        el("rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: 8, class: "fl-card" }, g);
        el("rect", { x: n.x, y: n.y + 8, width: 4, height: n.h - 16, rx: 2, class: "fl-bar" }, g);
        let tx = n.x + 14;
        if (n.glyph && GLYPH[n.glyph]) { el("path", { d: GLYPH[n.glyph], transform: `translate(${n.x + 12},${n.y + n.h / 2 - 8})`, class: "fl-glyph" }, g); tx += 22; }
        txt(g, tx, n.y + (n.sub ? n.h / 2 - 2 : n.h / 2 + 4.5), n.title, { class: "fl-title" });
        if (n.sub) txt(g, tx, n.y + n.h / 2 + 14, n.sub, { class: "fl-sub" });
        if (n.tag) { const w = n.tag.length * 5.8 + 12; el("rect", { x: n.x + n.w - w - 6, y: n.y - 8, width: w, height: 16, rx: 8, class: "fl-tag" }, g); txt(g, n.x + n.w - w / 2 - 6, n.y + 3.5, n.tag, { "text-anchor": "middle", class: "fl-tag-t" }); }
      });
      (spec.notes || []).forEach(nt => {    // callouts: the insight written on the figure, with a leader to what it is about
        const g = el("g", { class: `fl-note tone-${nt.tone || "accent"}${sel ? " dim" : ""}` }, svg), w = nt.w || 150, cpl = Math.max(8, Math.floor((w - 14) / 5.6));
        const lines = [];
        let cur = "";
        String(nt.text || "").split(/\s+/).filter(Boolean).forEach(wd => { const t = cur ? cur + " " + wd : wd; if (t.length > cpl && cur) { lines.push(cur); cur = wd; } else cur = t; });
        if (cur) lines.push(cur);
        const hh = (nt.title ? 14 : 0) + lines.length * 13 + 7;
        if (nt.at) {
          const px = Math.max(nt.x, Math.min(nt.x + w, nt.at[0])), py = Math.max(nt.y, Math.min(nt.y + hh, nt.at[1]));
          el("path", { d: `M${px},${py} L${nt.at[0]},${nt.at[1]}`, class: "fl-lead" }, g);
          el("circle", { cx: nt.at[0], cy: nt.at[1], r: 2.6, class: "fl-lead-dot" }, g);
        }
        el("rect", { x: nt.x, y: nt.y, width: w, height: hh, rx: 4, class: "fl-note-bg" }, g);
        el("rect", { x: nt.x, y: nt.y, width: 3, height: hh, rx: 1.5, class: "fl-note-bar" }, g);
        let y = nt.y + 13;
        if (nt.title) { txt(g, nt.x + 9, y, nt.title, { class: "fl-note-h" }); y += 14; }
        lines.forEach(l => { txt(g, nt.x + 9, y, l, { class: "fl-note-t" }); y += 13; });
      });
      const s = sel && N[sel];
      info.textContent = s ? (s.info || s.title) : (spec.hint || "Click a block to see its connections.");
      if (!linted) { linted = true; lint(svg, routes, groupOf); }
    }
    /* Layout check, once per figure: the console says where a line runs over words or a picture, where words overlap
       or sit under a picture, and where words are cut off at the edge. Measured from the drawn text, so it is exact. */
    let linted = false;
    function lint(svg, routes, groupOf) {
      const sm = svg.getScreenCTM && svg.getScreenCTM();
      if (!sm || !svg.getBoundingClientRect().width) return;
      const inv = sm.inverse(), who = `"${String(spec.label || "flow").split(/[.:]/)[0].slice(0, 48)}"`, say = m => warn(`flow: ${who}: ${m}`);
      const owner = new Map(Object.entries(groupOf).map(([id, g]) => [g, id]));
      const T = [...svg.querySelectorAll("text")].filter(t => t.textContent.trim() && !t.classList.contains("fl-pill-t")).map(t => {
        const b = t.getBBox(), m = inv.multiply(t.getScreenCTM());
        const p = new DOMPoint(b.x, b.y).matrixTransform(m), q = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(m);
        return { s: t.textContent.trim().slice(0, 28), x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(q.x - p.x), h: Math.abs(q.y - p.y), own: owner.get(t.closest("g.ar, g.fl-node")) };
      }).filter(t => t.w > 0);
      const over = (a, b, pad) => a.x + a.w > b.x + pad && a.x < b.x + b.w - pad && a.y + a.h > b.y + pad && a.y < b.y + b.h - pad;
      const seg = (p, q) => ({ x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(q[0] - p[0]), h: Math.abs(q[1] - p[1]) });
      const pics = spec.nodes.map(n => [n.id, nodeRects(n)[0]]);
      routes.forEach(([e, pts]) => {
        const name = `line ${e.from} to ${e.to}`, seen = new Set();
        for (let i = 1; i < pts.length; i++) {
          const r = seg(pts[i - 1], pts[i]);
          T.forEach(t => { if (!seen.has(t.s) && over(r, t, 1)) { seen.add(t.s); say(`${name} runs over the words "${t.s}"`); } });
          pics.forEach(([id, p]) => { if (id !== e.from && id !== e.to && !seen.has(id) && over(r, p, 3)) { seen.add(id); say(`${name} runs through the picture of ${id}`); } });
        }
      });
      routes.forEach(([e, pts]) => {   // a tiny step between two parallel runs reads as a slip of the pen: align the ports instead
        for (let i = 1; i + 2 < pts.length; i++) {
          const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]], l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
          const d1 = [Math.sign(p1[0] - p0[0]), Math.sign(p1[1] - p0[1])], d3 = [Math.sign(p3[0] - p2[0]), Math.sign(p3[1] - p2[1])];
          if (l > 0 && l < 16 && d1[0] === d3[0] && d1[1] === d3[1]) say(`line ${e.from} to ${e.to} has a ${Math.round(l)}-unit step; line the two ends up so it runs straight`);
        }
        if (e.label) {                  // a label on a bend looks dropped there; it belongs on a straight run
          const m = e.labelAt ? onLine(e.labelAt, pts) : null, w = e.label.length * 6.1 + 12;
          if (m && pts.slice(1, -1).some(p => Math.abs(p[0] - m[0]) < w / 2 && Math.abs(p[1] - m[1]) < 9)) say(`label "${e.label}" sits on a bend of its line; move labelAt along a straight part`);
        }
      });
      [...svg.querySelectorAll("g.fl-note")].forEach(g => {   // a callout box must not cover words or pictures
        const r = g.querySelector("rect.fl-note-bg"), b = { x: +r.getAttribute("x"), y: +r.getAttribute("y"), w: +r.getAttribute("width"), h: +r.getAttribute("height") };
        const own = new Set([...g.querySelectorAll("text")].map(t => t.textContent.trim().slice(0, 28))), head = [...own][0] || "note";
        T.forEach(t => { if (!own.has(t.s) && over(b, t, 1)) say(`the note "${head}" covers the words "${t.s}"`); });
        pics.forEach(([id, p]) => { if (over(b, p, 2)) say(`the note "${head}" covers the picture of ${id}`); });
      });
      const pills = [...svg.querySelectorAll("rect.fl-pill")].map((r, k) => ({ x: +r.getAttribute("x"), y: +r.getAttribute("y"), w: +r.getAttribute("width"), h: +r.getAttribute("height"), lab: r.nextSibling ? r.nextSibling.textContent : "" }));
      routes.forEach(([e, pts]) => pills.forEach(p => { if (p.lab !== e.label && pts.slice(1).some((q, i) => over(seg(pts[i], q), p, 2))) say(`line ${e.from} to ${e.to} crosses the label "${p.lab}"`); }));
      [...svg.querySelectorAll("rect.fl-pill")].forEach(r => {
        const p = { x: +r.getAttribute("x"), y: +r.getAttribute("y"), w: +r.getAttribute("width"), h: +r.getAttribute("height") }, lab = r.nextSibling ? r.nextSibling.textContent : "";
        T.forEach(t => { if (over(p, t, 1)) say(`label "${lab}" covers the words "${t.s}"`); });
      });
      T.forEach((a, i) => {
        if (a.x < -1 || a.y < -1 || a.x + a.w > W + 1 || a.y + a.h > H + 1) say(`the words "${a.s}" are cut off at the figure's edge`);
        T.slice(i + 1).forEach(b => { if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.3 * Math.min(a.h, b.h)) say(`the words "${a.s}" and "${b.s}" overlap`); });
        pics.forEach(([id, p]) => { if (id !== a.own && over(a, p, 2)) say(`the words "${a.s}" sit under the picture of ${id}`); });
      });
    }
    render();
    caption(box, spec.caption);
  }

  /* ---------------- Text helpers ----------------
     Predict first:   <div class="predict" data-answer="b"><span class="label">Predict first</span><p>question</p>
                       <div class="opts"><button data-k="a">...</button>...</div><div class="reveal" hidden>why</div></div>
     Draggable number: <span class="dragnum" data-name="d" data-min="0.2" data-max="4" data-step="0.1" data-fix="2">2.00</span>
                       and results <span class="calc" data-expr="2*d/343.4*1000" data-fix="1"></span>                      */
  function predicts() {
    $$(".predict").forEach(p => {
      const ans = p.dataset.answer, rev = p.querySelector(".reveal");
      $$(".opts button", p).forEach(b => {
        b.type = "button"; b.classList.add("btn");
        b.addEventListener("click", () => {
          $$(".opts button", p).forEach(o => { o.disabled = true; o.classList.toggle("right", o.dataset.k === ans); });
          b.classList.add(b.dataset.k === ans ? "right" : "wrong");
          if (rev) rev.hidden = false;
        });
      });
    });
  }
  function dragnums() {
    const vals = {};
    const nums = $$(".dragnum"), calcs = $$(".calc");
    function update() {
      calcs.forEach(c => {
        try {
          const names = Object.keys(vals), f = new Function(...names, "return (" + c.dataset.expr + ");");
          const v = f(...names.map(n => vals[n]));
          c.textContent = Number.isFinite(v) ? fmt(v, +(c.dataset.fix || 0)) : "\u2014";
        } catch (e) { c.textContent = "?"; }
      });
    }
    nums.forEach(n => {
      const min = +n.dataset.min, max = +n.dataset.max, step = +(n.dataset.step || 1), fix = +(n.dataset.fix || 0);
      vals[n.dataset.name] = parseFloat(n.textContent);
      n.tabIndex = 0; n.setAttribute("role", "slider"); n.setAttribute("aria-valuemin", min); n.setAttribute("aria-valuemax", max);
      const set = v => { v = Math.min(max, Math.max(min, Math.round(v / step) * step)); vals[n.dataset.name] = v; n.textContent = fmt(v, fix); n.setAttribute("aria-valuenow", v); update(); };
      n.addEventListener("pointerdown", e => {
        e.preventDefault(); n.setPointerCapture(e.pointerId);
        const x0 = e.clientX, v0 = vals[n.dataset.name], per = (max - min) / 240;
        const mv = ev => set(v0 + (ev.clientX - x0) * per);
        n.addEventListener("pointermove", mv);
        n.addEventListener("pointerup", () => n.removeEventListener("pointermove", mv), { once: true });
      });
      n.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); set(vals[n.dataset.name] + step); } if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); set(vals[n.dataset.name] - step); } });
    });
    update();
  }
  const KIND = { iso, sch, wave, flow };
  function renderAll() {
    $$(".vfig").forEach(box => {
      const src = box.querySelector('script[type="application/json"]');
      if (!src || !KIND[box.dataset.kind]) return;
      try { KIND[box.dataset.kind](box, JSON.parse(src.textContent)); }
      catch (e) { box.textContent = "Figure error: " + e.message; console.error(e); }
    });
    predicts(); dragnums();
  }
  return { iso, sch, wave, flow, renderAll, reduced, SI };
})();
window.V = V;   // handy from the console when building a book
V.renderAll();
