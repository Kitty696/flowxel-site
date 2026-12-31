"""The facts page (/facts): who Flowxel is, what it does and what it costs, in plain lines that people and AI assistants can quote.

Written by build.py, together with the trade pages:  python3 tools/trade-pages/build.py
Prices come from pricing.html and the "not switched on yet" notes from services.py, so those stay right by themselves.
Everything else is typed below. When you have checked it all again, change CHECKED. Don't change the date without checking.
Only put something here if it is true today and a stranger could check it.
"""
import services

PATH = '/facts'
CHECKED = '29 December 2026'
CHECKED_ISO = '2026-12-29'


def write(b):
    """b is build.py, which has the header, footer, prices and page furniture."""
    E = b.E
    sms, ai, profile, seo = b.price('sms'), b.price('ai'), b.price('profile'), b.price('seo')
    waiting = [s['name'] for s in services.SERVICES if s['status'] and 'Not switched on yet' in s['status']]
    chatbot = next(s for s in services.SERVICES if s['path'] == '/website-chatbot')

    company = [
        ('Name', 'Flowxel', ''),
        ('Legal name', 'Floxel Pty Ltd, trading as Flowxel. The company name has no "w".', ''),
        ('ABN', '17 681 329 760. Active and registered for GST since 7 October 2024.', '<a href="https://abr.business.gov.au/ABN/View?abn=17681329760">Check it on ABN Lookup</a>'),
        ('Run by', 'Evan Misra, Managing Director', ''),
        ('Based in', 'Sydney, Australia: Level 21, 207 Kent Street, Sydney NSW 2000', ''),
        ('Phone', '0473 953 853 (from overseas, +61 473 953 853)', ''),
        ('Email', 'team@flowxel.com', ''),
        ('Website', 'flowxel.com', ''),
    ]
    work = [
        ('What Flowxel does', 'Builds websites for tradies and local businesses, and runs the local marketing that gets them found.', '<a href="/services">Services</a>'),
        ('Who it is for', f'Tradies and other local businesses that run on phone calls and enquiries. There are sample sites for {len(b.TRADES)} types of business.', f'<a href="{b.HUB}">Websites by trade</a>'),
        ('What is different', "You see a working demo with your own business details before you pay. If you don't want it, there is nothing to pay.", '<a href="/">Home page</a>'),
        ('Local marketing', 'Google Business Profile setup, local SEO and Google Ads management.', '<a href="/local-seo">Local SEO</a>'),
        ('Taking first customers', 'An AI chatbot that answers questions on a customer\'s own website.', f'<a href="{chatbot["path"]}">{E(chatbot["name"])}</a>'),
    ]
    if waiting:
        work.append(('Not switched on yet', ' and '.join(waiting) + '.', '<a href="/services">Services</a>'))
    money = [
        ('Website', f'{b.SITE_PRICE}, half when you order and half when it goes live', ''),
        ('Website and Google setup', f'{b.GOOGLE_PRICE}, half when you order and half when it goes live', ''),
        ('Website care, with hosting', f'{b.HOST_PRICE} a month', ''),
        ('SMS text-back', f'{sms} a month, added to website care', ''),
        ('AI receptionist, with SMS text-back', f'{ai} a month, added to website care', ''),
        ('Google profile management', f'{profile} a month, added to website care', ''),
        ('SEO tracking', f'{seo} a month, added to website care', ''),
        ('Google Ads management and website chatbot', 'Quoted in writing first', ''),
        ('Cancelling', 'Any time, with no cancellation fee. The plan runs to the end of the month already paid for.', '<a href="/terms">Terms</a>'),
        ('Domain name', "Registered in the customer's name. It stays theirs if they leave.", '<a href="/terms">Terms</a>'),
    ]

    def rows(facts):
        return ''.join(f'<div><dt>{E(k)}</dt><dd>{E(v)}{" " + src if src else ""}</dd></div>' for k, v, src in facts)

    name = 'Flowxel facts: who we are, what we do and what it costs'
    desc = f'Checked facts about Flowxel: the company behind it, who runs it, what it builds for Australian tradies, and current prices. Last checked {CHECKED}.'
    url = b.SITE + PATH
    about = {'@context': 'https://schema.org', '@type': 'AboutPage', 'name': name, 'url': url, 'dateModified': CHECKED_ISO,
             'mainEntity': {'@id': b.SITE + '/#organization'}}
    (b.ROOT / f'{PATH[1:]}.html').write_text(b.head(name, desc, url, '/img/share.jpg', b.crumbs(('Home', '/'), ('Facts', PATH)), about) + f'''<style>
.facts-list {{ margin: 0; }}
.facts-list div {{ display: grid; gap: 0.2rem 2rem; padding: 1rem 0; border-top: 1px solid var(--rule); }}
.facts-list dt {{ font-weight: 600; }}
.facts-list dd {{ margin: 0; max-width: 40rem; overflow-wrap: anywhere; }}
@media (min-width: 48rem) {{ .facts-list div {{ grid-template-columns: 17rem minmax(0, 1fr); }} }}
</style>
<body>
{b.HEADER}
<main class="trade" id="main" tabindex="-1">
  <section class="hero">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / Facts</p>
      <h1>The facts about Flowxel.</h1>
      <p class="lead">Flowxel builds websites for Australian tradies and local businesses. It is run by Evan Misra in Sydney. You see a working demo before you pay, and a website costs {b.SITE_PRICE} once, including GST.</p>
      <p class="fine end">Last checked <time datetime="{CHECKED_ISO}">{CHECKED}</time>. Something wrong? Email <a href="mailto:team@flowxel.com">team@flowxel.com</a> and we'll fix it.</p>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap"><div class="head"><h2>The company.</h2></div><dl class="facts-list">{rows(company)}</dl></div>
  </section>
  <section class="sec">
    <div class="wrap"><div class="head"><h2>What it does.</h2></div><dl class="facts-list">{rows(work)}</dl></div>
  </section>
  <section class="sec alt">
    <div class="wrap"><div class="head"><h2>What it costs in Australia.</h2><p class="sub">Australian dollars, including GST. <a href="/pricing">See what each price includes</a>, or the prices for the <a href="/pricing/uk">United Kingdom</a> and the <a href="/pricing/us">United States</a>.</p></div><dl class="facts-list">{rows(money)}</dl></div>
  </section>
  <section class="sec">
    <div class="wrap"><div class="head"><h2>What Flowxel does not claim.</h2></div>
      <ul class="feat"><li><h3>No promised ranking</h3><p>Flowxel does not promise a position on Google, a recommendation from ChatGPT or a set number of enquiries.</p></li><li><h3>Samples are samples</h3><p>The trade sample sites use made-up business names and computer-generated photos. They are not client websites.</p></li></ul>
    </div>
  </section>
</main>
{b.FOOTER}
<script src="/chat.js" defer></script>
</body>
</html>
''', encoding='utf-8')
    return [PATH]
