/* Flowxel demo v9 "flagship". Normal scrolling, normal cursor.
   1. The floating film: a tilted panel that plays the job from before to after. Drag it (or use the slider) to build it.
      Once the pool is full, a WebGL layer makes the water ripple under your cursor or finger.
   2. Motion with GSAP (ScrollTrigger + SplitText, self-hosted in vendor/): headline line reveals, a rotating word,
      a sentence that lights up as you read it, and a video frame that opens to full width as it passes.
   3. Services: a photo floats under the cursor.
   Everything falls back to a still, readable page without JS, without WebGL, or with reduced motion. */
(function () {
  var d = document, W = window, root = d.documentElement;
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = W.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var G = W.gsap, ST = W.ScrollTrigger, SPLIT = W.SplitText;
  if (G && ST) G.registerPlugin(ST);
  if (G && SPLIT) G.registerPlugin(SPLIT);
  var MOTION = !!(G && ST && !RM);

  // header turns solid once you scroll
  var hd = d.querySelector('.hd');
  var fhEl = d.querySelector('.fh');   // over a full-screen film the header stays clear until the film is behind you
  var onHd = function () { hd && hd.classList.toggle('on', fhEl ? (fhEl.nextElementSibling ? fhEl.nextElementSibling.getBoundingClientRect().top : fhEl.getBoundingClientRect().bottom) < 80 : W.scrollY > 8); };
  onHd(); W.addEventListener('scroll', onHd, { passive: true });

  // Section joins (needs GSAP, so without motion the sections keep their straight edges). The next section rises over the one
  // before it with a curved top that flattens as it arrives, and the opening film stays put while the first section covers it.
  // Only sections that meet a different colour get one; paper on paper would show nothing. The movement is under "2. GSAP motion".
  var lifts = [];
  if (MOTION) {
    if (fhEl && fhEl.nextElementSibling) { fhEl.classList.add('cov'); lifts.push(fhEl.nextElementSibling); }
    d.querySelectorAll('main > .dive, main > .how, main > .how + section, body > .ft').forEach(function (s) { if (lifts.indexOf(s) < 0) lifts.push(s); });
    lifts.forEach(function (s) { s.classList.add('lift'); });
  }

  // Page changes: the browser wipes the next page up over this one (see "Page changes" in v9.css). If you tapped a service with a
  // photo, that photo carries over and becomes the big one on the next page. Browsers without the feature just open the page.
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.row'); if (!a || RM || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var im = a.querySelector('.th'); if (!im || !im.offsetWidth) return;
    d.querySelectorAll('.ih-m,.row .th').forEach(function (x) { x.style.viewTransitionName = 'none'; });   // a name may only be used once on a page
    im.style.viewTransitionName = 'shot';
  });
  W.addEventListener('pageshow', function (e) { if (e.persisted) d.querySelectorAll('.ih-m,.row .th').forEach(function (x) { x.style.viewTransitionName = ''; }); });

  // Small touches: a button's words roll over when you point at it, buttons lean towards the mouse, and every press is felt.
  d.addEventListener('touchstart', function () {}, { passive: true });   // lets iPhones show the pressed look
  if (FINE && !RM) d.querySelectorAll('a.b,button.b').forEach(function (b) {
    // plain words only; the job sheet rewrites its own button, so that one is left alone
    if (!b.children.length && !b.closest('.pick')) { var o = d.createElement('span'), n = d.createElement('span'); o.className = 'rl'; n.textContent = b.textContent.trim(); o.appendChild(n); b.textContent = ''; b.appendChild(o); }
    b.addEventListener('pointermove', function (e) {
      var r = b.getBoundingClientRect();
      b.style.translate = (clamp((e.clientX - r.left) / r.width - .5, -.5, .5) * 10).toFixed(1) + 'px ' + (clamp((e.clientY - r.top) / r.height - .5, -.5, .5) * 8).toFixed(1) + 'px';
    });
    b.addEventListener('pointerleave', function () { b.style.translate = ''; });
  });

  // phone menu, and which page you're on
  var bg = d.querySelector('.burger');
  if (bg && hd) bg.addEventListener('click', function () { bg.setAttribute('aria-expanded', hd.classList.toggle('open') ? 'true' : 'false'); });
  d.querySelectorAll('.nav a').forEach(function (a) { if (location.pathname.indexOf(a.getAttribute('href')) === 0) a.setAttribute('aria-current', 'page'); });

  // contact form: a chip picked on another page arrives ticked; sending shows what would happen on the live site
  var qf = d.querySelector('.qf');
  if (qf) (function () {
    var j = (location.search.match(/[?&]j=([^&]*)/) || [])[1];
    if (j) { try { j = decodeURIComponent(j.replace(/\+/g, ' ')); } catch (e) { j = ''; }
      [].forEach.call(qf.querySelectorAll('input[name=j]'), function (r) { if (r.value === j) r.checked = true; }); }
    // a job sheet filled in on the home page arrives with its extra lines already written in the notes
    var dn = (location.search.match(/[?&]d=([^&]*)/) || [])[1], ta = qf.querySelector('textarea[name=d]');
    if (dn && ta) { try { ta.value = decodeURIComponent(dn.replace(/\+/g, ' ')).slice(0, 300); } catch (e) {} }
    qf.addEventListener('submit', function (e) {
      e.preventDefault(); var ok = true;
      [].forEach.call(qf.querySelectorAll('input[required]'), function (f) { var bad = !f.value.trim(); f.classList.toggle('bad', bad); if (bad && ok) { f.focus(); ok = false; } });
      var ph = qf.querySelector('input[name=p]');
      if (ok && qf.dataset.action && ph && ph.value.replace(/\D/g, '').length < 8) { ph.classList.add('bad'); ph.focus(); ok = false; }
      if (!ok) return;
      var fin = function () { qf.classList.add('sent'); qf.querySelector('.ok').hidden = false; };
      if (qf.dataset.action) {   // a live site: the request really goes to the business
        var b = new URLSearchParams(new FormData(qf)); b.set('site', qf.dataset.site || ''); b.set('page', location.href);
        // Only say it went once it has. If not, keep what they typed and give them the number.
        var bt = qf.querySelector('[type=submit]') || qf.querySelector('button:not([type=button])'), er = qf.querySelector('.qerr');
        if (bt) bt.disabled = true; if (er) er.remove();
        fetch(qf.dataset.action, { method: 'POST', body: b }).then(function (r) { if (!r.ok) throw 0; fin(); }).catch(function () {
          if (bt) bt.disabled = false;
          var t = d.querySelector('a[href^="tel:"]'), p = d.createElement('p');
          p.className = 'qerr'; p.setAttribute('role', 'alert'); p.style.cssText = 'margin:12px 0 0;font-weight:600;color:#B42318';
          p.textContent = "That didn't send. Please try again shortly" + (t ? ', or call us on ' : '.');
          if (t) { var a = d.createElement('a'); a.href = t.getAttribute('href'); a.textContent = decodeURIComponent(a.getAttribute('href').slice(4)); a.style.textDecoration = 'underline'; p.appendChild(a); p.appendChild(d.createTextNode('.')); }
          if (bt && bt.parentNode) bt.parentNode.insertBefore(p, bt.nextSibling); else qf.appendChild(p);
        });
        return;
      }
      fin();
    });
  })();

  var el = function (t, c, x) { var e = d.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var enc = function (v) { return encodeURIComponent(v).replace(/%20/g, '+'); };

  // The quote block's list of services becomes a job sheet you fill in: tap a line and it gets ticked, the first tick
  // lands a rubber stamp, and the button carries the whole sheet to the contact form. Built here from the plain links,
  // so it also reaches demos that were built before it existed, and the links still work without JS.
  var pk = d.querySelector('.pick');
  if (pk && pk.querySelector('a.chip') && pk.querySelector('a.b')) (function () {
    var chips = [].slice.call(pk.querySelectorAll('a.chip')), go = pk.querySelector('a.b'), h3 = pk.querySelector('h3'), sm = pk.querySelector('small');
    var base = go.getAttribute('href'), goT = go.textContent, free = /free (quote|estimate)/i.exec(goT);   // a trade; other businesses say "Get in touch"
    var name = ((d.querySelector('.ft .base span') || {}).textContent || '').replace(/^©\s*/, '');
    var now = new Date(), day = now.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][now.getMonth()];
    var paper = el('div', 'dk-p'), top = el('div', 'dk-top'), list = el('ul', 'dk-l'), sum = el('p', 'dk-sum', 'Tick what you need');
    top.appendChild(el('span', '', name)); var tr = el('span', '', free ? 'Job sheet' : 'Your list'); tr.appendChild(el('i', '', ' · ' + day)); top.appendChild(tr);
    var picked = [];
    var draw = function () {
      var n = picked.length, names = picked.map(function (b) { return b.dataset.n; });
      sum.textContent = n ? n + (n > 1 ? ' lines' : ' line') + ' ticked' : 'Tick what you need';
      go.textContent = n && free ? 'Send this job sheet' : goT;
      go.setAttribute('href', n ? base + '?j=' + enc(names[0]) + (n > 1 ? '&d=' + enc('Also: ' + names.slice(1).join(', ')) : '') : base);
      picked.forEach(function (b, k) { b.querySelector('em').textContent = '0' + (k + 1); });
      if (n && !pk.classList.contains('on')) { paper.classList.remove('hit'); void paper.offsetWidth; paper.classList.add('hit'); }
      pk.classList.toggle('on', n > 0);
    };
    chips.forEach(function (c) {
      var li = el('li'), b = el('button'), bx = el('i', 'bx');
      b.type = 'button'; b.dataset.n = c.textContent; b.setAttribute('aria-pressed', 'false');
      bx.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M4 13.5 9.5 19 21 5"/></svg>';
      b.appendChild(bx); b.appendChild(el('span', '', c.textContent)); b.appendChild(el('em'));
      b.addEventListener('click', function () {
        var k = picked.indexOf(b);
        if (k < 0) picked.push(b); else { picked.splice(k, 1); b.querySelector('em').textContent = ''; }
        b.setAttribute('aria-pressed', k < 0 ? 'true' : 'false'); draw();
      });
      li.appendChild(b); list.appendChild(li);
    });
    var st = el('span', 'dk-st'); st.setAttribute('aria-hidden', 'true');
    st.appendChild(el('b', '', free ? 'Free ' + free[1] : 'Got it')); st.appendChild(el('i', '', free ? 'No pressure' : 'We read every one'));
        paper.appendChild(top); if (h3) paper.appendChild(h3); paper.appendChild(list); paper.appendChild(sum); paper.appendChild(go); if (sm) paper.appendChild(sm); paper.appendChild(st);
    pk.textContent = ''; pk.appendChild(paper); pk.classList.add('dk');
    // the sheet leans a little towards the pointer, like paper on a clipboard
    var qi = pk.closest('.q-in');
    if (FINE && !RM && qi) {
      qi.addEventListener('pointermove', function (e) {
        var r = pk.getBoundingClientRect();
        paper.style.setProperty('--rx', clamp((e.clientY - r.top - r.height / 2) / r.height, -1, 1) * -3 + 'deg');
        paper.style.setProperty('--ry', clamp((e.clientX - r.left - r.width / 2) / r.width, -1, 1) * 4 + 'deg');
      });
      qi.addEventListener('pointerleave', function () { paper.style.setProperty('--rx', '0deg'); paper.style.setProperty('--ry', '0deg'); });
    }
  })();

  // Before and after: the film's first and finished stills in one frame, with a handle you drag across to wipe between them.
  // Demo pages with a trade film only (a live site shows the business's own work, and a shop has no "before").
  var fhB = d.querySelector('.fh[data-src]'), svB = d.querySelector('.sv'), tk = d.querySelectorAll('.fh-r li');
  if (fhB && svB && d.querySelector('.fx') && /free (quote|estimate)/i.test((d.querySelector('.fh .ctas .b') || {}).textContent || '')) (function () {
    var src = fhB.dataset.src, sec = el('section', 'ba'), w = el('div', 'w'), hd2 = el('div', 'ba-h'), f = el('div', 'ba-f');
    hd2.appendChild(el('h2', '', 'Before and after')); hd2.appendChild(el('p', 'lede', 'Same spot, same camera. Drag the handle across.'));
    var im = function (u, c) { var i = el('img', c); i.src = src + u; i.alt = ''; i.loading = 'lazy'; i.draggable = false; return i; };
    var knob = el('span', 'ba-k'), rng = el('input');
    knob.innerHTML = '<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 7-5 5 5 5"/><path d="m15 7 5 5-5 5"/></svg></i>';
    rng.type = 'range'; rng.min = 0; rng.max = 100; rng.value = 50; rng.className = 'sr'; rng.setAttribute('aria-label', 'Wipe between before and after');
    f.appendChild(im('after.webp', 'ba-a')); f.appendChild(im('f001.webp', 'ba-b'));
    f.appendChild(el('span', 'ba-t l', tk.length > 3 ? 'Before: ' + tk[0].textContent.toLowerCase() : 'Before'));
    f.appendChild(el('span', 'ba-t r', tk.length > 3 ? 'After: ' + tk[3].textContent.toLowerCase() : 'After'));
    f.appendChild(knob); f.appendChild(rng);
    w.appendChild(hd2); w.appendChild(f); sec.appendChild(w);
    svB.parentNode.insertBefore(sec, svB.nextSibling);
    var set = function (p, glide) { p = clamp(p, 0, 100); f.classList.toggle('gl', !!glide); f.style.setProperty('--p', p + '%'); rng.value = p; };
    var at = function (e) { var r = f.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
    var down = false;
    f.addEventListener('pointerdown', function (e) { if (e.button) return; down = true; f.classList.add('dn'); try { f.setPointerCapture(e.pointerId); } catch (x) {} at(e); });
    f.addEventListener('pointermove', function (e) { if (down) at(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { f.addEventListener(n, function () { down = false; f.classList.remove('dn'); }); });
    rng.addEventListener('input', function () { set(+rng.value, true); });
    set(50);
    // one sweep when it arrives, so it's obvious the handle moves
    if (!RM && 'IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return; io.disconnect();
        setTimeout(function () { if (!down) set(82, true); }, 300); setTimeout(function () { if (!down) set(24, true); }, 1200); setTimeout(function () { if (!down) set(50, true); }, 2200);
      }, { threshold: .55 });
      io.observe(f);
    }
  })();

  // Depth: photos and the opening film shift a little against the pointer, and their frames tilt towards it (mouse only)
  if (FINE && !RM) (function () {
    d.querySelectorAll('.st-v,.aerial,.ba-f,.fh-s').forEach(function (b) {
      var flat = b.classList.contains('fh-s') || b.classList.contains('ba-f');   // these only shift; a frame you drag shouldn't lean
      b.classList.add('px');
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width - .5, -.5, .5), y = clamp((e.clientY - r.top) / r.height - .5, -.5, .5);
        b.style.setProperty('--mx', (-x * (flat ? 28 : 20)).toFixed(1) + 'px'); b.style.setProperty('--my', (-y * (flat ? 18 : 20)).toFixed(1) + 'px');
        if (!flat) { b.style.setProperty('--tx', (-y * 5).toFixed(2) + 'deg'); b.style.setProperty('--ty', (x * 6).toFixed(2) + 'deg'); }
      });
      b.addEventListener('pointerleave', function () { ['--mx', '--my', '--tx', '--ty'].forEach(function (k) { b.style.removeProperty(k); }); });
    });
  })();

  // "Stuff people ask" becomes a message thread: tap a question and it's sent as your message, then the answer is typed back.
  // The first one sends itself when the thread scrolls into view, so it's clear what the buttons do.
  d.querySelectorAll('.faq').forEach(function (fq) {
    var ds = [].slice.call(fq.querySelectorAll('details'));
    if (ds.length < 2) return;
    var qa = ds.map(function (x) { return [(x.querySelector('summary') || x).textContent, (x.querySelector('p') || x).textContent]; });
    var tx = el('div', 'tx'), log = el('div', 'tx-log'), qs = el('div', 'tx-qs'), busy = 0;
    log.setAttribute('aria-live', 'polite');
    var ask = function (i, btn) {
      if (btn) { if (btn.disabled) return; btn.disabled = true; btn.classList.add('sent'); }
      log.appendChild(el('p', 'tx-b me', qa[i][0]));
      var a = el('p', 'tx-b ty'); a.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(a);
      busy++;
      setTimeout(function () {
        a.className = 'tx-b'; a.textContent = qa[i][1];
        if (btn) btn.remove();
        if (!--busy && !qs.children.length) tx.classList.add('done');
        if (ST) ST.refresh();
      }, RM ? 0 : 650 + Math.min(700, qa[i][1].length * 5));
    };
    qa.forEach(function (x, i) {
      var b = el('button', 'tx-q'); b.type = 'button'; b.appendChild(el('span', '', x[0]));
      b.insertAdjacentHTML('beforeend', '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>');
      b.addEventListener('click', function () { ask(i, b); });
      qs.appendChild(b);
    });
    tx.appendChild(log); tx.appendChild(qs);
    ds.forEach(function (x) { x.hidden = true; });
    fq.insertBefore(tx, ds[0]);
    var first = function () { ask(0, qs.firstChild); };
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); setTimeout(first, RM ? 0 : 500); } }, { threshold: .4 });
      io.observe(tx);
    } else first();
  });

  // hero headline: lines rise out of a mask (one orchestrated moment on load)
  var h1 = d.querySelector('.hx h1,.ih h1,.fh h1'), h1split = null;
  // split only once the web fonts are in, so the line breaks are measured with the real type
  var fontsReady = (d.fonts && d.fonts.ready) ? d.fonts.ready : Promise.resolve();
  var started = false;
  function rise() { G.to(h1split.lines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .09, delay: .05 }); }
  if (MOTION && SPLIT && h1) {
    G.set(h1, { autoAlpha: 0 });
    fontsReady.then(function () {
      h1split = new SPLIT(h1, { type: 'lines', linesClass: 'split-line', mask: 'lines' });
      G.set(h1split.lines, { yPercent: 105 }); G.set(h1, { autoAlpha: 1 });
      if (started) rise();
    });
  }
  // footer name: sized so it runs the full width of the page, whatever the business is called
  var fn = d.querySelector('.ft-n');
  if (fn) (function () {
    // each word is measured on its own: a long name wraps on a phone instead of shrinking to nothing
    fn.innerHTML = fn.textContent.trim().split(/\s+/).map(function (w) { return '<span>' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>'; }).join(' ');
    var fit = function () {
      fn.style.whiteSpace = 'nowrap'; fn.style.fontSize = '100px';
      var r = d.createRange(); r.selectNodeContents(fn);
      var cw = fn.clientWidth, w = r.getBoundingClientRect().width; if (!w || !cw) return;
      var fs = 100 * cw / w;
      if (fs < 56) {
        var mx = 0; [].forEach.call(fn.children, function (c) { mx = Math.max(mx, c.getBoundingClientRect().width); });
        fn.style.whiteSpace = 'normal'; fs = Math.min(100 * cw / mx, fs * 2.2);
      }
      fn.style.fontSize = Math.min(420, fs * .995) + 'px';
    };
    fontsReady.then(fit); W.addEventListener('resize', fit);
  })();
  function reveal() {
    if (started) return; started = true; root.classList.add('in');
    if (h1split) rise();
  }
  setTimeout(reveal, 900);

  /* ---------- 0. full-screen scroll film: frames on a canvas, driven by how far the section has scrolled ---------- */
  if (fhEl) (function () {
    var st = fhEl.querySelector('.fh-s'), cv = st.querySelector('canvas'), cx = cv.getContext('2d');
    var small = W.innerWidth <= 960, N = +(small ? fhEl.dataset.nm : fhEl.dataset.n), SECS = +fhEl.dataset.secs;
    // frames come packed in sheets: 4 across and 2 down on desktop (8 a sheet), 6 across and 2 down on phones (12 a sheet)
    var COLS = small ? 6 : 4, PER = COLS * 2, NS = Math.ceil(N / PER);
    var dir = fhEl.dataset.src + (small ? 'm/' : ''), imgs = new Array(NS), cur = 0, tgt = 0, drawn = '', raf = 0;
    var chs = [].slice.call(fhEl.querySelectorAll('.fh-c')), ticks = [].slice.call(fhEl.querySelectorAll('.fh-r li'));
    var pad = function (n) { return ('00' + n).slice(-3); };
    function size() {
      // never draw bigger than the frames themselves: the browser scales the canvas up for free, and each draw stays cheap
      var r = Math.min(W.devicePixelRatio || 1, 2), k = Math.min(1, (small ? 1280 : 1920) / (Math.max(st.clientWidth, st.clientHeight) * r));
      var cw = Math.round(st.clientWidth * r * k), ch = Math.round(st.clientHeight * r * k);
      if (cw === cv.width && ch === cv.height) return;   // a phone's address bar sliding away is not a new size: leave the picture alone
      cv.width = cw; cv.height = ch; drawn = ''; paint();
    }
    // nearest loaded frame at or below / at or above a position, so any scroll position shows something straight away
    function has(k) { var im = imgs[Math.floor(k / PER)]; return im && im.ok; }
    function near(i, step) { for (var k = i; k >= 0 && k < N; k += step) if (has(k)) return k; return -1; }
    function put(i, a) {
      var im = imgs[Math.floor(i / PER)], k = i % PER, fw = im.naturalWidth / COLS, fh = im.naturalHeight / 2;
      var s = Math.max(cv.width / fw, cv.height / fh), dw = fw * s, dh = fh * s;
      cx.globalAlpha = a; cx.drawImage(im, (k % COLS) * fw, Math.floor(k / COLS) * fh, fw, fh, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
    }
    function paint() {
      var lo = near(Math.floor(cur), -1), hi = near(Math.ceil(cur), 1);
      if (lo < 0) lo = hi; if (hi < 0) hi = lo; if (lo < 0) return;
      var f = hi > lo ? clamp((cur - lo) / (hi - lo), 0, 1) : 0; f = Math.round(f * 32) / 32;
      var key = lo + ':' + hi + ':' + f; if (key === drawn) return; drawn = key;
      put(lo, 1); if (f > 0) put(hi, f); cx.globalAlpha = 1; st.classList.add('ready');
    }
    // the words and the progress row follow the eased film, not the raw scroll, so picture and words change together
    function words() {
      var t = N > 1 ? cur / (N - 1) * SECS : 0;
      chs.forEach(function (c) { c.classList.toggle('on', t >= +c.dataset.at && t < +c.dataset.to); c.classList.toggle('past', t >= +c.dataset.to); });
      ticks.forEach(function (li, i) {
        var a = +li.dataset.t, b = i + 1 < ticks.length ? +ticks[i + 1].dataset.t : SECS;
        li.classList.toggle('on', t >= a); li.style.setProperty('--f', clamp((t - a) / (b - a), 0, 1).toFixed(3));
      });
    }
    var last = 0;
    function tick(now) {
      raf = 0;
      // eased by time, not by frame, so a 120 Hz screen and a slow phone glide at the same speed
      var dt = last ? Math.min(now - last, 64) : 16.7, dlt = tgt - cur; last = now;
      cur = RM || Math.abs(dlt) < .02 ? tgt : cur + dlt * (1 - Math.exp(-dt / 120));
      paint(); seek(); words(); if (cur !== tgt) raf = requestAnimationFrame(tick); else last = 0;
    }
    var go = function () { if (!raf) raf = requestAnimationFrame(tick); };
    // Desktop plays the real film file and seeks it to the scroll position: every frame of the master, no blending between
    // stills. Phones seek video too slowly, and a trade without the file falls back, so both keep the frame sheets.
    var vid = null, vok = false, sheets = false;
    function seek() {
      if (!vok || vid.seeking) return;
      var du = vid.duration || SECS, t = Math.min(N > 1 ? cur / (N - 1) * du : 0, du - .04);
      if (Math.abs(vid.currentTime - t) > .012) vid.currentTime = t;
    }
    function load(i) {
      if (!sheets || vok || i < 0 || i >= NS || imgs[i]) return; var im = new Image(); imgs[i] = im;
      im.onload = function () { var done = function () { im.ok = true; drawn = ''; go(); }; im.decode ? im.decode().then(done, done) : done(); };
      im.src = dir + 's' + pad(i + 1) + '.webp';
    }
    // a coarse pass first, then the gaps; the frames around where you are jump the queue
    var order = [], seen = {}; [8, 4, 2, 1].forEach(function (s) { for (var i = 0; i < NS; i += s) if (!seen[i]) { seen[i] = 1; order.push(i); } });
    // Desktop: a coarse pass of sheets shows the film at once while the whole film file comes down in the background.
    // The file is held in memory (a blob), so every seek is instant and it needs nothing special from the server.
    var q = 0, lim = order.length;
    function pump() { for (var k = 0; k < 2 && q < lim; k++) load(order[q++]); if (q < lim) setTimeout(pump, 80); }
    function allSheets() { lim = order.length; pump(); }
    sheets = true;
    if (small || !W.fetch || !W.URL) pump(); else {
      lim = Math.ceil(NS / 8); pump();
      fetch(dir + 'film.mp4').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
        vid = d.createElement('video'); vid.muted = true; vid.playsInline = true; vid.preload = 'auto'; vid.setAttribute('aria-hidden', 'true');
        vid.addEventListener('loadeddata', function () { vok = true; st.classList.add('ready', 'vid'); seek(); });
        vid.addEventListener('seeked', seek); vid.addEventListener('error', function () { vok = false; st.classList.remove('vid'); allSheets(); });
        vid.src = URL.createObjectURL(b); st.insertBefore(vid, cv);
      }).catch(allSheets);
    }
    function onScroll() {
      var r = fhEl.getBoundingClientRect(), nx = fhEl.nextElementSibling;
      // the last stretch, where the next section slides over the film, is not part of the film's own timeline
      var span = r.height - W.innerHeight - (nx ? Math.max(0, r.bottom - nx.getBoundingClientRect().top) : 0), p = clamp(-r.top / span, 0, 1);
      tgt = p * (N - 1); var sh = Math.floor(Math.round(tgt) / PER); load(sh); load(sh + 1); load(sh - 1);
      go(); st.classList.toggle('moved', p > .012);
    }
    W.addEventListener('scroll', onScroll, { passive: true });
    W.addEventListener('resize', function () { size(); onScroll(); });
    size(); onScroll(); cur = tgt; words();
  })();

  /* ---------- 1. floating film + water ---------- */
  var stage = d.querySelector('.stage:not(.ph)');
  if (stage) (function () {
    var panel = stage.querySelector('.panel'), cv = panel.querySelector('canvas'), cx = cv.getContext('2d'),
      poster = panel.querySelector('.poster'), range = d.querySelector('.scrub input'),
      labels = [].slice.call(d.querySelectorAll('.scrub li')), now = stage.querySelector('.now .sw'),
      hint = stage.querySelector('.hint'), hero = d.querySelector('.hx');
    if (!FINE && hint && stage.dataset.hint) hint.querySelector('.hint-t').textContent = stage.dataset.hint;
    var stages = []; try { stages = JSON.parse(d.querySelector('.stages').textContent); } catch (e) {}
    var N = +stage.dataset.n || 72, small = W.innerWidth <= 960;
    var base = stage.dataset.src + (small ? 'm/' : '');
    var imgs = new Array(N), ok = new Array(N), cur = N - 1, tgt = N - 1, drawn = '', touched = false, intro = null, raf = 0, dirty = true;

    // --- WebGL water: the 2D frame is uploaded as a texture and drawn through a ripple shader ---
    var gl = null, glc = null, prog, uDrops, uTime, uAmp, uRes, drops = [], dropI = 0, lastDrop = 0, t0 = performance.now();
    if (!RM && stage.hasAttribute('data-water')) try {
      glc = d.createElement('canvas'); glc.className = 'gl'; glc.setAttribute('aria-hidden', 'true');
      gl = glc.getContext('webgl', { premultipliedAlpha: false, antialias: false });
      if (gl) {
        var vs = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
        var fs = 'precision mediump float;uniform sampler2D t;uniform vec2 res;uniform float time,amp;uniform vec3 dr[10];varying vec2 v;' +
          'void main(){vec2 asp=vec2(res.x/res.y,1.);vec2 off=vec2(0.);float li=0.;' +
          'for(int i=0;i<10;i++){vec3 q=dr[i];float a=time-q.z;if(a<0.||a>3.)continue;vec2 pp=(v-q.xy)*asp;float r=length(pp);' +
          'float front=a*.32;float env=smoothstep(front+.02,front-.12,r)*exp(-a*1.3)*exp(-r*4.);float w=sin(r*70.-a*10.)*env;' +
          'off+=(pp/(r+1e-4))*w*.010;li+=w;}' +
          'vec4 c=texture2D(t,v+off*amp);c.rgb+=li*.09*amp;c.rgb+=max(li,0.)*.06*amp*vec3(.6,.9,1.);gl_FragColor=c;}';
        var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
        prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); gl.useProgram(prog);
        var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        uDrops = gl.getUniformLocation(prog, 'dr'); uTime = gl.getUniformLocation(prog, 'time'); uAmp = gl.getUniformLocation(prog, 'amp'); uRes = gl.getUniformLocation(prog, 'res');
        for (var k = 0; k < 10; k++) drops.push(0, 0, -99);
        cv.after(glc);
      }
    } catch (e) { gl = null; if (glc) glc.remove(); }

    function size() {
      var r = panel.getBoundingClientRect(), k = Math.min(W.devicePixelRatio || 1, 2);
      cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k); drawn = '';
      if (gl) { glc.width = cv.width; glc.height = cv.height; gl.viewport(0, 0, glc.width, glc.height); }
    }
    function nearest(i) {
      if (ok[i]) return i;
      for (var s = 1; s < N; s++) { if (i - s >= 0 && ok[i - s]) return i - s; if (i + s < N && ok[i + s]) return i + s; }
      return -1;
    }
    function put(j, a) {
      var im = imgs[j], cw = cv.width, ch = cv.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight),
        w = im.naturalWidth * s, h = im.naturalHeight * s;
      cx.globalAlpha = a; cx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h); cx.globalAlpha = 1;
    }
    // The film position is a fraction, not a whole frame: the frame below is drawn, then the frame above is laid over it
    // at the leftover fraction. That cross-fade is what makes 72 stills move like video, and it also hides the gaps
    // while the in-between frames are still downloading.
    function below(i) { for (var k = Math.min(N - 1, Math.floor(i)); k >= 0; k--) if (ok[k]) return k; return -1; }
    function above(i) { for (var k = Math.max(0, Math.ceil(i)); k < N; k++) if (ok[k]) return k; return -1; }
    function draw(pos) {
      var a = below(pos), b = above(pos); if (a < 0) a = b; if (b < 0) b = a; if (a < 0) return;
      var f = b > a ? clamp((pos - a) / (b - a), 0, 1) : 0; if (f < .02) { f = 0; b = a; } else if (f > .98) { f = 0; a = b; }
      var key = a + '|' + b + '|' + f.toFixed(2); if (key === drawn) return;
      put(a, 1); if (f) put(b, f); drawn = key; dirty = true;
      if (poster.style.opacity !== '0') poster.style.opacity = '0';
    }
    var waterAmp = function () { return clamp((cur - (N - 1) * .82) / ((N - 1) * .18), 0, 1); };
    function render(now) {
      if (!gl) return false;
      var t = (now - t0) / 1000, alive = false;
      for (var k = 0; k < 10; k++) if (t - drops[k * 3 + 2] < 3) alive = true;
      if (!dirty && !alive) return false;
      if (dirty) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); dirty = false; }
      gl.uniform3fv(uDrops, drops); gl.uniform1f(uTime, t); gl.uniform1f(uAmp, waterAmp()); gl.uniform2f(uRes, glc.width, glc.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return alive;
    }
    function drop(e, force) {
      if (!gl || waterAmp() < .05) return;
      var now = performance.now(); if (!force && now - lastDrop < 70) return; lastDrop = now;
      var pr = panel.getBoundingClientRect();
      drops[dropI * 3] = (e.clientX - pr.left) / pr.width; drops[dropI * 3 + 1] = (e.clientY - pr.top) / pr.height; drops[dropI * 3 + 2] = (now - t0) / 1000;
      dropI = (dropI + 1) % 10; go();
    }
    function load(i, cb) {
      if (imgs[i]) return;
      var im = new Image(); im.decoding = 'async';
      var ready = function () { if (ok[i]) return; ok[i] = true; cb && cb(); drawn = ''; draw(cur); go(); };
      // decoded before it is used, so the first time a frame is drawn doesn't stall the animation
      im.onload = function () { if (im.decode) im.decode().then(ready, ready); else ready(); };
      im.onerror = function () { cb && cb(); };
      im.src = base + 'f' + (i < 9 ? '0' : '') + (i + 1) + '.webp'; imgs[i] = im;
    }
    // coarse frames first, then fill in, so dragging works early and gets smoother as more arrive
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
        now.classList.add('out'); clearTimeout(now._t);
        now._t = setTimeout(function () {
          now.querySelector('.n').textContent = 'Stage ' + (s + 1) + ' of ' + stages.length;
          now.querySelector('h3').textContent = stages[s][0];
          now.querySelector('p').textContent = stages[s][1];
          now.classList.remove('out');
        }, 180);
      }
    }

    // tilt + light follow the mouse across the hero
    var tx = 0.5, ty = 0.5, ex = 0.5, ey = 0.5, mx = 70, my = 20, card = stage.querySelector('.now');
    function frame(t) {
      raf = 0;
      var moving = false;
      if (intro) {
        var k = clamp((t - intro.t0) / intro.dur, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        cur = tgt = e * (N - 1); if (k >= 1) intro = null; moving = true;
      } else if (Math.abs(tgt - cur) > 0.01) { cur += (tgt - cur) * (dragging ? 0.3 : 0.16); moving = true; } else cur = tgt;
      draw(cur); ui();
      if (FINE && !RM && !small) {
        ex += (tx - ex) * 0.08; ey += (ty - ey) * 0.08;
        if (Math.abs(tx - ex) + Math.abs(ty - ey) > 0.001) moving = true;
        panel.style.setProperty('--ry', (-8 + (ex - 0.5) * 12).toFixed(2) + 'deg');
        panel.style.setProperty('--rx', (4 - (ey - 0.5) * 8).toFixed(2) + 'deg');
        panel.style.setProperty('--mx', mx.toFixed(1) + '%'); panel.style.setProperty('--my', my.toFixed(1) + '%');
        card.style.setProperty('--cx', ((ex - 0.5) * -14).toFixed(1) + 'px'); card.style.setProperty('--cy', ((ey - 0.5) * -10).toFixed(1) + 'px');
      }
      if (render(t)) moving = true;
      if (moving) go();
    }
    function go() { if (!raf) raf = requestAnimationFrame(frame); }
    function user() { touched = true; intro = null; if (hint) hint.classList.add('gone'); }

    if (FINE) hero.addEventListener('mousemove', function (e) {
      var r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height;
      var pr = panel.getBoundingClientRect(); mx = (e.clientX - pr.left) / pr.width * 100; my = (e.clientY - pr.top) / pr.height * 100;
      go();
    });
    // drag sideways on the film to build it (mouse or finger); just moving over it, or tapping, ripples the water
    var sx = 0, sy = 0, st0 = 0, down = false, dragging = false;
    panel.classList.add('grab');
    panel.addEventListener('pointerdown', function (e) { down = true; dragging = false; sx = e.clientX; sy = e.clientY; st0 = tgt; if (e.pointerType === 'mouse') { panel.setPointerCapture(e.pointerId); e.preventDefault(); } });
    panel.addEventListener('pointermove', function (e) {
      if (down) {
        var dx = e.clientX - sx;
        if (!dragging && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - sy)) { dragging = true; panel.classList.add('grabbing'); }
        // The film follows the pointer's place across the picture: left edge is the start, right edge is the finished job.
        // So dragging back always winds it back, stage by stage, with no dead travel after reaching either end.
        if (dragging) { user(); var pr = panel.getBoundingClientRect(); tgt = clamp(((e.clientX - pr.left) / pr.width - .08) / .84, 0, 1) * (N - 1); go(); return; }
      }
      if (e.pointerType === 'mouse') drop(e);
    });
    var up = function (e) { if (down && !dragging) drop(e, true); down = dragging = false; panel.classList.remove('grabbing'); };
    panel.addEventListener('pointerup', up); panel.addEventListener('pointercancel', function () { down = dragging = false; panel.classList.remove('grabbing'); });
    range.addEventListener('input', function () { user(); tgt = +range.value; go(); });
    labels.forEach(function (l) { l.addEventListener('click', function () { user(); tgt = +l.dataset.f; go(); }); });

    size(); W.addEventListener('resize', function () { size(); draw(cur); go(); });
    // start: show the bare yard, reveal the hero, then build the pool once in front of you; a first drop lands when it fills
    load(0, function () {
      if (!RM) { cur = tgt = 0; draw(0); }
      reveal(); pump(); go();
      var begin = function () {
        if (touched) return;
        intro = { t0: performance.now(), dur: 4200 }; go();
        setTimeout(function () { if (!touched) { var pr = panel.getBoundingClientRect(); drop({ clientX: pr.left + pr.width * .55, clientY: pr.top + pr.height * .6 }, true); } }, 4400);
      };
      // on a phone the film sits below the headline, so the build waits until the film is actually in view
      if (!RM) setTimeout(function () {
        if (!('IntersectionObserver' in W)) return begin();
        var bio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { bio.disconnect(); begin(); } }, { threshold: .5 });
        bio.observe(panel);
      }, 1300);
    });
    load(N - 1);
    ui();
  })();
  else reveal();

  /* ---------- the drift: the service photos and films slide sideways as you scroll past ---------- */
  var drift = null;
  (function () {
    var sv = d.querySelector('.sv'), src = d.querySelector('.float'); if (!sv || !src || RM || fhEl) return;
    var ims = src.querySelectorAll('img'), vs = src.querySelectorAll('video[data-v]'), names = sv.querySelectorAll('.row h3');
    if (ims.length < 4) return;
    var box = d.createElement('div'), tr = d.createElement('div');
    box.className = 'drift' + (MOTION ? '' : ' free'); tr.className = 'drift-t'; box.setAttribute('aria-hidden', 'true');
    [].forEach.call(ims, function (im, k) {
      var f = d.createElement('figure'), i = d.createElement('img');
      i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = im.getAttribute('src'); f.appendChild(i);
      if (vs[k]) {
        var v = d.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('data-src', vs[k].getAttribute('data-v')); f.appendChild(v);
      }
      if (names[k]) { var c = d.createElement('figcaption'); c.textContent = names[k].textContent; f.appendChild(c); }
      tr.appendChild(f);
    });
    box.appendChild(tr); sv.parentNode.insertBefore(box, sv.nextSibling); drift = tr;
  })();

  /* ---------- 2. GSAP motion ---------- */
  if (MOTION) fontsReady.then(function () {
    // rotating word in the statement
    var rot = d.querySelector('.rot');
    if (rot) {
      var words = [].slice.call(rot.children);
      G.set(words, { clearProps: 'transform' }); G.set(words, { y: 0, yPercent: 0 }); G.set(words.slice(1), { yPercent: 110 });
      var pad = parseFloat(getComputedStyle(rot).paddingLeft) * 2, wid = function (w) { return w.offsetWidth + pad; };
      G.set(rot, { width: wid(words[0]) });
      var tl = G.timeline({ repeat: -1, paused: true });
      words.forEach(function (w, k) {
        var nx = words[(k + 1) % words.length];
        tl.to(w, { yPercent: -110, duration: .6, ease: 'expo.inOut' }, '+=1.6')
          .fromTo(nx, { yPercent: 110 }, { yPercent: 0, duration: .6, ease: 'expo.inOut', immediateRender: false }, '<')
          .to(rot, { width: function () { return wid(nx); }, duration: .6, ease: 'expo.inOut' }, '<');
      });
      ST.create({ trigger: rot, start: 'top bottom', end: 'bottom top', onToggle: function (s) { s.isActive ? tl.play() : tl.pause(); } });
    }
    // the sentence lights up word by word as you scroll through it, then the key phrase gets highlighted
    var sp = d.querySelector('.st-p');
    if (sp && SPLIT) {
      var ws = new SPLIT(sp, { type: 'words', wordsClass: 'wd' }).words;
      G.to(ws, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: sp, start: 'top 82%', end: 'bottom 48%', scrub: .6 } });
      var mk = sp.querySelector('mark');
      if (mk) ST.create({ trigger: sp, start: 'bottom 52%', once: true, onEnter: function () { G.to(mk, { '--hl': '100%', duration: .7, ease: 'expo.out', onStart: function () { mk.classList.add('on'); } }); } });
    }
    // section headings rise word by word when they arrive
    if (SPLIT) d.querySelectorAll('.sv-h h2,.how-h h2,.faq h2,.q h2,.dive h2').forEach(function (h) {
      var s = new SPLIT(h, { type: 'lines,words', linesClass: 'split-line', mask: 'lines' });
      G.from(s.words, { yPercent: 110, duration: 1, ease: 'expo.out', stagger: .04, scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
    });
    // each lifted section starts with a curved top and lands flat
    lifts.forEach(function (s) {
      G.fromTo(s, { '--cv': 1 }, { '--cv': 0, ease: 'none', scrollTrigger: { trigger: s, start: 'top bottom', end: s.classList.contains('ft') ? 'bottom bottom' : 'top 15%', scrub: true } });
    });
    // while the first section covers the film, the film drifts up slower and dims
    if (fhEl && fhEl.classList.contains('cov')) G.fromTo(fhEl.querySelector('.fh-s'), { yPercent: 0, '--dim': 0 }, { yPercent: -14, '--dim': .6, ease: 'none',
      scrollTrigger: { trigger: fhEl.nextElementSibling, start: 'top bottom', end: 'top top', scrub: true } });
    // the wide photo moves slower than the page around it
    d.querySelectorAll('.dive-m').forEach(function (m) {
      m.classList.add('deep');
      G.fromTo(m, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: m.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // before and after opens out from a smaller frame
    var baf = d.querySelector('.ba-f');
    if (baf) G.fromTo(baf, { clipPath: 'inset(14% 16% 14% 16% round 16px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 1.2, ease: 'expo.inOut', clearProps: 'clipPath', scrollTrigger: { trigger: baf, start: 'top 75%', once: true } });
    // service photo panels uncover from the bottom, one after another; plain service rows slide in
    if (fhEl && d.querySelector('.sv .row')) G.fromTo('.sv .row', { clipPath: 'inset(100% 0% 0% 0% round 12px)' }, { clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: 1.1, ease: 'expo.out', stagger: .09, clearProps: 'clipPath', scrollTrigger: { trigger: '.sv .rows', start: 'top 75%', once: true } });
    else G.from('.row', { y: 36, opacity: 0, duration: .9, ease: 'expo.out', stagger: .07, scrollTrigger: { trigger: '.rows', start: 'top 80%', once: true } });
    // the video frame opens from an inset card to the full width as it passes, and the steps draw their lines
    var stv = d.querySelector('.st-v');
    if (stv) G.fromTo(stv, { clipPath: 'inset(18% 0% 0% 0% round 16px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', ease: 'none',
      scrollTrigger: { trigger: stv, start: 'top 95%', end: 'top 45%', scrub: .6 } });
    var reel = d.querySelector('.reel');
    if (reel) G.fromTo(reel, { clipPath: 'inset(8% 10% 8% 10% round 16px)', scale: 1.06 }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', scale: 1, ease: 'none',
      scrollTrigger: { trigger: reel, start: 'top 95%', end: 'center 55%', scrub: .6 } });
    var steps = d.querySelectorAll('.steps li');
    if (steps.length) ST.create({ trigger: '.steps', start: 'top 85%', once: true, onEnter: function () { steps.forEach(function (li, k) { setTimeout(function () { li.style.setProperty('--l', '100%'); }, k * 180); }); } });
    G.from('.steps li', { y: 24, opacity: 0, duration: .8, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.steps', start: 'top 85%', once: true } });
    // aerial photo uncovers from the bottom, then drifts slightly as you pass
    var aer = d.querySelector('.aerial');
    if (aer) {
      G.fromTo(aer, { clipPath: 'inset(100% 0% 0% 0% round 16px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 1.3, ease: 'expo.inOut', scrollTrigger: { trigger: aer, start: 'top 80%', once: true } });
      G.fromTo(aer.querySelector('img'), { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: aer, start: 'top bottom', end: 'bottom top', scrub: .6 } });
    }
    // the drift row travels sideways with the page, and its cards rise and fall against each other
    if (drift) {
      var dst = { trigger: drift.parentNode, start: 'top bottom', end: 'bottom top', scrub: .8, invalidateOnRefresh: true };
      G.fromTo(drift, { x: function () { return W.innerWidth * .1; } }, { x: function () { return -(drift.scrollWidth - W.innerWidth * .9); }, ease: 'none', scrollTrigger: dst });
      [].forEach.call(drift.children, function (f, k) {
        G.fromTo(f, { yPercent: k % 2 ? 7 : -7 }, { yPercent: k % 2 ? -7 : 7, ease: 'none', scrollTrigger: { trigger: drift.parentNode, start: 'top bottom', end: 'bottom top', scrub: .8 } });
      });
    }
    // photos sit slightly oversized in their frames and glide as you pass them
    d.querySelectorAll('.st-v img,.st-v video').forEach(function (m) {
      G.fromTo(m, { yPercent: -5, scale: 1.12 }, { yPercent: 5, scale: 1.12, ease: 'none', scrollTrigger: { trigger: m.parentNode, start: 'top bottom', end: 'bottom top', scrub: .6 } });
    });
    // their own job photos uncover one after another, then the columns move at different speeds
    var gl = d.querySelectorAll('.gl-g img');
    if (gl.length) {
      G.from(gl, { clipPath: 'inset(100% 0% 0% 0% round 12px)', duration: 1.1, ease: 'expo.inOut', stagger: .09, scrollTrigger: { trigger: '.gl-g', start: 'top 82%', once: true } });
      if (W.innerWidth > 760) gl.forEach(function (m, k) { if (k) G.fromTo(m, { y: k % 2 ? 26 : 0 }, { y: k % 2 ? -26 : 0, ease: 'none', scrollTrigger: { trigger: '.gl-g', start: 'top bottom', end: 'bottom top', scrub: .6 } }); });
    }
    G.from('.rv-l figure', { y: 30, opacity: 0, duration: .9, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.rv-l', start: 'top 82%', once: true } });
    G.from('.faq .tx,.faq details:not([hidden])', { y: 20, opacity: 0, duration: .7, ease: 'expo.out', stagger: .06, scrollTrigger: { trigger: '.faq', start: 'top 80%', once: true } });
    G.from('.pick', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.q-in', start: 'top 80%', once: true } });
    if (d.readyState === 'complete') ST.refresh(); else W.addEventListener('load', function () { ST.refresh(); });
  });
  // on desktop some films follow the scrollbar instead of just playing (all-keyframe encodes, so seeking is instant)
  if (MOTION && FINE) d.querySelectorAll('video[data-scrub]').forEach(function (v) {
    var box = v.parentNode, want = 0, got = -1, shown = -1, raf = 0, st = null;
    v.removeAttribute('data-src'); v.removeAttribute('loop'); v.preload = 'auto';
    function step() {
      raf = 0; if (!v.duration) return;
      var t = got + (want - got) * .22; if (Math.abs(want - t) < .01) t = want;
      var q = Math.round(t * 15) / 15;   // one seek per real frame
      if (!v.seeking && Math.abs(q - shown) > .001) { shown = q; v.currentTime = q; }
      got = t;
      if (Math.abs(want - got) > .008) raf = requestAnimationFrame(step);
    }
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io.disconnect();
      // fetched whole and played from memory, so every frame can be reached instantly (the host doesn't serve byte ranges)
      fetch(v.dataset.scrub).then(function (r) { return r.blob(); }).then(function (b) { v.src = URL.createObjectURL(b); }).catch(function () { v.src = v.dataset.scrub; });
      v.addEventListener('loadeddata', function () { got = 0; v.previousElementSibling && (v.previousElementSibling.style.opacity = 0); st && st.update(); if (!raf) raf = requestAnimationFrame(step); }, { once: true });
    }, { rootMargin: '600px 0px' });
    io.observe(box);
    var xv = box.classList.contains('x');   // an exploded view is fully apart by the time it sits mid-screen, and its part names show then
    st = ST.create({ trigger: box, start: 'top 85%', end: xv ? 'center 60%' : 'bottom 35%', onUpdate: function (s) { if (xv) box.classList.toggle('open', s.progress > .96); want = s.progress * ((v.duration || 5) - .05); if (!raf) raf = requestAnimationFrame(step); } });
  });
  // videos play only while on screen (also without GSAP)
  if (!RM && 'IntersectionObserver' in W) {
    var lite = !!(navigator.connection && navigator.connection.saveData);
    var arm = function (v) {
      if (v.src || lite) return;
      if (v.hasAttribute('data-once')) v.addEventListener('ended', function () { v.parentNode.classList.add('open'); });
      v.preload = 'auto'; v.src = v.dataset.src;
      // the still stays up until the film has a frame to show, so there is never a blank or frozen first moment
      v.addEventListener('playing', function () { v.previousElementSibling && (v.previousElementSibling.style.opacity = 0); }, { once: true });
    };
    // one observer fetches a film a screen ahead, the other plays it only while it is really on screen
    var pre = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (!e.isIntersecting) return; var v = e.target.querySelector('video'); if (v) arm(v); pre.unobserve(e.target); });
    }, { rootMargin: (FINE ? 900 : 500) + 'px 0px' });
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target.querySelector('video'); if (!v) return;
        if (e.isIntersecting && !lite) {
          arm(v);
          if (v.hasAttribute('data-once') && v.ended) v.currentTime = 0;
          var p = v.play(); p && p.catch(function () {});
        } else v.pause();
      });
    }, { rootMargin: '40px 0px' });
    d.querySelectorAll('video[data-src]').forEach(function (v) { pre.observe(v.parentNode); vio.observe(v.parentNode); });
  }

  /* ---------- trade cursor ---------- */
  var cur = d.querySelector('i.cur');
  if (cur && FINE) (function () {
    var seen = false, px = 0, py = 0, q = 0;
    function put() { q = 0; cur.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)'; }
    d.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      px = e.clientX; py = e.clientY; if (!q) q = requestAnimationFrame(put);
      if (!seen) { seen = true; root.classList.add('has-cur'); put(); cur.classList.add('on'); }
      var t = e.target, c = cur.classList;
      c.toggle('drag', !!(t.closest && t.closest('.panel,.scrub input,.ba-f')));
      c.toggle('hot', !!(t.closest && t.closest('a,button,summary,.scrub li')));
      c.toggle('dark', !!(t.closest && t.closest('.how,.dive,.ft,.q-in>div:first-of-type+div,.fx')));
    }, { passive: true });
    d.addEventListener('pointerdown', function () { cur.classList.add('down'); });
    d.addEventListener('pointerup', function () { cur.classList.remove('down'); });
    d.documentElement.addEventListener('pointerleave', function () { cur.classList.remove('on'); seen = false; });
  })();

  /* ---------- 3. services: floating photo ---------- */
  var fl = d.querySelector('.float');
  // film pages: the services are photo panels side by side; the one you point at opens and its film plays
  if (fhEl) (function () {
    var rows = [].slice.call(d.querySelectorAll('.sv .row')); if (!rows.length) return;
    var vs = fl ? fl.querySelectorAll('video[data-v]') : [], lite = !!(navigator.connection && navigator.connection.saveData);
    rows.forEach(function (r, k) {
      if (!vs[k] || RM || lite) return;
      var v = d.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.dataset.v = vs[k].getAttribute('data-v');
      v.addEventListener('playing', function () { v.classList.add('on'); });
      r.insertBefore(v, r.querySelector('h3'));
    });
    // one film at a time: the open panel's, and only while the section is on screen
    var cur = rows[0], vis = false, box = d.querySelector('.sv .rows');
    function sync() {
      rows.forEach(function (o) {
        var on = o === cur, v = o.querySelector('video'); o.classList.toggle('on', on); if (!v) return;
        if (on && vis) { if (!v.src) v.src = v.dataset.v; var p = v.play(); p && p.catch(function () {}); } else v.pause();
      });
    }
    function open(r) { if (r !== cur) { cur = r; sync(); } }
    rows.forEach(function (r) { r.addEventListener('mouseenter', function () { if (FINE) open(r); }); r.addEventListener('focus', function () { open(r); }); });
    if (!FINE && box) {   // phones: the cards swipe sideways, the one nearest the middle plays
      var tick = 0;
      box.addEventListener('scroll', function () {
        if (tick) return;
        tick = requestAnimationFrame(function () {
          tick = 0;
          var mid = box.getBoundingClientRect().left + box.clientWidth / 2, best = cur, gap = 1e9;
          rows.forEach(function (r) { var b = r.getBoundingClientRect(), g = Math.abs(b.left + b.width / 2 - mid); if (g < gap) { gap = g; best = r; } });
          open(best);
        });
      }, { passive: true });
    }
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; sync(); }, { threshold: 0.35 }).observe(box || rows[0]);
    else vis = true;
    sync();
  })();
  if (fl && FINE && !RM && !fhEl) (function () {
    var vids = [].slice.call(fl.querySelectorAll('video'));
    function warm(v) {
      if (v.src) return;
      v.preload = 'auto'; v.src = v.dataset.v;
      v.addEventListener('playing', function () { if (v._want) v.classList.add('on'); });
    }
    var svBox = d.querySelector('.sv');
    if (svBox && 'IntersectionObserver' in W && !(navigator.connection && navigator.connection.saveData)) {
      var wio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { wio.disconnect(); vids.forEach(warm); } }, { rootMargin: '700px 0px' });
      wio.observe(svBox);
    }
    function film(k) {
      vids.forEach(function (v, j) {
        if (j !== k) { v.classList.remove('on'); v.pause(); return; }
        warm(v);
        v._want = true; var p = v.play(); p && p.catch(function () {}); if (!v.paused && v.readyState > 2) v.classList.add('on');
      });
      vids.forEach(function (v, j) { if (j !== k) v._want = false; });
    }
    var ims = [].slice.call(fl.querySelectorAll('img')), x = 0, y = 0, fx = 0, fy = 0, vx = 0, on = false, raf = 0;
    function tick() {
      raf = 0; var nx = fx + (x - fx) * 0.14, ny = fy + (y - fy) * 0.14; vx = nx - fx; fx = nx; fy = ny;
      fl.style.transform = 'translate3d(' + (fx + 70 + fl.offsetWidth > W.innerWidth - 16 ? fx - 70 - fl.offsetWidth : fx + 70) + 'px,' + (fy - fl.offsetHeight / 2) + 'px,0) rotate(' + clamp(vx * .35, -8, 8).toFixed(2) + 'deg) scale(' + (on ? 1 : .6) + ')';
      if (on || Math.abs(x - fx) > .5) raf = requestAnimationFrame(tick);
    }
    d.querySelectorAll('.row').forEach(function (r) {
      r.addEventListener('mouseenter', function (e) {
        if (!on) { fx = x = e.clientX; fy = y = e.clientY; }
        on = true; fl.classList.add('on');
        ims.forEach(function (im, k) { im.classList.toggle('on', k === +r.dataset.img); });
        film(+r.dataset.img);
        if (!raf) raf = requestAnimationFrame(tick);
      });
      r.addEventListener('mousemove', function (e) { x = e.clientX; y = e.clientY; });
      r.addEventListener('mouseleave', function () { on = false; fl.classList.remove('on'); film(-1); });
    });
  })();
})();

// For people using a keyboard or a screen reader: a link that jumps past the menu. And on demos (not customers' own sites),
// a link to Flowxel's privacy page, because Flowxel runs the demo and counts when it is opened.
// A map that waits for a press (UK sites) loads here too. Added by script so every demo already built gets it.
(function(){
  var d=document,m=d.querySelector('main');
  if(m&&!d.querySelector('.skip')){
    if(!m.id)m.id='main';
    m.tabIndex=-1;
    var s=d.createElement('a');s.className='skip';s.href='#'+m.id;s.textContent='Skip to content';
    s.addEventListener('click',function(){m.focus()});
    d.body.insertBefore(s,d.body.firstChild);
  }
  var by=[].filter.call(d.querySelectorAll('.ft .base span'),function(x){return /^Preview by/.test(x.textContent.trim())})[0];
  if(by){
    var link=function(t){var a=d.createElement('a');a.href='https://flowxel.com/privacy';a.textContent=t;a.style.textDecoration='underline';return a};
    by.appendChild(d.createTextNode(' '));by.appendChild(link('Privacy'));
    d.querySelectorAll('form.qf .note').forEach(function(n){n.appendChild(d.createTextNode(' '));n.appendChild(link('How Flowxel handles details'))});
  }
  d.querySelectorAll('.mapb').forEach(function(b){b.addEventListener('click',function(){
    var f=d.createElement('iframe');f.title='Map';f.src=b.getAttribute('data-map');f.style.cssText='width:100%;min-height:280px;border:0';b.replaceWith(f)})});
})();
