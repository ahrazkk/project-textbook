
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const store = {
  get(k, d) { try { const v = localStorage.getItem("__SLUG__-textbook." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("__SLUG__-textbook." + k, JSON.stringify(v)); } catch (e) { /* storage blocked: the page still works */ } },
};
const NS = "http://www.w3.org/2000/svg";
const N_CHAPTERS = __N_CHAPTERS__;
const fmt = (x, d = 0) => Number(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function txt(parent, x, y, s, attrs) { const t = el("text", Object.assign({ x, y }, attrs || {}), parent); t.textContent = s; return t; }
function newSvg(box, w, h, label) { box.innerHTML = ""; return el("svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label }, box); }
const stat = (name, val) => `<div><span>${name}</span><b>${val}</b></div>`;

/* ---------- appearance: look, font, size (remembered per browser) ---------- */
const root = document.documentElement;
function applyLook() {
  const look = store.get("look", "textbook"), font = store.get("font", "serif"), size = store.get("size", "m");
  if (look === "textbook") root.removeAttribute("data-look"); else root.setAttribute("data-look", look);
  if (font === "serif") root.removeAttribute("data-font"); else root.setAttribute("data-font", font);
  if (size === "m") root.removeAttribute("data-size"); else root.setAttribute("data-size", size);
  $("#look").value = look; $("#font").value = font; $("#size").value = size;
}
["look", "font", "size"].forEach(k => $("#" + k).addEventListener("change", e => { store.set(k, e.target.value); applyLook(); }));
applyLook();
if (window.matchMedia("(max-width: 1099px)").matches) $("nav.toc details").open = false;
$$("nav.toc a").forEach(a => a.addEventListener("click", () => { if (window.matchMedia("(max-width: 1099px)").matches) $("nav.toc details").open = false; }));

/* ---------- progress ---------- */
const done = store.get("done", {});
function renderProgress() {
  const n = Object.keys(done).filter(k => done[k]).length;
  $("#progress-fill").style.width = (n / N_CHAPTERS * 100).toFixed(1) + "%";
  $("#progress-text").textContent = n + " of " + N_CHAPTERS;
  $$("#toc-list a").forEach(a => a.classList.toggle("done", !!done[a.getAttribute("href").slice(1)]));
}
$$("input[data-done]").forEach(cb => {
  cb.checked = !!done[cb.dataset.done];
  cb.addEventListener("change", () => { done[cb.dataset.done] = cb.checked; store.set("done", done); renderProgress(); });
});
renderProgress();


/* __WIDGETS__: one IIFE per chapter widget goes here, each headed by a comment naming its chapter and the source function it mirrors */

/* ---------- flashcards (Leitner boxes, saved in this browser) ---------- */
(function () {
  const CARDS = [
__CARDS__
];
  const INTERVAL = [0, 1, 2, 4, 7, 14];
  const today = Math.floor(Date.now() / 86400000);
  let prog = store.get("cards", {}), order = CARDS.map((_, i) => i), pos = 0, flipped = false;
  const due = i => { const p = prog[i]; return !p || today - p.day >= INTERVAL[p.box]; };
  const list = () => ($("#fc-filter").value === "all" ? order : order.filter(due));
  const card = $("#fc-card");
  function render() {
    const L = list();
    if (!L.length) { $("#fc-count").textContent = "nothing due today"; card.innerHTML = `<div class="side">All done</div><div class="front">No cards due today. Come back tomorrow, or switch the deck to "All cards".</div>`; return; }
    if (pos >= L.length) pos = 0;
    $("#fc-count").textContent = `card ${pos + 1} of ${L.length}`;
    const [q, a] = CARDS[L[pos]], box = (prog[L[pos]] || {}).box || 0;
    card.innerHTML = flipped ? `<div class="side">Answer &middot; box ${box}</div><div class="back">${esc(a)}</div>` : `<div class="side">Question</div><div class="front">${esc(q)}</div>`;
  }
  function mark(good) {
    const L = list(); if (!L.length) return;
    const i = L[pos], p = prog[i] || { box: 0 };
    prog[i] = good ? { box: Math.min(5, (p.box || 0) + 1), day: today } : { box: 0, day: today };
    store.set("cards", prog); flipped = false;
    if (!good || $("#fc-filter").value === "all") pos++;
    render();
  }
  card.addEventListener("click", () => { flipped = !flipped; render(); });
  card.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flipped = !flipped; render(); } });
  $("#fc-good").addEventListener("click", () => mark(true));
  $("#fc-again").addEventListener("click", () => mark(false));
  $("#fc-next").addEventListener("click", () => { pos++; flipped = false; render(); });
  $("#fc-prev").addEventListener("click", () => { pos = Math.max(0, pos - 1); flipped = false; render(); });
  $("#fc-shuffle").addEventListener("click", () => { order = order.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]); pos = 0; flipped = false; render(); });
  $("#fc-reset").addEventListener("click", () => { prog = {}; store.set("cards", prog); pos = 0; flipped = false; render(); });
  $("#fc-filter").addEventListener("change", () => { pos = 0; flipped = false; render(); });
  render();
})();

/* ---------- code highlighting (optional: the page works without it) ---------- */
if (window.hljs) { window.hljs.configure({ ignoreUnescapedHTML: true }); window.hljs.highlightAll(); }
})();
