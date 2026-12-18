/* Flowxel demo v9 "flagship". No libraries. Normal scrolling, normal cursor.
   1. The floating film: a tilted panel that plays the job from before to after. Move across it (or drag, or use the slider) to scrub.
   2. Services: a photo floats under the cursor as you move down the list.
   3. Small scroll-linked touches (reel opens up, aerial drifts), only while on screen. */
(function () {
  var d = document, W = window, root = d.documentElement;
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = W.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // header turns solid once you scroll
  var hd = d.querySelector('.hd');
  var onHd = function () { hd && hd.classList.toggle('on', W.scrollY > 8); };
  onHd();

  /* ---------- 1. floating film ---------- */
  var stage = d.querySelector('.stage');
  var started = false;
  function reveal() { if (!started) { started = true; root.classList.add('in'); } }
  setTimeout(reveal, 900);

  if (stage) (function () {
    var panel = stage.querySelector('.panel'), cv = panel.querySelector('canvas'), cx = cv.getContext('2d'),
      poster = panel.querySelector('.poster'), range = d.querySelector('.scrub input'),
      labels = [].slice.call(d.querySelectorAll('.scrub li')), now = stage.querySelector('.now .sw'),
      hint = stage.querySelector('.hint'), hero = d.querySelector('.hx');
    if (!FINE && hint) hint.querySelector('.hint-t').textContent = 'Drag across to build it';
    var stages = []; try { stages = JSON.parse(d.querySelector('.stages').textContent); } catch (e) {}
    var N = +stage.dataset.n || 72, small = W.innerWidth <= 960;
    var base = stage.dataset.src + (small ? 'm/' : '');
    var imgs = new Array(N), ok = new Array(N), cur = N - 1, tgt = N - 1, drawn = -1, touched = false, intro = null, raf = 0;

    function size() {
      var r = panel.getBoundingClientRect(), k = Math.min(W.devicePixelRatio || 1, 2);
      cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k); drawn = -1;
    }
    function nearest(i) {
      if (ok[i]) return i;
      for (var s = 1; s < N; s++) { if (i - s >= 0 && ok[i - s]) return i - s; if (i + s < N && ok[i + s]) return i + s; }
      return -1;
    }
    function draw(i) {
      var j = nearest(i); if (j < 0 || j === drawn) return;
      var im = imgs[j], cw = cv.width, ch = cv.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight),
        w = im.naturalWidth * s, h = im.naturalHeight * s;
      cx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h); drawn = j;
      if (poster.style.opacity !== '0') poster.style.opacity = '0';
    }
    function load(i, cb) {
      if (imgs[i]) return;
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { ok[i] = true; cb && cb(); if (Math.round(cur) === i || drawn < 0) draw(Math.round(cur)); };
      im.src = base + 'f' + (i < 9 ? '0' : '') + (i + 1) + '.webp'; imgs[i] = im;
    }
    // load coarse frames first, then fill in, so scrubbing works early and gets smoother as more arrive
    var order = [0, N - 1], seen = {}; order.forEach(function (i) { seen[i] = 1; });
    [12, 6, 3, 1].forEach(function (st) { for (var i = 0; i < N; i += st) if (!seen[i]) { seen[i] = 1; order.push(i); } });
    var q = 0, busy = 0;
    function pump() { while (busy < 6 && q < order.length) { busy++; load(order[q++], function () { busy--; pump(); }); } }

    var stageIx = -1;
    function ui() {
      var p = cur / (N - 1);
      range.value = Math.round(cur); range.style.setProperty('--p', (p * 100).toFixed(1) + '%');
      var s = clamp(Math.round(p * (stages.length - 1)), 0, stages.length - 1);
      if (s !== stageIx && stages[s]) {
        stageIx = s;
        labels.forEach(function (l, k) { l.classList.toggle('on', k === s); });
        now.classList.add('out');
        clearTimeout(now._t);
        now._t = setTimeout(function () {
          now.querySelector('.n').textContent = 'Stage ' + (s + 1) + ' of ' + stages.length;
          now.querySelector('h3').textContent = stages[s][0];
          now.querySelector('p').textContent = stages[s][1];
          now.classList.remove('out');
        }, 180);
      }
    }

    // tilt + light follow the mouse across the hero
    var tx = 0.5, ty = 0.5, ex = 0.5, ey = 0.5, py = 0, mx = 70, my = 20;
    function frame(t) {
      raf = 0;
      var moving = false;
      if (intro) {
        var k = clamp((t - intro.t0) / intro.dur, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        cur = tgt = e * (N - 1); if (k >= 1) intro = null; moving = true;
      } else if (Math.abs(tgt - cur) > 0.02) { cur += (tgt - cur) * 0.16; moving = true; } else cur = tgt;
      draw(Math.round(cur)); ui();
      if (FINE && !RM && !small) {
        ex += (tx - ex) * 0.08; ey += (ty - ey) * 0.08;
        if (Math.abs(tx - ex) + Math.abs(ty - ey) > 0.001) moving = true;
        panel.style.setProperty('--ry', (-8 + (ex - 0.5) * 12).toFixed(2) + 'deg');
        panel.style.setProperty('--rx', (4 - (ey - 0.5) * 8).toFixed(2) + 'deg');
        panel.style.setProperty('--mx', mx.toFixed(1) + '%'); panel.style.setProperty('--my', my.toFixed(1) + '%');
        var card = stage.querySelector('.now');
        card.style.setProperty('--cx', ((ex - 0.5) * -14).toFixed(1) + 'px'); card.style.setProperty('--cy', ((ey - 0.5) * -10).toFixed(1) + 'px');
      }
      if (moving) go();
    }
    function go() { if (!raf) raf = requestAnimationFrame(frame); }
    function user() { touched = true; intro = null; if (hint) hint.classList.add('gone'); }

    if (FINE) {
      hero.addEventListener('mousemove', function (e) {
        var r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height;
        var pr = panel.getBoundingClientRect();
        mx = (e.clientX - pr.left) / pr.width * 100; my = (e.clientY - pr.top) / pr.height * 100;
        go();
      });
      panel.addEventListener('mousemove', function (e) {
        var pr = panel.getBoundingClientRect();
        user(); clearTimeout(panel._b); tgt = clamp((e.clientX - pr.left - pr.width * .06) / (pr.width * .88), 0, 1) * (N - 1); go();
      });
      // when the mouse leaves, the film settles back on the finished job
      panel.addEventListener('mouseleave', function () { clearTimeout(panel._b); panel._b = setTimeout(function () { tgt = N - 1; go(); }, 900); });
    }
    // touch: drag sideways on the film; vertical swipes still scroll the page
    var sx = 0, st0 = 0, dragging = false;
    panel.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; dragging = true; sx = e.clientX; st0 = tgt; });
    panel.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - sx; if (Math.abs(dx) < 4) return;
      user(); tgt = clamp(st0 + dx / panel.clientWidth * (N - 1) * 1.4, 0, N - 1); go();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { panel.addEventListener(ev, function () { dragging = false; }); });
    range.addEventListener('input', function () { user(); tgt = +range.value; go(); });
    labels.forEach(function (l) { l.addEventListener('click', function () { user(); tgt = +l.dataset.f; go(); }); });

    size(); W.addEventListener('resize', function () { size(); draw(Math.round(cur)); });
    // start: show the bare yard, reveal the hero, then build the pool once in front of you
    load(0, function () {
      if (!RM) { cur = tgt = 0; draw(0); }
      reveal();
      pump();
      if (!RM) setTimeout(function () { if (!touched) { intro = { t0: performance.now(), dur: 4200 }; go(); } }, 1300);
    });
    load(N - 1);
    ui();
  })();
  else reveal();

  /* ---------- 2. services: floating photo ---------- */
  var fl = d.querySelector('.float');
  if (fl && FINE && !RM) (function () {
    var ims = [].slice.call(fl.querySelectorAll('img')), x = 0, y = 0, fx = 0, fy = 0, vx = 0, on = false, raf = 0;
    function tick() {
      raf = 0; var nx = fx + (x - fx) * 0.14, ny = fy + (y - fy) * 0.14; vx = nx - fx; fx = nx; fy = ny;
      fl.style.transform = 'translate3d(' + (fx - fl.offsetWidth / 2) + 'px,' + (fy - fl.offsetHeight / 2) + 'px,0) rotate(' + clamp(vx * .35, -8, 8).toFixed(2) + 'deg) scale(' + (on ? 1 : .6) + ')';
      if (on || Math.abs(x - fx) > .5) raf = requestAnimationFrame(tick);
    }
    d.querySelectorAll('.row').forEach(function (r) {
      r.addEventListener('mouseenter', function (e) {
        if (!on) { fx = x = e.clientX; fy = y = e.clientY; }
        on = true; fl.classList.add('on');
        ims.forEach(function (im, k) { im.classList.toggle('on', k === +r.dataset.img); });
        if (!raf) raf = requestAnimationFrame(tick);
      });
      r.addEventListener('mousemove', function (e) { x = e.clientX; y = e.clientY; });
      r.addEventListener('mouseleave', function () { on = false; fl.classList.remove('on'); });
    });
  })();

  /* ---------- 3. scroll-linked touches, only while on screen ---------- */
  var reel = d.querySelector('.reel'), aerial = d.querySelector('.aerial img'), vis = new Set(), sraf = 0;
  var io = 'IntersectionObserver' in W ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target);
      var v = e.target.querySelector && e.target.querySelector('video');
      if (v) {
        if (e.isIntersecting && !RM && !(navigator.connection && navigator.connection.saveData)) {
          if (!v.src) v.src = v.dataset.src; var p = v.play(); p && p.catch(function () {});
          v.addEventListener('playing', function () { v.previousElementSibling && (v.previousElementSibling.style.opacity = 0); }, { once: true });
        } else v.pause();
      }
      if (e.target.classList.contains('steps') && e.isIntersecting) [].forEach.call(e.target.children, function (li, k) { setTimeout(function () { li.style.setProperty('--l', '100%'); }, k * 180); });
    });
    scroll();
  }, { rootMargin: '200px 0px' }) : null;
  if (io) { reel && io.observe(reel); aerial && io.observe(aerial.parentNode); var stp = d.querySelector('.steps'); stp && io.observe(stp); }
  function scroll() {
    sraf = 0; onHd();
    if (RM) return;
    var vh = W.innerHeight;
    if (reel && vis.has(reel)) { var r = reel.getBoundingClientRect(), k = clamp((vh - r.top) / (vh * .9), 0, 1); reel.style.setProperty('--s', (.9 + .1 * k).toFixed(4)); }
    if (aerial && vis.has(aerial.parentNode)) { var a = aerial.parentNode.getBoundingClientRect(); aerial.style.setProperty('--ay', (((a.top + a.height / 2) - vh / 2) * -0.06).toFixed(1) + 'px'); }
  }
  W.addEventListener('scroll', function () { if (!sraf) sraf = requestAnimationFrame(scroll); }, { passive: true });
  scroll();
})();
