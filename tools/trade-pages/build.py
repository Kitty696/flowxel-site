"""Writes the "Websites for <trade>" pages, the list of all trades and sitemap.xml.

Run from the repo root:  python3 tools/trade-pages/build.py
Styles, header, footer and prices are read from pricing.html, so change them there and run this again.
Words for each trade are in words.txt, next to this file. The service pages (local SEO, AI receptionist and so on) are in services.py. The facts page is in facts.py. The charge-out rate calculator is in rate.py.
Examples, how it works, about, contact, advice and page not found are in more.py.
It also points the home page list of sample sites at these pages.
"""
import html, json, re, sys
from pathlib import Path

import facts
import more
import rate
import services

ROOT = Path(__file__).resolve().parents[2]
SITE = 'https://flowxel.com'
HUB = '/websites-for-tradies'
PRICING = (ROOT / 'pricing.html').read_text(encoding='utf-8')
E = lambda s: html.escape(s, quote=True)
KEYS = ['desc', 'h1', 'lead', 'try', 'needs', 'pages']


def read_words():
    trades = []
    for n, line in enumerate((Path(__file__).parent / 'words.txt').read_text(encoding='utf-8').splitlines(), 1):
        if not line.strip() or line.startswith('#'):
            continue
        try:
            if line[0] == '[':
                plural, rest = re.match(r'\[(.+?)\] (.+)', line).groups()
                t = dict(re.findall(r'(\w+)=(.+?)(?= \w+=|$)', rest), plural=plural, points=[], jobs=[], faq=[])
                trades.append(t)
            elif line[:2] == '- ':
                t['points'].append(line[2:].split(': ', 1))
            elif line[:2] == '* ':
                t['jobs'].append(line[2:].split(': ', 1))
            elif line[:2] == '? ':
                t['faq'].append(line[2:].split(' = ', 1))
            else:
                key, value = line.split(': ', 1)
                t[KEYS[KEYS.index(key)]] = value
            if any(len(x) != 2 for x in t['points'] + t['jobs'] + t['faq']):
                raise ValueError
        except (ValueError, AttributeError):
            raise SystemExit(f'words.txt line {n} is not laid out like the others: {line[:60]}')
    for t in trades:
        gone = [k for k in KEYS + ['demo', 'shot', 'noun', 'link'] if k not in t]
        if gone or not (ROOT / 'demo' / t['demo'] / 'index.html').exists():
            raise SystemExit(f"words.txt, {t['plural']}: missing {gone or 'the sample site'}")
    return trades


TRADES = read_words()
BY_NAME = sorted(TRADES, key=lambda t: (t['link'] == 'Local business', t['link'].lower()))


def grab(pattern, what):
    m = re.search(pattern, PRICING, re.S)
    if not m:
        raise SystemExit(f'pricing.html has changed: could not find {what}')
    return m.group(1)


STYLE = grab(r'(<style>\n@font-face.*?</style>)', 'the main styles')
# Starts with a link that lets keyboard users jump past the menu.
HEADER = '<a class="skip" href="#main">Skip to content</a>\n' + grab(r'(<header class="bar">.*?</header>)', 'the header')
NAV = '<nav aria-label="Main"><a href="/websites-for-tradies">Websites by trade</a><a href="/services">Services</a><a href="/examples">Examples</a><a href="/pricing">Pricing</a></nav>'
HEADER, found = re.subn(r'<nav aria-label="Main">.*?</nav>', NAV, HEADER, flags=re.S)
if found != 1:
    raise SystemExit('pricing.html has changed: could not find the menu')
FOOTER = grab(r'(<footer>.*?</footer>)', 'the footer')
# Ad measurement, visitor stats, and the phone menu and movement (site.js), as on the home page.
ANALYTICS = grab(r'(<script src="/measure.js"></script>\n<script defer src="https://analytics[^>]*></script>\n<script defer src="/site.js"></script>)', 'the measurement, visitor stats and site.js tags')


def price(plan):
    return grab(r'<h3>' + re.escape(plan) + r'</h3>.*?<div class="price inc">(\$[\d,]+) ', f'the price of {plan}')


SITE_PRICE, GOOGLE_PRICE, HOST_PRICE = price('Comprehensive website'), price('Website and Google setup'), price('Hosting')

EXTRA = '''<style>
/* The home page leaves room for icons here. These lists have none. */
.feat li, .feat li:hover { padding-left: 0; }
.crumb { font-size: 0.9375rem; color: var(--mute); margin-bottom: 1.4rem; }
.trade h1 { font-size: clamp(2.3rem, 5vw, 3.9rem); max-width: 48rem; }
.trade .lead { max-width: 40rem; }
.try-h { display: grid; gap: 1.2rem 3rem; align-items: end; margin-bottom: 1.6rem; }
.size { display: none; border: 1px solid var(--rule); border-radius: 9px; padding: 3px; width: max-content; }
.size button { font: inherit; font-size: 0.9375rem; padding: 0.45rem 1rem; border: 0; border-radius: 7px; background: none; color: var(--mute); cursor: pointer; }
.size button[aria-pressed="true"] { background: var(--ink); color: #fff; }
.live { position: relative; height: min(46rem, 78vh); margin: 0 auto; border: 1px solid var(--rule); border-radius: 12px; overflow: hidden; background: #111; transition: max-width 0.3s; }
.live.phone { max-width: 25rem; }
.live img, .live iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.live img { object-fit: cover; }
.live iframe { background: #111; opacity: 0; transition: opacity 0.4s; }
.live.ready iframe { opacity: 1; }
.live .go { position: absolute; inset: 0; width: 100%; border: 0; padding: 0 0 1.6rem; background: none; display: flex; align-items: flex-end; justify-content: center; cursor: pointer; font: inherit; }
.live .go span { background: #fff; color: #111; font-weight: 500; padding: 0.8rem 1.4rem; border-radius: 9px; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35); }
.live .go:focus-visible { outline: 3px solid var(--indigo); outline-offset: -6px; }
.live.on .go { display: none; }
.under { display: flex; flex-wrap: wrap; gap: 0.5rem 2rem; justify-content: space-between; margin-top: 1rem; }
.under .fine { margin: 0; }
.cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); gap: 2rem 1.6rem; }
.cards a { display: block; text-decoration: none; font-weight: 500; }
.cards img { display: block; width: 100%; height: auto; border-radius: 10px; margin-bottom: 0.7rem; }
.cards a:hover span { text-decoration: underline; }
.more { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.75rem 2rem; }
.end { margin-top: 1.6rem; }
.note { max-width: 40rem; margin-top: 1.6rem; padding: 0.9rem 1.1rem; background: var(--paper); border: 1px solid var(--line); border-radius: var(--r); }
.feat h2 { font-size: 1.25rem; line-height: 1.2; letter-spacing: -0.015em; }
/* The home page's colour wash would sit on top of the words and the button here. */
.trade .hero::before, .trade .hero::after { display: none; }
@media (min-width: 60rem) { .try-h { grid-template-columns: minmax(0, 1fr) auto; } .size { display: flex; } }
@media (max-width: 40rem) { .live { height: 74vh; height: 74svh; } }
@media (max-width: 52rem) { footer { padding-bottom: 2.5rem; } }
</style>'''

# The sample site runs inside the page. Computers load it when it scrolls into view. Phones wait for a tap, to save data.
LIVE = '''<script>
(function () {
  var box = document.querySelector('.live'), frame = box.querySelector('iframe'), go = box.querySelector('.go'), wide = matchMedia('(min-width: 60rem)');
  function load() { if (!frame.src) frame.src = frame.getAttribute('data-src'); }
  function start() { load(); box.classList.add('on'); frame.removeAttribute('tabindex'); frame.focus(); }
  frame.addEventListener('load', function () {
    if (!frame.src) return;
    box.classList.add('ready');
    var doc = frame.contentDocument;
    if (!doc) return;
    // Hide the sample's own "make it yours" strip, which is for one business only.
    var css = doc.createElement('style');
    css.textContent = '.fx{display:none!important}';
    doc.head.appendChild(css);
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented) return;
      if (/^(tel|sms|mailto):/.test(a.getAttribute('href'))) { e.preventDefault(); return; } // made-up phone numbers
      if (a.origin !== location.origin || a.pathname.indexOf('/demo/') !== 0) { a.target = '_top'; return; }
      if (a.pathname === frame.contentWindow.location.pathname) return;
      e.preventDefault();
      frame.contentWindow.location.replace(a.href); // keeps the visitor's Back button for this page
    });
  });
  go.addEventListener('click', start);
  box.parentNode.querySelectorAll('.size button').forEach(function (b, i, all) {
    b.addEventListener('click', function () {
      all.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      box.classList.toggle('phone', b.value === 'phone');
      if (frame.src) { box.classList.remove('ready'); setTimeout(function () { frame.contentWindow.location.reload(); }, 320); }
    });
  });
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (seen) {
    if (seen[0].isIntersecting) { if (wide.matches && !(navigator.connection || {}).saveData) load(); }
    else { box.classList.remove('on'); frame.tabIndex = -1; }
  }, { threshold: 0.15 }).observe(box);
})();
</script>'''


# Trades that share customers. Each trade page links to the next few in its own group, so every page gets links from related ones.
GROUPS = [
    ['plumbers', 'electricians', 'air conditioning companies', 'solar installers', 'locksmiths', 'handymen'],
    ['builders', 'roofers', 'plasterers', 'painters', 'tilers', 'cabinet makers', 'flooring companies', 'glaziers', 'concreters', 'shed builders'],
    ['landscapers', 'paving contractors', 'fencing contractors', 'gardeners', 'arborists', 'pool companies', 'earthmoving companies'],
    ['cleaners', 'carpet cleaners', 'pressure cleaning companies', 'pest control companies', 'rubbish removal companies', 'removalists'],
    ['mechanics', 'car detailers', 'dog groomers', 'small businesses'],
]
if sorted(sum(GROUPS, [])) != sorted(t['plural'] for t in TRADES):
    raise SystemExit('build.py GROUPS and words.txt list different trades')

# The same link in different words, so 33 pages don't all repeat one phrase.
CHECKLIST = [('', 'what to put on a tradie website'), ('our ', 'website checklist for trade businesses'), ('a list of ', 'what customers look for on a trade website')]
COST = ['what a tradie website costs in Australia', 'how website quotes compare', 'questions to ask before you pay for a website']
LISTING = ['Google Business Profile set up', 'Google Maps listing set up', 'Google listing and local SEO set up']


def related(t):
    group = next(g for g in GROUPS if t['plural'] in g)
    i = group.index(t['plural'])
    names = (group[i + 1:] + group[:i])[:5]
    return [next(o for o in TRADES if o['plural'] == n) for n in names]


def slug(t):
    return f"websites-for-{t['plural'].replace(' ', '-')}"


def ld(data):
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace('<', '\\u003c') + '</script>'


def title(t):
    if t.get('title'):
        return t['title'] + ' | Flowxel'
    long = f"Website design for {t['plural']} in Australia | Flowxel"
    return long if len(long) <= 60 else f"Website design for {t['plural']} | Flowxel"


def head(name, desc, url, image, *data):
    return f'''<!doctype html>
<html lang="en-AU">
<!-- Written by tools/trade-pages/build.py. Change the words there, not here. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(name)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Flowxel">
<meta property="og:title" content="{E(name)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}{image}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
{STYLE}
{EXTRA}
{''.join(ld(d) + chr(10) for d in data)}{ANALYTICS}
</head>
'''


def crumbs(*steps):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(steps, 1)]}


# Trades where the law says a licence number has to be in advertising. Sources read 30 December 2026.
NSW_ADS = 'https://www.nsw.gov.au/business-and-economy/running-a-business/advertising-laws-and-your-business/building-trade-advertisements'
QLD_ADS = 'https://www.qbcc.qld.gov.au/running-your-business/advertising'
LICENCE = {
    'plumbers': ('plumbing, draining and gas fitting', True),
    'electricians': ('electrical wiring', False),
    'air conditioning companies': ('air conditioning and refrigeration', True),
    'builders': ('residential building work over $5,000', True),
}


def licence(t):
    if t['plural'] not in LICENCE:
        return ''
    work, qbcc = LICENCE[t['plural']]
    qld = f'<li><h3>Queensland</h3><p>If you hold a QBCC licence, <a href="{QLD_ADS}" rel="noopener">your advertising</a> has to show the name you are licensed under, say you are licensed under the QBCC Act and give your licensee number. The QBCC counts websites and Facebook pages as advertising.</p></li>' if qbcc else ''
    return f'''  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>Your licence number has to be on there.</h2><p class="sub">For {E(work)}, this can be the law, not only good manners. Send us your details and we put them on the site before it goes live.</p></div>
      <ul class="feat"><li><h3>New South Wales</h3><p>Licence holders must show their licence number <a href="{NSW_ADS}" rel="noopener">in all advertising</a>, and the government's list of advertising includes the internet.</p></li>{qld}<li><h3>Everywhere else</h3><p>Each state and territory has its own rules. Check with the regulator that issued your licence.</p></li></ul>
      <p class="fine end">Read on the government pages linked here on 30 December 2026. General information, not legal advice.</p>
    </div>
  </section>
'''


def page(t):
    url = f'{SITE}/{slug(t)}'
    service = {'@context': 'https://schema.org', '@type': 'Service', 'name': f"Websites for {t['plural']}", 'url': url,
               'description': t['desc'], 'serviceType': 'Website design', 'areaServed': {'@type': 'Country', 'name': 'Australia'},
               'provider': {'@type': 'Organization', 'name': 'Flowxel', 'url': SITE + '/'}}
    needs = ''.join(f'<li><h3>{E(h)}</h3><p>{E(p)}</p></li>' for h, p in t['points'])
    pages = ''.join(f'<li><h3>{E(h)}</h3><p>{E(p)}</p></li>' for h, p in t['jobs'])
    faq = ''.join(f'<details><summary>{E(q)}</summary><p>{E(a)}</p></details>' for q, a in t['faq'])
    i = TRADES.index(t)
    others = ''.join(f'<li><a href="/{slug(o)}">Websites for {E(o["plural"])}</a></li>' for o in related(t))
    # Phones see the sample's own opening photo until they tap, because the wide picture doesn't fit a tall screen.
    phone = re.search(r'srcset="(/demo/_/film/[^ "]+/m/f001\.webp)[ "]', (ROOT / 'demo' / t['demo'] / 'index.html').read_text(encoding='utf-8')).group(1)
    try_h, try_p = t['try'].split(' | ')
    return head(title(t), t['desc'], url, f"/img/showcase/{t['shot']}.webp", crumbs(('Home', '/'), ('Websites by trade', HUB), (f"Websites for {t['plural']}", '/' + slug(t))), service) + f'''<body>
{HEADER}
<main class="trade" id="main" tabindex="-1">
  <section class="hero">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / <a href="{HUB}">Websites by trade</a> / Websites for {E(t['plural'])}</p>
      <h1>{E(t['h1'])}</h1>
      <p class="lead">{E(t['lead'])}</p>
      <div class="cta"><a class="btn" href="/#demo">Get expert consultation</a><a class="tel" href="tel:+61473953853">or call 0473 953 853</a></div>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="try-h"><div><h2>{E(try_h)}</h2><p class="sub">{E(try_p)}</p></div>
      <div class="size" role="group" aria-label="Screen size"><button type="button" value="computer" aria-pressed="true">Computer</button><button type="button" value="phone" aria-pressed="false">Phone</button></div></div>
      <div class="live"><picture><source media="(max-width: 40rem)" srcset="{phone}"><img src="/img/showcase/{t['shot']}.webp" width="1120" height="700" alt="Sample {E(t['noun'])} website made by Flowxel" loading="lazy"></picture><iframe data-src="/demo/{t['demo']}/" title="Working sample {E(t['noun'])} website" tabindex="-1"></iframe><button class="go" type="button"><span>Try this website</span></button></div>
      <div class="under"><p class="fine">A sample with a made-up business name and computer-generated photos. Not a client website.</p><a href="/demo/{t['demo']}/">Open it full screen</a></div>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>{E(t['needs'])}</h2></div>
      <ul class="feat">{needs}</ul>
      <p class="end">Getting your details together? Here's {CHECKLIST[i % 3][0]}<a href="/advice/what-to-put-on-a-tradie-website">{CHECKLIST[i % 3][1]}</a>.</p>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>A page for each job you want.</h2><p class="sub">{E(t['pages'])}</p></div>
      <ul class="feat">{pages}</ul>
    </div>
  </section>
{licence(t)}  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>What it costs.</h2><p class="sub">The website is {SITE_PRICE} once, or {GOOGLE_PRICE} with your <a href="/local-seo">{LISTING[i % 3]}</a> too. Hosting starts at {HOST_PRICE} a month and you can cancel any time. Prices include GST.</p></div>
      <a class="btn plain" href="/pricing">See everything that's included</a>
      <p class="end">Comparing quotes? Read about <a href="/advice/tradie-website-cost">{COST[i % 3]}</a>, or see <a href="/how-it-works">how the free demo works</a>.</p>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap qa">
      <div class="head"><h2>Questions from {E(t['plural'])}.</h2><p class="sub">Something else? Call <a href="tel:+61473953853">0473 953 853</a> or email <a href="mailto:team@flowxel.com">team@flowxel.com</a>.</p></div>
      <div class="faq">{faq}</div>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>See yours before you pay.</h2><p class="sub">Tell us your business name, what you do and where you work. We build a working demo with your details. If you don't want it, there is nothing to pay.</p><p class="end"><a class="btn" href="/#demo">Get expert consultation</a></p></div>
      <ul class="more">{others}<li><a href="{HUB}">See every trade</a></li></ul>
    </div>
  </section>
</main>
{FOOTER}
{LIVE}
<script src="/chat.js" defer></script>
</body>
</html>
'''


def hub():
    name = 'Tradie website design: samples for 33 trades | Flowxel'
    desc = f'Websites for tradies and local businesses. Pick your trade from {len(TRADES)}, try a working sample site and see what yours could look like before you pay.'
    items = {'@context': 'https://schema.org', '@type': 'ItemList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': f"Websites for {t['plural']}", 'url': f'{SITE}/{slug(t)}'} for i, t in enumerate(BY_NAME, 1)]}
    cards = ''.join(f'''<li><a href="/{slug(t)}"><img src="/img/showcase/{t['shot']}.webp" width="1120" height="700" alt="" loading="lazy"><span>Websites for {E(t['plural'])}</span></a></li>''' for t in BY_NAME)
    return head(name, desc, SITE + HUB, '/img/showcase/builder.webp', crumbs(('Home', '/'), ('Websites by trade', HUB)), items) + f'''<body>
{HEADER}
<main class="trade" id="main" tabindex="-1">
  <section class="hero">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / Websites by trade</p>
      <h1>Tradie website design, sorted by trade.</h1>
      <p class="lead">A locksmith's customer is in a hurry. A builder's customer takes weeks. Pick your trade to see what we'd put on your site, and try a working sample.</p>
      <div class="cta"><a class="btn" href="/#demo">Get expert consultation</a><a class="tel" href="tel:+61473953853">or call 0473 953 853</a></div>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <ul class="cards">{cards}</ul>
      <p class="fine end">Sample sites with made-up business names and computer-generated photos. Not client websites.</p>
      <p class="end">Want to see finished sites? Here are three <a href="/examples">live websites we've built</a>. Not sure you need one? Read <a href="/advice/website-or-facebook-page">website or Facebook page</a>.</p>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>Not sure what to charge?</h2><p class="sub">Work out your hourly rate from your pay, costs and time off. It's free and there's no sign-up.</p><p class="end"><a class="btn plain" href="{rate.PATH}">Open the charge-out rate calculator</a></p></div>
    </div>
  </section>
</main>
{FOOTER}
<script src="/chat.js" defer></script>
</body>
</html>
'''


def link_home():
    # Every sample site on the home page leads to its trade's page, where it can be tried.
    path = ROOT / 'index.html'
    text = path.read_text(encoding='utf-8')
    arrow = '<span class="go"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>'
    cards = ''.join(f'''<a class="sample" href="/{slug(t)}"><span class="shot site"><img src="/img/showcase/{t['shot']}.webp" width="1120" height="700" alt="Sample {E(t['noun'])} website" loading="lazy"></span><span class="meta"><span><b>{E(t['link'])}</b></span>{arrow}</span></a>''' for t in BY_NAME)
    text, n = re.subn(r'<div class="samples all33">.*?</div>', lambda m: f'<div class="samples all33">{cards}</div>', text, flags=re.S)
    if n != 1:
        raise SystemExit('index.html has changed: could not find the sample sites')
    path.write_text(text, encoding='utf-8')


def main():
    for t in TRADES:
        (ROOT / f'{slug(t)}.html').write_text(page(t), encoding='utf-8')
    (ROOT / f'{HUB[1:]}.html').write_text(hub(), encoding='utf-8')
    link_home()
    service_paths = services.write(sys.modules[__name__])
    more_paths = more.write(sys.modules[__name__])
    fact_paths = facts.write(sys.modules[__name__])
    rate_paths = rate.write(sys.modules[__name__])
    paths = ['/', '/pricing', '/pricing/uk', '/pricing/us'] + service_paths + more_paths + fact_paths + rate_paths + [HUB] + ['/' + slug(t) for t in TRADES] + ['/privacy', '/terms', '/sms-terms']
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + ''.join(f'  <url><loc>{SITE}{p}</loc></url>\n' for p in paths) + '</urlset>\n', encoding='utf-8')
    print(f'Wrote {len(TRADES)} trade pages, {len(service_paths)} service pages, {len(more_paths)} other pages and a sitemap of {len(paths)} pages.')


if __name__ == '__main__':
    main()
