"""Flowxel's prices for Australia, the UK and the US, and the three price pages made from them.

/pricing, /pricing/uk and /pricing/us are separate pages. Each shows its own currency, words, phone number and questions.
Change a price or a word here, then run build.py. Every other page that shows an Australian price reads it from here.
The payment pages (pay.html, pay/uk.html, pay/us.html) and Stripe hold their own copies, so change those on the same day.
The styles, footer and Australian header stay in the .html files.
"""
import html
import re

ORDER = ['AU', 'US', 'UK']
PATHS = {'AU': '/pricing', 'US': '/pricing/us', 'UK': '/pricing/uk'}
NAMES = {'AU': 'Australia', 'US': 'United States', 'UK': 'United Kingdom'}

# Whole amounts in the country's own money. Australian prices include GST.
PRICES = {
    'AU': {'site': 1639, 'google': 1859, 'setup': 220, 'care': 88, 'sms': 66, 'ai': 110, 'profile': 176, 'seo': 66,
           'miss': 198, 'found': 308, 'all': 396, 'minutes': 100, 'extra': '44c'},
    'UK': {'site': 600, 'google': 700, 'setup': 100, 'care': 35, 'sms': 29, 'ai': 49, 'profile': 79, 'seo': 29,
           'miss': 84, 'found': 129, 'all': 169, 'minutes': 100, 'extra': '30p'},
    'US': {'site': 1500, 'google': 1700, 'setup': 200, 'care': 79, 'sms': 59, 'ai': 99, 'profile': 129, 'seo': 39,
           'miss': 169, 'found': 229, 'all': 309, 'minutes': 200, 'extra': '35c'},
}

WORDS = {
    'AU': {
        'title': 'Website prices for tradies and small business | Flowxel',
        'desc': 'Website prices for Australian tradies: one fee for the website, then a monthly plan with GST included. Add missed-call texts, an AI receptionist or Google help.',
        'h1': 'Website prices for tradies, all up front.',
        'tel': ('+61473953853', '0473 953 853'), 'sign': '$', 'pay': '/pay', 'places': 'your trade and town', 'town': 'Town or suburb',
        'trade': 'Plumber, sparky, cafe',
        'note': 'Prices are in Australian dollars and include GST.',
        'tax': ('Is GST included?', 'Yes. The large price on this page includes GST, and the smaller one shows it before GST. You get a tax invoice for each payment.'),
        'number': 'Yes. You turn on call forwarding for the calls you miss, and we give you the code to dial. A few plans, such as Vodafone prepaid, can’t forward calls, so we check yours first.',
        'texts': '',
    },
    'UK': {
        'title': 'Website prices for UK tradesmen and small business | Flowxel',
        'desc': 'Website prices for UK tradesmen in pounds: one fee for the website, then a monthly plan. Add missed-call texts, an AI receptionist or Google help.',
        'h1': 'Website prices for tradesmen, all up front.',
        'tel': ('+442045717439', '020 4571 7439'), 'sign': '£', 'pay': '/pay/uk', 'places': 'your trade and town', 'town': 'Town or city',
        'trade': 'Plumber, electrician, cafe',
        'note': 'Prices are in pounds sterling, and the price shown is the price you pay.',
        'tax': ('Is there anything to add for VAT?', 'We don’t add VAT to the price shown. Flowxel is run by an Australian company, so if your business is VAT registered, ask your accountant how to record it.'),
        'number': 'Yes. You turn on call forwarding for the calls you miss, and we give you the code to dial. Not every mobile plan can forward calls, so we check yours first.',
        'texts': '',
    },
    'US': {
        'title': 'Contractor website prices and monthly plans | Flowxel',
        'desc': 'Contractor website prices in US dollars: one fee for the website, then a monthly plan. Add missed-call texts, an AI receptionist or Google help.',
        'h1': 'Contractor website prices, all up front.',
        'tel': ('+16464753818', '(646) 475-3818'), 'sign': '$', 'pay': '/pay/us', 'places': 'your trade and city', 'town': 'City and state',
        'trade': 'Plumber, HVAC, roofer',
        'note': 'Prices are in US dollars, and the price shown is the price you pay.',
        'tax': ('Is sales tax added?', 'No. We don’t add sales tax to the price shown. Flowxel is run by an Australian company and charges you in US dollars.'),
        'number': 'Yes. You turn on call forwarding for the calls you miss, and we give you the code to dial. Not every phone plan can forward calls, so we check yours first.',
        'texts': 'US phone companies need your business registered before texts can go out, so that step comes first.',
    },
}

# The payment pages and their Stripe links charge the prices above. If a price changes here first, set this to False and no price page links to them.
PAY_ONLINE = True


# The chat assistant reads these pages and skips any line it has already seen, so every card names its own service.
def not_on(name):
    return f'{name}: not switched on yet. Ask for a start date before you pay.'


def first(name):
    return f'{name}: taking our first customers. We agree a start date before you pay.'


CSS = '''<style id="price-page">
.plans.pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.plan .wait { margin: 0 0 1.2rem; padding-top: 0.9rem; border-top: 1px solid var(--rule); font-size: 0.875rem; line-height: 1.45; color: var(--mute); }
.plan .ticks { flex-grow: 1; align-content: start; }
.exgst { font-size: 0.875rem; color: var(--mute); margin-top: 0.35rem; }
.care { display: grid; gap: 1.5rem 3rem; align-items: center; }
.care .ticks { margin: 0; }
.vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.save { display: inline-block; margin-top: 0.6rem; font-size: 0.9375rem; font-weight: 600; }
.lead-form select { width: 100%; font: 400 1.0625rem/1.4 var(--sans); color: var(--ink); background: #fff; border: 1px solid var(--line); border-radius: 6px; padding: 0.72rem 0.85rem; }
.lead-form select:focus { outline: 2px solid var(--indigo); outline-offset: 1px; border-color: var(--indigo); }
@media (min-width: 52rem) { .care { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); } }
@media (max-width: 52rem) { .plans.pair { grid-template-columns: 1fr; } footer { padding-bottom: 2.5rem; } }
</style>'''

SEND = '''<script>
(function () {
  // The same inbox as the form on the home page. The first line of the notes says which country it came from.
  var d = document, form = d.getElementById('lead'), want = form.elements.want, ENDPOINT = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-enquiry';
  [].forEach.call(d.querySelectorAll('[data-want]'), function (a) {
    a.addEventListener('click', function () { want.value = a.getAttribute('data-want'); });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var button = form.querySelector('button'), status = form.querySelector('.status'), data = new URLSearchParams(), f = form.elements, stop = null;
    ['name', 'phone', 'business', 'trade', 'town', 'website'].forEach(function (k) { data.append(k, f[k].value); });
    data.append('notes', ['Country: ' + form.getAttribute('data-country'), 'Interested in: ' + want.value, f.notes.value].join('\\n').trim());
    data.append('page', location.href);
    button.disabled = true; status.textContent = 'Sending…';
    var ctl = 'AbortController' in window ? new AbortController() : null;
    if (ctl) stop = setTimeout(function () { ctl.abort(); }, 15000);
    fetch(ENDPOINT, { method: 'POST', body: data, signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('refused');
        form.classList.add('sent'); status.textContent = "Got it. We'll get in touch to talk it through.";
        try { if (window.oaiq && !f.website.value) window.oaiq('measure', 'lead_created', { type: 'customer_action' }); } catch (err) {}
      })
      .catch(function () { button.disabled = false; status.innerHTML = 'That did not send. Please email <a href="mailto:team@flowxel.com">team@flowxel.com</a>.'; })
      .then(function () { if (stop) clearTimeout(stop); });
  });
})();
</script>'''


def money(country, amount):
    return f"{WORDS[country]['sign']}{amount:,}"


def au(key):
    """An Australian price for the other pages, such as $1,639."""
    return money('AU', PRICES['AU'][key])


def main(c):
    p, w = PRICES[c], WORDS[c]
    m = lambda key: money(c, p[key])
    tel, shown = w['tel']

    def amount(key, plus='', month=False, name=''):
        per = ' a month' if month else ''
        out = f'<div class="price">{plus}{m(key)}' + (f'<span>{per}</span>' if per else '') + (f'<span class="vh"> for {name}</span>' if name else '') + '</div>'
        if c == 'AU':
            assert p[key] % 11 == 0, f'{key} does not split into a whole price and GST'
            out += f'<p class="exgst">{plus}{money(c, p[key] * 10 // 11)} + GST{per}</p>'
        return out

    def card(kind, name, price, blurb, ticks, button, wait='', want=None, pay=''):
        items = ''.join(f'<li>{t}</li>' for t in ticks)
        return (f'<div class="plan"><p class="kind">{kind}</p><h3>{name}</h3>{price}<p class="blurb">{blurb}</p><ul class="ticks">{items}</ul>'
                + (f'<p class="wait">{wait}</p>' if wait else '')
                + f'<div class="plan-go"><a class="btn plain" href="#start" data-want="{want or name}">{button}</a>{pay}</div></div>')

    def pay(site):
        return f'<a class="pick" href="{w["pay"]}?website={site}">Pay online</a>' if PAY_ONLINE else ''

    def saving(key, *parts):
        gap = sum(p[k] for k in parts) - p[key]
        return f'<p class="save">Saves {money(c, gap)} a month</p>' if gap else ''

    site = card('One-off', 'Comprehensive website', amount('site'), 'A complete site for one business in one area.',
                ['Built for phones first', 'Call and text buttons', 'Quote request form', 'Your services, areas and photos', 'Live on your own domain'],
                'Start with a demo', want='Website', pay=pay('page'))
    google = card('One-off', 'Website and Google setup', amount('google'), 'The website, plus your listing on Google Maps.',
                  ['Everything in the comprehensive website', 'Google Business Profile set up or tidied', f'Local SEO for {w["places"]}'],
                  'Start with a demo', want='Website and Google setup', pay=pay('google'))
    ask = 'Ask about a start date'
    texts = f' {w["texts"]}' if w['texts'] else ''
    addons = ''.join([
        card('Add to website care', 'SMS text-back', amount('sms', '+', True, name='SMS text-back'), 'Every caller you miss gets a text straight away.',
             ['AI asks what they need and where they are', 'The job details are sent to you', 'Up to 40 missed calls a month'], ask, not_on('SMS text-back') + texts),
        card('Add to website care', 'AI receptionist', amount('ai', '+', True, name='AI receptionist'), 'An AI receptionist answers the calls you miss.',
             ['Picks up when you’re busy, driving or closed', 'Takes their details and the job, and texts them to you', 'SMS text-back included', f'{p["minutes"]} minutes of calls a month, then {p["extra"]} a minute'], ask, not_on('AI receptionist') + texts),
        card('Add to website care', 'Google profile management', amount('profile', '+', True, name='Google profile management'), 'Your Google Business Profile, kept fresh and correct.',
             ['One new post a month', 'Replies to your reviews, with your OK', 'Hours, services and details checked every month'], ask, first('Google profile management')),
        card('Add to website care', 'SEO tracking', amount('seo', '+', True, name='SEO tracking'), 'See where you show up when people search.',
             ['10 searches checked every month', '5 of them checked on Google Maps too', 'A one-page report in plain English'], ask, first('SEO tracking')),
    ])
    bundles = ''.join([
        card('Bundle', 'Never Miss a Job', amount('miss', month=True, name='Never Miss a Job') + saving('miss', 'care', 'ai'), 'Website care and the AI receptionist, with SMS text-back, for when you can’t get to the phone.',
             ['Website care', 'AI receptionist', 'SMS text-back'], ask, not_on('Never Miss a Job')),
        card('Bundle', 'Get Found', amount('found', month=True, name='Get Found') + saving('found', 'care', 'profile', 'seo'), 'Website care, Google profile management and SEO tracking, for when you want more people to find you.',
             ['Website care', 'Google profile management', 'SEO tracking', 'One page improved every month'], ask, first('Get Found')),
        card('Bundle', 'Everything', amount('all', month=True, name='Everything') + saving('all', 'care', 'ai', 'profile', 'seo'), 'Calls, texts, Google and your website, all looked after.',
             ['Everything in Never Miss a Job', 'Everything in Get Found'], ask, not_on('The phone part of Everything')),
    ])
    chatbot = 'A <a href="/website-chatbot">website chatbot</a> can be added too. Ask us for a quote and a start date. ' if c == 'AU' else ''
    faqs = [
        ('Do I have to take a monthly plan?', f'Yes, website care at {m("care")} a month. It pays for hosting, security and small changes. Everything else on this page is optional.'),
        ('Can I cancel?', 'Yes, at any time, with no cancellation fee. The plan runs to the end of the month you have paid for, then your site goes offline. Your domain stays yours.'),
        ('Do I keep my own phone number?', w['number']),
        ('What if I use more than the monthly limit?', f'Extra AI receptionist minutes are {p["extra"]} each. If you often miss more than 40 calls a month, tell us and we’ll quote for it before you start.'),
        ('Can you promise a spot at the top of Google?', 'No, and nobody honestly can. SEO tracking shows you where you are, and the monthly work gives you a better chance.'),
        ('I already have a website. Can I just add Google setup?', f'If we built your website, Google setup is {m("setup")} once. If someone else did, ask us and we’ll tell you what we can do.'),
        w['tax'],
    ]
    options = ''.join(f'<option>{o}</option>' for o in ['Not sure yet', 'Website', 'Website and Google setup', 'Website care', 'SMS text-back', 'AI receptionist',
                                                       'Google profile management', 'SEO tracking', 'Never Miss a Job', 'Get Found', 'Everything'])
    markets = ''.join(f'<span aria-current="page">{NAMES[k]}</span>' if k == c else f'<a href="{PATHS[k]}">{NAMES[k]}</a>' for k in ORDER)
    return f'''<main id="main" tabindex="-1">
  <section class="sec">
    <div class="wrap">
      <div class="payintro">
        <h1>{w['h1']}</h1>
        <p>One fee for the website, then a monthly plan. You see a working demo with your business name on it before you pay anything.</p>
        <nav class="markets" aria-label="Country">{markets}</nav>
      </div>
      <div class="plans pair" id="website">
        {site}
        {google}
      </div>
      <p class="pricenote">{w['note']} You pay half of the website fee when you order and half when your website goes live. Google Ads can be set up and managed as well, and we quote for that first.</p>
    </div>
  </section>
  <section class="sec alt" id="monthly">
    <div class="wrap">
      <div class="head"><h2>Every website needs looking after.</h2><p class="sub">So every website has a care plan. You pay monthly and can cancel any time.</p></div>
      <div class="care">
        <div><h3>Website care</h3>{amount('care', month=True, name='website care')}</div>
        <ul class="ticks"><li>We host your site and keep it secure</li><li>Two small changes a month, such as new prices, hours or photos</li><li>A monthly email with how many quote requests came in</li></ul>
      </div>
    </div>
  </section>
  <section class="sec" id="extras">
    <div class="wrap">
      <div class="head"><h2>Add only what you need.</h2><p class="sub">Each price is added to website care. Start with one and add more later.</p></div>
      <div class="plans pair">
        {addons}
      </div>
    </div>
  </section>
  <section class="sec alt" id="bundles">
    <div class="wrap">
      <div class="head"><h2>Or take them together.</h2><p class="sub">These are full monthly prices. Website care is already in them.</p></div>
      <div class="plans">
        {bundles}
      </div>
      <p class="pricenote">{chatbot}The website fee is separate.</p>
    </div>
  </section>
  <section class="sec" id="questions">
    <div class="wrap qa">
      <div class="head"><h2>Questions about price.</h2><p class="sub">Something else? Call <a href="tel:{tel}">{shown}</a> or email <a href="mailto:team@flowxel.com">team@flowxel.com</a>.</p></div>
      <div class="faq">{''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q, a in faqs)}</div>
    </div>
  </section>
  <section class="sec alt" id="start">
    <div class="wrap contact">
      <div>
        <h2>See your website first.</h2>
        <p class="sub">Tell us about your business and we’ll build you a working demo. If you don’t want it, there’s nothing to pay.</p>
        <a class="big" href="tel:{tel}">{shown}</a>
        <a class="mail" href="mailto:team@flowxel.com">team@flowxel.com</a>
      </div>
      <form id="lead" class="lead-form" data-country="{NAMES[c]}">
        <div class="two"><label>Your name<input name="name" autocomplete="name" required></label><label>Phone<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required></label></div>
        <label>Business name<input name="business" autocomplete="organization" required></label>
        <div class="two"><label>What you do<input name="trade" placeholder="{w['trade']}" required></label><label>{w['town']}<input name="town" autocomplete="address-level2" required></label></div>
        <label>What you’re interested in<select name="want">{options}</select></label>
        <label><span>Anything we should know <small>(optional)</small></span><textarea name="notes" maxlength="1500"></textarea></label>
        <div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <button class="btn" type="submit">Request my demo</button>
        <p class="status" role="status" aria-live="polite"></p>
        <p class="fine">By sending this you agree to us calling, emailing or texting you about your enquiry. Reply STOP to any text to opt out. Our <a href="/privacy">privacy policy</a> explains how we handle your details.</p>
      </form>
    </div>
  </section>
{SEND}
</main>'''


def swap(page, pattern, new, what, path):
    page, found = re.subn(pattern, lambda _: new, page, count=1, flags=re.S)
    if not found:
        raise SystemExit(f'{path} has changed: could not find {what}')
    return page


def write(root):
    E = lambda s: html.escape(s, quote=True)
    for c, path in PATHS.items():
        w, file = WORDS[c], root / f'{path[1:]}.html'
        page = file.read_text(encoding='utf-8')
        page = swap(page, r'<title>.*?</title>', f"<title>{E(w['title'])}</title>", 'the title', path)
        for tag, value in [('name="description"', w['desc']), ('property="og:title"', w['title']), ('property="og:description"', w['desc'])]:
            page = swap(page, rf'<meta {tag} content="[^"]*">', f'<meta {tag} content="{E(value)}">', tag, path)
        page = re.sub(r'<style id="price-page">.*?</style>\n', '', page, flags=re.S)
        page = page.replace('</head>', CSS + '\n</head>', 1)
        page = swap(page, r'<main[^>]*>.*?</main>', main(c), 'the main part', path)
        # Australia's header is copied onto every other page by build.py, so it is left alone.
        if c != 'AU':
            tel, shown = w['tel']
            page = swap(page, r'<nav aria-label="Main">.*?</nav>', '<nav aria-label="Main"><a href="#website">Website</a><a href="#monthly">Monthly plans</a><a href="#bundles">Bundles</a><a href="#questions">Questions</a></nav>', 'the menu', path)
            page = swap(page, r'<a class="tel" href="tel:[^"]*">[^<]*</a>', f'<a class="tel" href="tel:{tel}">{shown}</a>', 'the phone number', path)
            page = swap(page, r'<a class="btn" href="[^"]*">[^<]*</a>\n  </div>\n</header>', '<a class="btn" href="#start">See a free demo</a>\n  </div>\n</header>', 'the header button', path)
        file.write_text(page, encoding='utf-8')
