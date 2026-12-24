// Small touches shared by flowxel.com's own pages: a menu on phones, and sections that ease in as you scroll.
// The pages work the same without this file. Never add it to demos or clients' sites.
(function (d) {
  var root = d.documentElement, bar = d.querySelector('.bar'), nav = bar && bar.querySelector('nav');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = d.createElement('style');
  css.textContent =
    '.menu{display:none;position:relative;border:0}' +
    '.menu summary{display:grid;place-items:center;justify-content:center;width:2.75rem;height:2.75rem;padding:0;border:1.5px solid var(--ink);border-radius:var(--r)}' +
    '.menu summary::after{content:none}' +
    '.menu svg{width:1.25rem;height:1.25rem;fill:none;stroke:var(--ink);stroke-width:2;stroke-linecap:round}' +
    '.menu path{transition:transform .2s ease-out,opacity .15s;transform-origin:12px 12px}' +
    '.menu[open] path:nth-child(1){transform:translateY(5px) rotate(45deg)}.menu[open] path:nth-child(2){opacity:0}.menu[open] path:nth-child(3){transform:translateY(-5px) rotate(-45deg)}' +
    '.menu div{position:absolute;right:0;top:calc(100% + .6rem);z-index:9;width:min(17rem,calc(100vw - 2.5rem));padding:.4rem;background:#fff;border:1px solid var(--ink);border-radius:12px;box-shadow:0 24px 48px -24px rgba(10,10,10,.5)}' +
    '.menu a{display:flex;align-items:center;min-height:3rem;padding:.4rem .9rem;border-radius:8px;font-weight:500;text-decoration:none}' +
    '.menu a:hover,.menu a:focus-visible{background:var(--wash)}' +
    '.menu a+a[href^="tel:"]{margin-top:.4rem;border-top:1px solid var(--rule);border-radius:0 0 8px 8px}' +
    '.size button{min-height:2.75rem}' +
    '@media (max-width:52rem){.bar{position:relative}.bar-in{gap:.6rem}.bar .logo{width:6.6rem;flex:none}.bar .btn{min-height:2.75rem;padding:.5rem .8rem;white-space:nowrap}.menu{display:block;flex:none}}' +
    '@media (max-width:22rem){.bar .logo{width:5.6rem}.bar .btn{padding:.5rem .65rem;font-size:.875rem}}' +
    '@media (prefers-reduced-motion:no-preference){' +
    '.menu[open] div{animation:menu-in .18s ease-out}@keyframes menu-in{from{opacity:0;transform:translateY(-.4rem)}}' +
    '.btn:active{transform:scale(.97)}' +
    '.cards img{transition:transform .3s cubic-bezier(.2,.8,.2,1),box-shadow .3s}' +
    '.cards a:active img{transform:scale(.99)}' +
    '@media (hover:hover){.cards a:hover img{transform:translateY(-4px);box-shadow:0 22px 36px -26px rgba(10,10,10,.6)}}' +
    '.ez{opacity:0;transform:translateY(1rem)}' +
    '.ez.in{opacity:1;transform:none;transition:opacity .5s ease-out var(--wait,0ms),transform .5s cubic-bezier(.2,.8,.2,1) var(--wait,0ms)}' +
    '}@media print{.ez{opacity:1;transform:none}}';
  d.head.appendChild(css);

  // The links across the top are hidden on phones, so they go in a menu there.
  if (nav && nav.children.length) {
    var menu = d.createElement('details'), tel = bar.querySelector('.tel');
    menu.className = 'menu';
    menu.innerHTML = '<summary aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg></summary><div></div>';
    [].forEach.call(nav.children, function (a) { menu.lastChild.appendChild(a.cloneNode(true)); });
    if (tel) { var call = tel.cloneNode(true); call.className = ''; call.textContent = 'Call ' + tel.textContent; menu.lastChild.appendChild(call); }
    bar.querySelector('.bar-in').appendChild(menu);
    d.addEventListener('click', function (e) { if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false; });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstChild.focus(); } });
  }

  // The home page has its own, larger set of movements.
  if (/(^| )js( |$)/.test(root.className)) return;

  if (bar) {
    var lift = function () { bar.classList.toggle('moved', scrollY > 8); };
    addEventListener('scroll', lift, { passive: true }); lift();
  }
  if (still || !('IntersectionObserver' in window)) return;

  // Only things still below the screen are hidden first, so nothing a visitor can already see blinks.
  var list = [].filter.call(d.querySelectorAll('.sec .head > *, .try-h, .live, .feat li, .cards li, .steps li, .plan, .faq details, .short, .scroll, .note, .lead-form, .pay'), function (el) {
    return el.getBoundingClientRect().top > innerHeight;
  });
  var io = new IntersectionObserver(function (es) {
    var n = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target, wait = Math.min(n++, 5) * 60;
      io.unobserve(el);
      el.style.setProperty('--wait', wait + 'ms'); el.classList.add('in');
      setTimeout(function () { el.classList.remove('ez', 'in'); el.style.removeProperty('--wait'); }, wait + 600);
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  list.forEach(function (el) { el.classList.add('ez'); io.observe(el); });
})(document);
