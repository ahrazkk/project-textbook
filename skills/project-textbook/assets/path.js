/* Study path (added by build.py when meta.json has "modules"): one lesson on screen at a time, Back/Next,
   a progress line, a nudge to try the quick checks first, arrow keys, a Scroll mode toggle, and the
   start page's map (done ticks, the current lesson, "Continue where you stopped"). Keep it ASCII. */
(function () {
  var secs = Array.prototype.slice.call(document.querySelectorAll("main section.chapter"));
  if (!secs.length) return;
  var ids = secs.map(function (s) { return s.id; });
  var KEY = "__PATH_SLUG__-path-cur", ALL = "__PATH_SLUG__-path-all";
  document.body.classList.add("lm-on");
  var bar = document.createElement("div");
  bar.className = "lm-bar";
  bar.innerHTML = '<button type="button" class="lm-back">&larr; Back</button>' +
    '<div class="lm-mid"><div class="lm-where"></div><div class="lm-track"><div class="lm-fill"></div></div><div class="lm-nudge" aria-live="polite"></div></div>' +
    '<button type="button" class="lm-next">Next &rarr;</button>' +
    '<button type="button" class="lm-all" title="Show every lesson on one long page">Scroll mode</button>';
  document.body.appendChild(bar);
  var back = bar.querySelector(".lm-back"), next = bar.querySelector(".lm-next"), where = bar.querySelector(".lm-where"),
      fill = bar.querySelector(".lm-fill"), nudge = bar.querySelector(".lm-nudge"), allBtn = bar.querySelector(".lm-all");
  var cur = 0, warned = {};
  function label(s) {
    var e = s.querySelector(".eyebrow"), h = s.querySelector("h1,h2");
    return (e ? e.textContent.replace(/\s*\u00b7\s*about.*$/, "") + " \u2014 " : "") + (h ? h.textContent : "");
  }
  function show(i, fromHash) {
    i = Math.max(0, Math.min(secs.length - 1, i));
    cur = i; warned = {};
    secs.forEach(function (s, k) { s.classList.toggle("lm-cur", k === i); });
    back.disabled = i === 0;
    next.textContent = i === secs.length - 1 ? "Finished" : "Next \u2192";
    next.disabled = i === secs.length - 1;
    where.textContent = (i === 0 ? "Start" : "Step " + i + " of " + (secs.length - 1)) + " \u00b7 " + label(secs[i]);
    fill.style.width = (i / (secs.length - 1) * 100).toFixed(1) + "%";
    nudge.textContent = "";
    try { localStorage.setItem(KEY, ids[i]); } catch (e) {}
    if (!fromHash && location.hash !== "#" + ids[i]) history.replaceState(null, "", "#" + ids[i]);
    window.scrollTo(0, 0);
    paintMap();
  }
  function unopenedChecks() {
    var qs = secs[cur].querySelectorAll(".checks details.q");
    var n = 0; qs.forEach(function (d) { if (!d.dataset.seen) n++; });
    return n;
  }
  document.addEventListener("toggle", function (e) { if (e.target.matches && e.target.matches("details.q") && e.target.open) e.target.dataset.seen = "1"; }, true);
  next.addEventListener("click", function () {
    var n = unopenedChecks();
    if (n && !warned[cur]) { warned[cur] = 1; nudge.textContent = "Try the " + n + " quick check" + (n > 1 ? "s" : "") + " first: answering from memory is what makes it stick. (Click Next again to skip.)"; return; }
    show(cur + 1);
  });
  back.addEventListener("click", function () { show(cur - 1); });
  allBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("lm-on");
    allBtn.textContent = on ? "Scroll mode" : "One at a time";
    try { localStorage.setItem(ALL, on ? "0" : "1"); } catch (e) {}
    if (on) show(cur); else secs[cur].scrollIntoView();
  });
  function fromHash() {
    var id = location.hash.slice(1);
    if (!id) return false;
    var k = ids.indexOf(id);
    if (k < 0) { var el = document.getElementById(id); var s = el && el.closest("section.chapter"); k = s ? secs.indexOf(s) : -1; }
    if (k >= 0) { if (document.body.classList.contains("lm-on")) show(k, true); return true; }
    return false;
  }
  window.addEventListener("hashchange", fromHash);
  document.addEventListener("keydown", function (e) {
    if (!document.body.classList.contains("lm-on")) return;
    var t = e.target;
    if (t.closest && t.closest("input,select,textarea,.widget,.vfig,[contenteditable]")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); next.click(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(cur - 1); }
  });
  function paintMap() {
    document.querySelectorAll(".pm-chip").forEach(function (a) {
      var id = a.getAttribute("href").slice(1), cb = document.querySelector('input[data-done="' + id + '"]');
      a.classList.toggle("pm-done", !!(cb && cb.checked));
      a.classList.toggle("pm-here", false);
    });
    var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
    var here = document.querySelector('.pm-chip[href="#' + (saved || "") + '"]'); if (here) here.classList.add("pm-here");
    var resume = document.querySelector(".pm-resume");
    if (resume) { var k = saved ? ids.indexOf(saved) : -1; if (k > 0) { resume.hidden = false; resume.setAttribute("href", "#" + saved); resume.textContent = "Continue where you stopped: " + label(secs[k]); } else resume.hidden = true; }
  }
  document.addEventListener("change", function (e) { if (e.target.matches("input[data-done]")) paintMap(); });
  try { if (localStorage.getItem(ALL) === "1") { document.body.classList.remove("lm-on"); allBtn.textContent = "One at a time"; } } catch (e) {}
  if (!fromHash()) show(0);
  else paintMap();
})();
