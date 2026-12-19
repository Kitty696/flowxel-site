/* Premium one-off sites: scroll film player and the few interactions the pages share. No libraries. */
(function () {
  'use strict';
  var d = document, w = window;
  var small = w.matchMedia('(max-width:760px)');
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var pad = function (n) { return ('00' + n).slice(-3); };

  /* ---- Scroll film: frames drawn on a canvas, driven by how far the section has scrolled ---- */
  d.querySelectorAll('[data-film]').forEach(function (sec) {
    var stage = sec.querySelector('.stage'), cv = sec.querySelector('canvas'), ctx = cv.getContext('2d');
    var N = +sec.dataset.n, SECS = +sec.dataset.secs || N / 12;
    var dir = sec.dataset.src + (small.matches ? 'm/' : '');
    var imgs = new Array(N), drawn = -1, want = 0, raf = 0;
    var chs = [].slice.call(sec.querySelectorAll('.ch'));
    var ticks = [].slice.call(sec.querySelectorAll('.rail li'));
    var bar = sec.querySelector('.rail'), wk = sec.querySelector('[data-week]');
    var lastT = ticks.length ? +ticks[ticks.length - 1].dataset.t : SECS;

    function size() {
      var r = Math.min(w.devicePixelRatio || 1, 2);
      cv.width = Math.round(stage.clientWidth * r); cv.height = Math.round(stage.clientHeight * r);
      drawn = -1; paint();
    }
    function nearest(i) { // closest frame that has finished loading
      for (var k = 0; k < N; k++) {
        if (i - k >= 0 && imgs[i - k] && imgs[i - k].ok) return imgs[i - k];
        if (i + k < N && imgs[i + k] && imgs[i + k].ok) return imgs[i + k];
      }
      return null;
    }
    function paint() {
      raf = 0;
      var im = nearest(want);
      if (!im || im.i === drawn) return;
      var cw = cv.width, chh = cv.height, s = Math.max(cw / im.naturalWidth, chh / im.naturalHeight);
      var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
      ctx.drawImage(im, (cw - dw) / 2, (chh - dh) / 2, dw, dh);
      drawn = im.i; stage.classList.add('ready');
    }
    function load(i) {
      if (imgs[i]) return;
      var im = new Image(); im.i = i; im.decoding = 'async';
      im.onload = function () { im.ok = true; if (!raf) raf = requestAnimationFrame(paint); };
      im.src = dir + 'f' + pad(i + 1) + '.webp'; imgs[i] = im;
    }
    // Coarse pass first so any scroll position has something close, then fill in.
    var order = [], seen = {};
    [16, 8, 4, 2, 1].forEach(function (step) { for (var i = 0; i < N; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); } });
    var q = 0;
    (function pump() { for (var k = 0; k < 6 && q < order.length; k++) load(order[q++]); if (q < order.length) setTimeout(pump, 60); })();

    function onScroll() {
      var r = sec.getBoundingClientRect(), span = r.height - w.innerHeight;
      var p = clamp(-r.top / span, 0, 1), t = p * SECS;
      want = Math.round(p * (N - 1));
      if (!raf) raf = requestAnimationFrame(paint);
      stage.classList.toggle('moved', p > .012);
      chs.forEach(function (c) { c.classList.toggle('on', t >= +c.dataset.at && t < +c.dataset.to); });
      var now = 0;
      ticks.forEach(function (li, i) { var on = t >= +li.dataset.t; li.classList.toggle('on', on); if (on) now = i; });
      ticks.forEach(function (li, i) { li.classList.toggle('now', i === now); });
      if (bar) {
        // Bar position follows the stage ticks, which are evenly spaced on the rail.
        var a = +ticks[now].dataset.t, b = now + 1 < ticks.length ? +ticks[now + 1].dataset.t : SECS;
        var f = now + 1 < ticks.length ? clamp((t - a) / (b - a), 0, 1) : 1;
        bar.style.setProperty('--p', clamp((now + f) / ticks.length, 0, 1).toFixed(4));
      }
      if (wk) {
        var until = +wk.dataset.until || lastT, weeks = +wk.dataset.weeks;
        wk.textContent = ('0' + Math.max(1, Math.round(clamp(t / until, 0, 1) * weeks))).slice(-2);
      }
    }
    w.addEventListener('scroll', onScroll, { passive: true });
    w.addEventListener('resize', function () { size(); onScroll(); });
    size(); onScroll();
  });

  /* ---- Header turns solid once the film is behind you ---- */
  var hd = d.querySelector('[data-hd]'), film = d.querySelector('[data-film]');
  if (hd) {
    var solid = function () { hd.classList.toggle('solid', !film || film.getBoundingClientRect().bottom < 70); };
    w.addEventListener('scroll', solid, { passive: true }); solid();
  }

  /* ---- Job panels: the one you point at (or tap) opens ---- */
  d.querySelectorAll('[data-jobs]').forEach(function (box) {
    var jobs = [].slice.call(box.querySelectorAll('.job'));
    var open = function (j) { jobs.forEach(function (o) { o.classList.toggle('on', o === j); }); };
    jobs.forEach(function (j) {
      j.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') open(j); });
      j.addEventListener('focus', function () { open(j); });
      j.addEventListener('click', function (e) { if (!j.classList.contains('on')) { e.preventDefault(); open(j); } });
    });
  });

  /* ---- Footer wordmark: sized so the name runs the full width, whatever the name is ---- */
  function fit() {
    d.querySelectorAll('[data-fit]').forEach(function (box) {
      var sp = box.firstElementChild; box.style.fontSize = '100px';
      box.style.fontSize = Math.floor(100 * box.clientWidth / sp.offsetWidth * .995) + 'px';
    });
  }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fit); else w.addEventListener('load', fit);
  w.addEventListener('resize', fit);

  /* ---- Numbers count up once when they scroll into view ---- */
  var still = w.matchMedia('(prefers-reduced-motion:reduce)').matches;
  if ('IntersectionObserver' in w && !still) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var el = e.target, to = +el.dataset.count, t0 = performance.now(), dur = 900;
        (function step(now) {
          var k = clamp((now - t0) / dur, 0, 1), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
          el.textContent = v; if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: .6 });
    d.querySelectorAll('[data-count]').forEach(function (el) { io.observe(el); });
  }

  /* ---- Sample quote form: checks the two fields it needs, then says it is not connected ---- */
  d.querySelectorAll('[data-sample-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      [].forEach.call(f.querySelectorAll('[required]'), function (i) { var bad = !i.value.trim(); i.classList.toggle('bad', bad); if (bad && ok) { i.focus(); ok = false; } });
      if (ok) f.querySelector('.note').hidden = false;
    });
  });
})();
