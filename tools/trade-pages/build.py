"""Writes the "Websites for <trade>" pages and sitemap.xml.

Run from the repo root:  python3 tools/trade-pages/build.py
Styles, header, footer and prices are read from pricing.html, so change them there and run this again.
Words for each trade are in trades.py, next to this file.
"""
import html, json, re
from pathlib import Path
from trades import TRADES

ROOT = Path(__file__).resolve().parents[2]
SITE = 'https://flowxel.com'
PRICING = (ROOT / 'pricing.html').read_text(encoding='utf-8')
E = lambda s: html.escape(s, quote=True)


def grab(pattern, what):
    m = re.search(pattern, PRICING, re.S)
    if not m:
        raise SystemExit(f'pricing.html has changed: could not find {what}')
    return m.group(1)


STYLE = grab(r'(<style>\n@font-face.*?</style>)', 'the main styles')
HEADER = grab(r'(<header class="bar">.*?</header>)', 'the header')
FOOTER = grab(r'(<footer>.*?</footer>)', 'the footer')
ANALYTICS = grab(r'(<script defer src="https://analytics[^>]*></script>)', 'the visitor stats tag')


def price(plan):
    return grab(r'<h3>' + re.escape(plan) + r'</h3>.*?<div class="price inc">(\$[\d,]+) ', f'the price of {plan}')


SITE_PRICE, GOOGLE_PRICE, HOST_PRICE = price('Comprehensive website'), price('Website and Google setup'), price('Hosting')

EXTRA = '''<style>
/* The home page leaves room for icons here. These lists have none. */
.feat li, .feat li:hover { padding-left: 0; }
.crumb { font-size: 0.9375rem; color: var(--mute); margin-bottom: 1.4rem; }
.trade h1 { font-size: clamp(2.3rem, 5vw, 3.9rem); max-width: 48rem; }
.trade .lead { max-width: 40rem; }
.cols { display: grid; gap: 2rem 4rem; align-items: center; }
.shotbox { display: block; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--paper); }
.shotbox img { display: block; width: 100%; height: auto; }
.more { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.75rem 2rem; }
.end { margin-top: 1.6rem; }
@media (min-width: 60rem) { .cols { grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); } }
@media (max-width: 52rem) { footer { padding-bottom: 2.5rem; } }
</style>'''


def slug(t):
    return f"websites-for-{t['plural'].replace(' ', '-')}"


def ld(data):
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace('<', '\\u003c') + '</script>'


def page(t):
    url = f'{SITE}/{slug(t)}'
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': f"Websites for {t['plural']}", 'item': url}]}
    service = {'@context': 'https://schema.org', '@type': 'Service', 'name': f"Websites for {t['plural']}", 'url': url,
               'description': t['desc'], 'serviceType': 'Website design', 'areaServed': {'@type': 'Country', 'name': 'Australia'},
               'provider': {'@type': 'Organization', 'name': 'Flowxel', 'url': SITE + '/'}}
    needs = ''.join(f'<li><h3>{E(h)}</h3><p>{E(p)}</p></li>' for h, p in t['needs'])
    pages = ''.join(f'<li><h3>{E(h)}</h3><p>{E(p)}</p></li>' for h, p in t['pages'])
    faq = ''.join(f'<details><summary>{E(q)}</summary><p>{E(a)}</p></details>' for q, a in t['faq'])
    others = ''.join(f'<li><a href="/{slug(o)}">Websites for {E(o["plural"])}</a></li>' for o in TRADES if o is not t)
    return f'''<!doctype html>
<html lang="en-AU">
<!-- Written by tools/trade-pages/build.py. Change the words there, not here. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(t['title'])}</title>
<meta name="description" content="{E(t['desc'])}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
{STYLE}
{EXTRA}
{ld(crumbs)}
{ld(service)}
{ANALYTICS}
</head>
<body>
{HEADER}
<main class="trade">
  <section class="hero">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / Websites for {E(t['plural'])}</p>
      <h1>{E(t['h1'])}</h1>
      <p class="lead">{E(t['lead'])}</p>
      <div class="cta"><a class="btn" href="/#demo">Get my free demo</a><a class="tel" href="tel:+61473953853">or call 0473 953 853</a></div>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap cols">
      <div><h2>{E(t['sample_h'])}</h2><p class="sub">{E(t['sample_p'])}</p><p class="end"><a class="btn plain" href="/demo/{t['demo']}/">Open the sample site</a></p><p class="fine end">A sample with a made-up business name and computer-generated photos. Not a client website.</p></div>
      <a class="shotbox" href="/demo/{t['demo']}/"><img src="/img/showcase/{t['shot']}.webp" width="1120" height="700" alt="Sample {E(t['noun'])} website made by Flowxel" loading="lazy"></a>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>{E(t['needs_h'])}</h2></div>
      <ul class="feat">{needs}</ul>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>A page for each job you want.</h2><p class="sub">{E(t['pages_p'])}</p></div>
      <ul class="feat">{pages}</ul>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>What it costs.</h2><p class="sub">The website is {SITE_PRICE} once, or {GOOGLE_PRICE} with your Google Business Profile set up too. Hosting starts at {HOST_PRICE} a month and you can cancel any time. Prices include GST.</p></div>
      <a class="btn plain" href="/pricing">See everything that's included</a>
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
      <div class="head"><h2>See yours before you pay.</h2><p class="sub">Tell us your business name, what you do and where you work. We build a working demo with your details. If you don't want it, there is nothing to pay.</p><p class="end"><a class="btn" href="/#demo">Get my free demo</a></p></div>
      <ul class="more">{others}</ul>
    </div>
  </section>
</main>
{FOOTER}
</body>
</html>
'''


def main():
    for t in TRADES:
        (ROOT / f'{slug(t)}.html').write_text(page(t), encoding='utf-8')
    paths = ['/', '/pricing', '/pricing/uk', '/pricing/us'] + ['/' + slug(t) for t in TRADES] + ['/privacy', '/terms', '/sms-terms']
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + ''.join(f'  <url><loc>{SITE}{p}</loc></url>\n' for p in paths) + '</urlset>\n', encoding='utf-8')
    print(f'Wrote {len(TRADES)} trade pages and a sitemap of {len(paths)} pages.')


if __name__ == '__main__':
    main()
