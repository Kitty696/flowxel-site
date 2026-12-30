(function () {
  var d = document, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var b = d.querySelector('.burger'), nav = d.querySelector('.nav');
  b.addEventListener('click', function () { var o = nav.classList.toggle('open'); b.setAttribute('aria-expanded', o); b.textContent = o ? 'Close' : 'Menu'; });
  // recent jobs: the row nearest the middle of the screen, or under the pointer, shows its photo
  var jobs = [].slice.call(d.querySelectorAll('.job')), hover = false;
  function pick(j) { jobs.forEach(function (x) { x.classList.toggle('on', x === j); }); }
  jobs.forEach(function (j) { j.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = true; pick(j); } }); });
  if (jobs.length) jobs[0].parentNode.addEventListener('pointerleave', function () { hover = false; });
  // photos marked data-drift move a little slower than the page
  var drift = still ? [] : [].slice.call(d.querySelectorAll('[data-drift]')), waiting = false;
  function move() {
    waiting = false; var h = innerHeight;
    drift.forEach(function (i) { var r = i.parentNode.getBoundingClientRect(); if (r.bottom > 0 && r.top < h) i.style.transform = 'translateY(' + (-10.7 * Math.min(1, Math.max(0, (h - r.top) / (h + r.height)))).toFixed(2) + '%)'; });
    if (jobs.length && !hover) { var best = null, gap = 1e9; jobs.forEach(function (j) { var r = j.getBoundingClientRect(), g = Math.abs((r.top + r.bottom) / 2 - h * .5); if (g < gap) { gap = g; best = j; } }); pick(best); }
  }
  function ask() { if (!waiting) { waiting = true; requestAnimationFrame(move); } }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); move();
  // a preview: the form checks itself and says what would happen, and sends nothing
  var f = d.querySelector('main form');
  if (f) f.addEventListener('submit', function (e) {
    e.preventDefault(); var er = f.querySelector('.err'), miss = !f.n.value.trim() ? f.n : !f.p.value.trim() ? f.p : null;
    if (miss) { er.hidden = false; miss.focus(); return; }
    f.innerHTML = '<h3 tabindex="-1">Thanks, that works.</h3><p style="margin-top:12px">This is a preview, so nothing was sent. On the live site your booking would go straight to Fallon Solutions.</p>'; f.firstChild.focus();
  });
})();
