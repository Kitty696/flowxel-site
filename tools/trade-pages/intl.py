"""The UK and US pages: a home page for each country, trade pages, local SEO and a website cost guide.

Written by build.py, together with the Australian pages:  python3 tools/trade-pages/build.py
Trade words are in words-uk.txt and words-us.txt. The rest of the words are here. Prices come from pricing/uk.html and pricing/us.html.
Each page tells Google which country it is for, and points to the same page for the other countries (PAIRS).
SMS auto-reply and the AI receptionist can be chosen on the UK and US price and payment pages. These pages don't promote them until the phone setup is finished.
The Flowxel chat is left out too, because it answers with Australian prices.
"""
import re

UPDATED = '24 December 2026'

# The same page in each country: Australia, UK, US. Leave a country out with None. Google ignores these unless every page lists all the others.
PAIRS = [
    ('/', '/uk', '/us'),
    ('/pricing', '/pricing/uk', '/pricing/us'),
    ('/local-seo', '/uk/local-seo', '/us/local-seo'),
    ('/advice/tradie-website-cost', '/uk/tradesman-website-cost', '/us/contractor-website-cost'),
    ('/websites-for-plumbers', '/uk/websites-for-plumbers', '/us/websites-for-plumbers'),
    ('/websites-for-electricians', '/uk/websites-for-electricians', '/us/websites-for-electricians'),
    ('/websites-for-roofers', '/uk/websites-for-roofers', '/us/websites-for-roofers'),
    ('/websites-for-landscapers', '/uk/websites-for-landscapers', '/us/websites-for-landscapers'),
    ('/websites-for-builders', '/uk/websites-for-builders', '/us/websites-for-general-contractors'),
    ('/websites-for-painters', '/uk/websites-for-painters-and-decorators', '/us/websites-for-painters'),
    ('/websites-for-plasterers', '/uk/websites-for-plasterers', None),
    ('/websites-for-cabinet-makers', '/uk/websites-for-joiners-and-carpenters', None),
    ('/websites-for-air-conditioning-companies', None, '/us/websites-for-hvac-companies'),
    ('/websites-for-cleaners', None, '/us/websites-for-house-cleaners'),
]


def alternates(path):
    for row in PAIRS:
        if path in row:
            tags = [(lang, p) for lang, p in zip(('en-AU', 'en-GB', 'en-US'), row) if p] + [('x-default', row[0])]
            return ''.join(f'\n<link rel="alternate" hreflang="{lang}" href="https://flowxel.com{p}">' for lang, p in tags)
    return ''


UK = {
    'key': 'uk', 'lang': 'en-GB', 'country': 'United Kingdom', 'words': 'words-uk.txt', 'pricing': 'pricing/uk.html', 'sign': '£',
    'tel': '+442045717439', 'phone': '020 4571 7439', 'intl_phone': '+44 20 4571 7439',
    'cost': '/uk/tradesman-website-cost', 'by': 'Trades', 'cost_nav': 'Website cost',
    'home_title': 'Website design for tradesmen in the UK | Flowxel',
    'home_desc': 'Websites for UK tradesmen, trades and local businesses, priced in pounds. See a working demo with your business name on it before you pay anything.',
    'home_h1': 'Websites for tradesmen, seen before you pay.',
    'home_lead': "We build a working demo with your business name, trade and town on it. Look at it on your phone, then decide. If you don't want it, there's nothing to pay.",
    'trades_h': 'Pick your trade.',
    'trades_p': "A roofer's customer and a joiner's customer want different things. Each page has a working sample you can try.",
    'why_h': 'What your site is there to do.',
    'why': [
        ('Bring enquiries straight to you', 'Directories and lead sites put you next to other firms. On your own site the call, text or form comes to you alone.'),
        ('Back up a recommendation', 'People look you up after a neighbour passes on your number. Photos of your own jobs finish the conversation.'),
        ('Show you are a proper business', 'Registrations such as Gas Safe or NICEIC, insurance, and the company details a limited company has to display.'),
        ('Answer the usual questions', 'Where you work, what you do and how you quote, so the people who ring already know.'),
    ],
    'faq': [
        ('Where is Flowxel based?', "We're an Australian company, Floxel Pty Ltd, based in Sydney. Prices on our UK pages are in pounds, and you deal with us by phone, email and links to your demo. [Read about who runs it](/about)."),
        ('What do I get for the money?', 'A complete website with your services, areas and photos, call and text buttons, and a quote form, live on your own domain. [See UK prices](/pricing/uk).'),
        ('Do you do .co.uk addresses?', 'Yes. If you already have a domain we point it at the new site. If not, it is registered in your name and stays yours.'),
        ('Am I tied into a contract?', 'No. The monthly plan has no minimum term and no cancellation fee. If you stop, the site goes offline at the end of the month you have paid for, and you keep your domain.'),
        ('What if I change my mind?', 'Ask before the site goes live on your domain and we refund the website fee in full.'),
        ('Do you only work with trades?', 'No. Any local business that runs on calls and enquiries suits this. Trades are where we started.'),
    ],
    'quote': 'quote', 'town': 'Town or city', 'trade_ph': 'Roofer, electrician, cafe',
    'consent': 'By sending this you agree to us calling, emailing or texting you about your demo. Reply STOP to any text to opt out.',
    'near_h': 'Before it goes live, check these.',
    'near': [
        ('Company details', 'A limited company has to show its registered name, company number, registered office and where in the UK it is registered on its website. That is [set by law](https://www.legislation.gov.uk/uksi/2015/17/part/6). Sole traders are not covered by that rule. Send us the details and we put them in the footer.'),
        ('Registrations and memberships', 'We only show schemes you belong to today, with your number where there is one.'),
        ('VAT', 'If you show prices, tell us whether they include VAT so the page can say so.'),
    ],
}

US = {
    'key': 'us', 'lang': 'en-US', 'country': 'United States', 'words': 'words-us.txt', 'pricing': 'pricing/us.html', 'sign': '$',
    'tel': '+16464753818', 'phone': '(646) 475-3818', 'intl_phone': '+1 646 475 3818',
    'cost': '/us/contractor-website-cost', 'by': 'Trades', 'cost_nav': 'Website cost',
    'home_title': 'Contractor website design for US trades | Flowxel',
    'home_desc': 'Contractor website design for US trades and local businesses, at a flat price in dollars. See a working demo with your business name before you pay.',
    'home_h1': 'Contractor websites you can see before you pay.',
    'home_lead': "Tell us your business name, trade and city. We build a working demo with your details on it and send you the link. If you don't want it, you owe nothing.",
    'trades_h': 'Find your trade.',
    'trades_p': "A homeowner with no AC and a homeowner planning a new kitchen don't shop the same way. Try a working sample for your kind of work.",
    'why_h': 'What a contractor website should do.',
    'why': [
        ('Get you the call', 'A number people can tap and a short estimate form on every page. The lead goes to you and nobody else.'),
        ('Prove you are licensed', 'Your license number and insurance where people look for them. Some states require the number in your advertising.'),
        ('Show local work', 'Your own projects, in towns your customers know, instead of stock photos.'),
        ('Rely less on paid leads', "Lead services can sell the same homeowner to several contractors. Your own site is one source you don't share."),
    ],
    'faq': [
        ('Where is Flowxel based?', "We're an Australian company, Floxel Pty Ltd, based in Sydney. Prices on our US pages are in US dollars, and you deal with us by phone, email and links to your demo. [Read about who runs it](/about)."),
        ("What's included?", 'A complete website with your services, service area and photos, call and text buttons, and an estimate form, live on your own domain. [See US prices](/pricing/us).'),
        ('Who owns the domain?', "You do. It's registered in your name. If you already have one, we point it at the new site."),
        ('Is there a contract?', 'The monthly plan has no minimum term and no cancellation fee. If you stop, the site goes offline at the end of the month you paid for, and you keep your domain.'),
        ('Can I get my money back?', 'Yes, if you ask before the site goes live on your domain. After that the website fee is not refundable, except where the law says otherwise.'),
        ('Do you only build for contractors?', 'No. Any local business that runs on calls and estimates is a good fit. The trades are where we started.'),
    ],
    'quote': 'estimate', 'town': 'City and state', 'trade_ph': 'Roofer, HVAC, house cleaner',
    'consent': 'By sending this you agree to us calling, emailing or texting you about your demo. Message and data rates may apply. Reply STOP to any text to opt out.',
    'near_h': 'Before it goes live, check these.',
    'near': [
        ('Your license number', 'California requires contractors to put it in [all advertising, websites included](https://www.cslb.ca.gov/Resources/GuidesAndPublications/AdvertisingGuidelines.pdf). Other states and cities set their own rules, so check yours.'),
        ('What you say about bonding', "California's guide also tells contractors not to advertise that they are bonded. If you work there, we leave it out."),
        ('Your service area', 'List the cities or counties you really cover. It saves you calls you have to turn down.'),
    ],
}

SEO = {
    'uk': {
        'title': 'SEO for tradesmen: local SEO in the UK | Flowxel',
        'desc': 'Local SEO for UK tradesmen: your Google Business Profile, service areas, website wording and honest reviews, set up once with your new website.',
        'h1': 'Local SEO for tradesmen, so your town can find you.',
        'lead': 'Search "electrician near me" and Google shows a map before it shows websites. Getting on that map takes a complete listing, a clear website and reviews from real customers.',
        'gets_h': 'What we set up.',
        'gets': [
            ('Your Google Business Profile', 'The right category, services, hours and photos. If you already have a listing, we tidy that one instead of making a second.'),
            ('Your areas', 'If you work from home, you can hide your address and list the towns you cover. Google allows up to [20 service areas](https://support.google.com/business/answer/9157481).'),
            ('A page for each main job', 'Boiler repairs and bathroom fitting are different searches, so they get different pages.'),
            ('Matching details', 'The same business name, number and hours on your website, Google and any directory you are in, such as Checkatrade or Yell.'),
        ],
        'do_h': 'What you can do yourself.',
        'do': [
            ('Ask every customer for a review', 'Send the link the day you finish. Ask everyone, not only the people you know are happy.'),
            ('Reply to the reviews you get', 'Two lines is enough. Future customers read the replies.'),
            ('Add a photo after a good job', 'Say what it was and which town it was in.'),
            ('Keep your hours right', 'Bank holidays catch people out every year.'),
        ],
        'faq': [
            ('Can you get me to the top of Google?', "No, and nobody can promise it. Google decides, and how close you are to the person searching is part of it. We make sure what you control is done properly."),
            ('Do I need a page for every town?', 'Only where you have something real to say, such as jobs you have done there. The same page copied with a new town name is the sort of thing Google filters out.'),
            ('How long before I see a difference?', 'Usually weeks to months. A complete listing tends to help sooner than a new page.'),
            ('Will it help with ChatGPT and other AI search?', "Nobody can guarantee that. Clear, matching details give those tools something correct to read."),
        ],
    },
    'us': {
        'title': 'Contractor SEO: local SEO for contractors | Flowxel',
        'desc': 'Local SEO for US contractors: Google Business Profile, service areas, service pages and honest reviews, set up along with your new website.',
        'h1': 'Local SEO for contractors who want calls from nearby.',
        'lead': 'When a homeowner searches "roofer near me," Google puts a map and a few businesses at the top. We get your listing, your website and your reviews ready to compete for those spots.',
        'gets_h': 'What we set up.',
        'gets': [
            ('Your Google Business Profile', "Category, services, hours and photos filled in. If you already have a profile, we clean that one up. You stay the owner."),
            ('Your service area', "Run the business from home? You can hide your address and list where you work. Google allows up to [20 service areas](https://support.google.com/business/answer/9157481)."),
            ('Service pages', 'One page for each job you want, such as roof replacement or drain cleaning, written the way homeowners search.'),
            ('Matching information', 'The same name, phone number and hours on your website, Google, Yelp, Angi or the BBB, wherever you are listed.'),
        ],
        'do_h': 'What you can do yourself.',
        'do': [
            ('Ask every customer for a review', "Text the link before you leave the driveway. Ask everyone, and never offer a discount for one."),
            ('Answer every review', 'Keep it short and polite, the bad ones especially.'),
            ('Post job photos', 'Add the city and what you did. A few real ones every month beat fifty at once.'),
            ('Update holiday hours', "A wrong \"open now\" costs you a customer's trust."),
        ],
        'faq': [
            ('Can you guarantee the first page?', "No, and be careful with anyone who does. Google decides the order, and distance from the searcher is part of it. We take care of the parts you control."),
            ('Should I have a page for every city?', "Only cities where you have real jobs or something useful to say. Copying one page and swapping the city name can work against you."),
            ('Is this the same as Google Ads?', 'No. Ads are paid placements that stop when you stop paying. Local SEO is the unpaid map and search results, and it takes longer.'),
            ('How long does it take?', 'Weeks to months in most cases. It depends on your area and how many others do what you do.'),
        ],
    },
}

COST = {
    'uk': {
        'title': 'Website cost UK: what tradesmen pay in 2026 | Flowxel',
        'desc': 'What UK tradesmen pay for a website in 2026, one-off and monthly, with first-year totals and the questions to ask before you say yes.',
        'h1': 'How much does a website cost for a tradesman?',
        'lead': "Some designers want a one-off fee. Others want so much a month for as long as you have the site. Here's how to compare the two.",
        'short': 'A December 2026 study of 20 UK designers found a middle starting price of £435 for a trade website, with a range of £100 to £1,250. Seven who charge monthly had a middle price of £49 a month. Ours is {site} once plus hosting from {host} a month.',
        'rows': [('[Whito price study](https://whito.co.uk/trades/website-design-prices-tradesmen-uk/), one-off', '£100 to £1,250, middle £435', 'A UK research publisher'),
                 ('Same study, pay monthly', '£24.99 to £197 a month, middle £49', 'A UK research publisher'),
                 ('Flowxel', '{site}, or {google} with Google setup', 'Us, so weigh that up too')],
        'note': "Those are starting prices, and the study added VAT where a designer's page said it was extra. Hosting was often charged on top.",
        'year_h': 'Work out the first two years',
        'year': 'Monthly deals look cheap at the start. At £49 a month you have paid £588 after one year and £1,176 after two. With us, a website and basic hosting comes to {y1} in the first year and {y2} over two.',
        'lead_h': 'Website or Checkatrade?',
        'lead_p': "They are not the same thing. A directory brings people who are comparing several trades at once, and you stop appearing when you stop paying. Your own site is where people land when they already have your name, and it can be found for your trade and town. Plenty of firms use both. If money is tight, look at what each enquiry cost you last year and start there.",
        'ask': ['Is VAT included?', 'What do I pay each month, and for how long am I tied in?', 'Is the .co.uk registered in my name?', 'If I leave, what do I keep?', 'Who writes the words?', 'What does a small change cost?', 'Can I see it before I pay?'],
        'ans': 'Our answers: the price shown is the price you pay; hosting, security and small changes, with no minimum term; yes; your domain, words and photos, but not the design, and the site goes offline when the plan ends; we do; small changes are included; yes.',
        'diy': "Website builders are cheaper if you have the evenings. A simple page you finish is better than a clever one you don't. If it has been on your list for a year already, pay someone.",
    },
    'us': {
        'title': 'How much does a contractor website cost? (2026) | Flowxel',
        'desc': 'What a contractor or small business website costs in the US in 2026: price ranges for freelancers and agencies, first-year totals and what to ask first.',
        'h1': 'How much does a contractor website cost?',
        'lead': "You can pay a few hundred dollars or more than ten thousand for a website that does the same job. Here's what's behind the gap.",
        'short': 'Published US guides put a freelancer at roughly $500 to $5,000 and up, and an agency at $3,000 to $15,000 and up. Ours is {site} once, plus hosting from {host} a month.',
        'rows': [('[Business.com](https://www.business.com/articles/how-much-does-building-a-website-cost/)', '$500 to $3,000 for a small business. Agencies $3,000 to over $10,000', 'A business advice publisher that earns commissions'),
                 ('[WP Engine](https://wpengine.com/blog/how-much-does-a-small-business-website-cost-in-2026/)', 'Freelancers $500 to $5,000+. Agencies $5,000 to $15,000+', 'A website hosting company'),
                 ('[WebFX](https://www.webfx.com/blog/web-design/website-costs/)', '$100 to $5,000 for a small business website', 'A marketing agency'),
                 ('Flowxel', '{site}, or {google} with Google setup', 'Us, so weigh that too')],
        'note': 'These guides cover small businesses in general, not contractors in particular, and none of them mentions sales tax.',
        'year_h': 'Look at the first year, not the build price',
        'year': 'Add the build and twelve monthly payments together, then compare. With us, a website and basic hosting comes to {y1} in the first year and {y2} over two years.',
        'lead_h': 'Website or lead service?',
        'lead_p': "A lead service gets you names fast, and you pay for each one or for the membership, often while other contractors get the same name. A website takes longer to earn its keep, but the calls are yours. If you use a lead service now, work out what one booked job really cost you last month. Then compare it with a year of your own site.",
        'ask': ['What is the total for the first year?', 'Is there a contract or a cancellation fee?', 'Is the domain registered in my name?', 'If I leave, what do I keep?', 'Who writes the copy?', 'What does a small change cost?', 'Can I see it before I pay?'],
        'ans': "Our answers: {y1} with basic hosting; no to both; yes; your domain, words and photos, but not the design, and the site goes offline when the plan ends; we do; small changes are included; yes.",
        'diy': "Website builders cost less if you have the time. A plain page you finish beats a fancy one you don't. If it's been on your list since last season, hand it off.",
    },
}

CSS = '''<style>
.places { font-size: 0.9375rem; color: var(--mute); margin-top: 1.4rem; }
.lead-form { scroll-margin-top: 6rem; }
.two-col { display: grid; gap: 3rem 4rem; }
@media (min-width: 60rem) { .two-col { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .two-col .feat { grid-template-columns: minmax(0, 1fr); } }
</style>'''

FORM_JS = '''<script>
(function () {
  // The same inbox as the form on the home page. The page address and the first line of the notes say which country it came from.
  var d = document, form = d.getElementById('lead'), ENDPOINT = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-enquiry';
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var button = form.querySelector('button'), status = form.querySelector('.status'), data = new URLSearchParams(), f = form.elements, stop = null;
    ['name', 'phone', 'business', 'trade', 'town', 'website'].forEach(function (k) { data.append(k, f[k].value); });
    data.append('notes', ('Country: ' + form.getAttribute('data-country') + '\\n' + f.notes.value).trim());
    data.append('page', location.href);
    button.disabled = true; status.textContent = 'Sending…';
    var ctl = 'AbortController' in window ? new AbortController() : null;
    if (ctl) stop = setTimeout(function () { ctl.abort(); }, 15000);
    fetch(ENDPOINT, { method: 'POST', body: data, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('refused'); form.classList.add('sent'); status.textContent = 'Got it. We will get in touch to confirm the details, then build your demo.'; })
      .catch(function () { button.disabled = false; status.innerHTML = 'That did not send. Please email <a href="mailto:team@flowxel.com">team@flowxel.com</a>.'; })
      .then(function () { if (stop) clearTimeout(stop); });
  });
})();
</script>'''


def write(b):
    E = b.E
    done = []

    def t(s):
        return re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', r'<a href="\2">\1</a>', E(s))

    def li(items):
        return ''.join(f'<li><h3>{t(h)}</h3><p>{t(p)}</p></li>' for h, p in items)

    def sec(inner, alt=False, at=''):
        return f'<section{at} class="sec{" alt" if alt else ""}"><div class="wrap">{inner}</div></section>'

    def h(title, sub=''):
        return f'<div class="head"><h2>{t(title)}</h2>' + (f'<p class="sub">{t(sub)}</p>' if sub else '') + '</div>'

    for c in (UK, US):
        base = '/' + c['key']
        priced = (b.ROOT / c['pricing']).read_text(encoding='utf-8')

        def price(plan):
            m = re.search(r'<h3>' + re.escape(plan) + r'</h3>.*?<div class="price[^"]*">(' + re.escape(c['sign']) + r'[\d,]+)', priced, re.S)
            if not m:
                raise SystemExit(f"{c['pricing']} has changed: could not find the price of {plan}")
            return m.group(1)

        P = {'site': price('Comprehensive website'), 'google': price('Website and Google setup'), 'host': price('Hosting')}
        num = lambda s: int(s[1:].replace(',', ''))
        P['y1'] = f"{c['sign']}{num(P['site']) + 12 * num(P['host']):,}"
        P['y2'] = f"{c['sign']}{num(P['site']) + 24 * num(P['host']):,}"
        fill = lambda s: re.sub(r'\{(\w+)\}', lambda m: P[m.group(1)], s)

        trades = b.read_words(c['words'])
        slug = lambda x: f"{base}/websites-for-{x['plural'].replace(' ', '-')}"
        name_of = lambda x: x['plural'].replace('hvac', 'HVAC')
        demo_link = base + '#demo'
        cta = f'<div class="cta"><a class="btn" href="{demo_link}">Get my free demo</a><a class="tel" href="tel:{c["tel"]}">or call {c["phone"]}</a></div>'

        nav = f'<nav aria-label="Main"><a href="{base}#trades">{c["by"]}</a><a href="{base}/local-seo">Local SEO</a><a href="{c["cost"]}">{c["cost_nav"]}</a><a href="/{c["pricing"][:-5]}">Pricing</a></nav>'
        header = re.sub(r'<nav aria-label="Main">.*?</nav>', lambda m: nav, b.HEADER, flags=re.S)
        header = header.replace('class="logo" href="/"', f'class="logo" href="{base}"').replace('href="/#demo"', f'href="{demo_link}"')
        header = re.sub(r'<a class="tel" href="[^"]*">[^<]*</a>', f'<a class="tel" href="tel:{c["tel"]}">{c["phone"]}</a>', header)
        links = [(base, 'Home'), (base + '#trades', 'Websites by trade'), (base + '/local-seo', 'Local SEO'), (c['cost'], 'What a website costs'), ('/' + c['pricing'][:-5], 'Pricing'),
                 ('/about', 'About'), ('/terms', 'Terms'), ('/privacy', 'Privacy'), ('/', 'Australia')] + [((US if c is UK else UK)['key'].join(['/', '']), (US if c is UK else UK)['country'])]
        mail = '<a href="mailto:team@flowxel.com">team@flowxel.com</a>'
        footer = b.FOOTER[:b.FOOTER.index(mail) + len(mail)] + ''.join(f'<a href="{u}">{n}</a>' for u, n in links) + '</div></footer>'
        for what, piece in (('header', header), ('footer', footer)):
            if '473953853' in piece or 'href="/#' in piece:
                raise SystemExit(f'pricing.html has changed: the {c["key"]} {what} still has Australian links')

        def shell(path, title, desc, crumb, h1, lead, body, image, data=(), after='', extra=''):
            url = b.SITE + path
            steps = [(c['country'], base)] + ([(crumb, path)] if path != base else [])
            trail = '' if path == base else f'<p class="crumb"><a href="{base}">{c["country"]}</a> / {E(crumb)}</p>'
            html = b.head(title, desc, url, image, b.crumbs(*steps), *data, lang=c['lang']).replace('build.py. Change the words there', 'intl.py. Change the words there').replace('</head>', extra + CSS + '\n</head>')
            html += f'<body>\n{header}\n<main class="trade">\n<section class="hero"><div class="wrap">{trail}<h1>{t(h1)}</h1><p class="lead">{t(lead)}</p>{cta}</div></section>\n{body}\n</main>\n{footer}\n{after}\n</body>\n</html>\n'
            file = b.ROOT / (path[1:] + '.html')
            file.parent.mkdir(exist_ok=True)
            file.write_text(html, encoding='utf-8')
            done.append(path)

        def service(name, path, desc, kind='Website design'):
            return {'@context': 'https://schema.org', '@type': 'Service', 'name': name, 'url': b.SITE + path, 'description': desc, 'serviceType': kind,
                    'areaServed': {'@type': 'Country', 'name': c['country']}, 'provider': {'@type': 'Organization', 'name': 'Flowxel', 'url': b.SITE + '/'}}

        def faq(title, items, alt=False):
            rows = ''.join(f'<details><summary>{t(q)}</summary><p>{t(a)}</p></details>' for q, a in items)
            return f'<section class="sec{" alt" if alt else ""}"><div class="wrap qa"><div class="head"><h2>{t(title)}</h2><p class="sub">Something else? Call <a href="tel:{c["tel"]}">{c["phone"]}</a> or email {mail}.</p></div><div class="faq">{rows}</div></div></section>'

        def close(alt=False):
            return sec(h('See yours before you pay.', "Your business name, your trade and your town, on a working demo. If you don't want it, there is nothing to pay.") + f'<a class="btn" href="{demo_link}">Get my free demo</a>', alt)

        img = lambda x: f"/img/showcase/{x['shot']}.webp"
        cards = '<ul class="cards">' + ''.join(f'<li><a href="{slug(x)}"><img src="{img(x)}" width="1120" height="700" alt="" loading="lazy"><span>{E(x["link"])}</span></a></li>' for x in trades) + '</ul>'
        fine = '<p class="fine end">Sample sites with made-up business names and computer-generated photos. Not client websites.</p>'
        pricing = '/' + c['pricing'][:-5]

        # ---------------------------------------------------------------- the country's home page
        form = f'''<div class="contact"><div><h2>Get your free demo.</h2><p class="sub">Tell us the basics. We get in touch to confirm the details, then build your demo and send you the link.</p><a class="big" href="tel:{c['tel']}">{c['phone']}</a><a class="mail" href="mailto:team@flowxel.com">team@flowxel.com</a></div>
<form id="lead" class="lead-form" data-country="{c['country']}">
<div class="two"><label>Your name<input name="name" autocomplete="name" required></label><label>Phone<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required></label></div>
<label>Business name<input name="business" autocomplete="organization" required></label>
<div class="two"><label>What you do<input name="trade" placeholder="{c['trade_ph']}"></label><label>{c['town']}<input name="town" autocomplete="address-level2"></label></div>
<label><span>Anything we should know <small>(optional)</small></span><textarea name="notes"></textarea></label>
<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
<button class="btn" type="submit">Request my demo</button><p class="status" role="status" aria-live="polite"></p>
<p class="fine">{c['consent']} Our <a href="/privacy">privacy policy</a> explains how we handle your details.</p></form></div>'''
        steps = [('Tell us the basics', 'Your business name, what you do and where you work.'),
                 ('Look at your demo', 'We send a link to a working page with your details on it. Open it on your phone.'),
                 ('Decide', f"Go ahead for {P['site']}, or {P['google']} with your Google Business Profile set up, plus hosting from {P['host']} a month."),
                 ('Go live', 'You send photos and check the wording. We put it on your own domain.')]
        shell(base, c['home_title'], c['home_desc'], '', c['home_h1'], c['home_lead'],
              sec(h(c['trades_h'], c['trades_p']) + cards + fine, True, ' id="trades"')
              + sec(h(c['why_h']) + f'<ul class="feat">{li(c["why"])}</ul>')
              + sec(h('How it works.') + f'<ol class="steps">{li(steps)}</ol>', True)
              + sec(h('What it costs.', f"The website is {P['site']} once, or {P['google']} with [Google setup and local SEO]({base}/local-seo). Hosting starts at {P['host']} a month and you can cancel any time.")
                    + f'<a class="btn plain" href="{pricing}">See every price</a><p class="end">Comparing? Read <a href="{c["cost"]}">what a {"tradesman" if c is UK else "contractor"} website costs</a> elsewhere.</p>')
              + sec(h(c['near_h']) + f'<ul class="feat">{li(c["near"])}</ul>', True)
              + faq('Questions people ask us.', c['faq'])
              + sec(form, True, ' id="demo"'),
              '/img/pages/share.jpg', [service(c['home_title'].split(' | ')[0], base, c['home_desc'])], FORM_JS)

        # ---------------------------------------------------------------- a page for each trade
        for i, x in enumerate(trades):
            path, who = slug(x), name_of(x)
            title = f"{x.get('title') or 'Website design for ' + who} | Flowxel"
            if c is UK and len(title) <= 50:
                title = title.replace(' | ', ' in the UK | ')
            phone = re.search(r'(/demo/_/film/[^ "]+/m/f001\.webp) 540w', (b.ROOT / 'demo' / x['demo'] / 'index.html').read_text(encoding='utf-8')).group(1)
            try_h, try_p = x['try'].split(' | ')
            near = [trades[(i + k) % len(trades)] for k in range(1, 5)]
            live = f'''<div class="try-h"><div><h2>{E(try_h)}</h2><p class="sub">{E(try_p)}</p></div>
<div class="size" role="group" aria-label="Screen size"><button type="button" value="computer" aria-pressed="true">Computer</button><button type="button" value="phone" aria-pressed="false">Phone</button></div></div>
<div class="live"><picture><source media="(max-width: 40rem)" srcset="{phone}"><img src="{img(x)}" width="1120" height="700" alt="Sample {E(x['noun'])} website made by Flowxel" loading="lazy"></picture><iframe data-src="/demo/{x['demo']}/" title="Working sample {E(x['noun'])} website" tabindex="-1"></iframe><button class="go" type="button"><span>Try this website</span></button></div>
<div class="under"><p class="fine">A sample with a made-up business name and computer-generated photos. Not a client website.</p><a href="/demo/{x['demo']}/">Open it full screen</a></div>'''
            shell(path, title, x['desc'], f"Websites for {who}", x['h1'], x['lead'],
                  sec(live, True)
                  + sec(h(x['needs']) + f'<ul class="feat">{li(x["points"])}</ul>')
                  + sec(h('A page for each job you want.', x['pages']) + f'<ul class="feat">{li(x["jobs"])}</ul>', True)
                  + sec(h('What it costs.', f"The website is {P['site']} once, or {P['google']} with your [Google Business Profile set up]({base}/local-seo). Hosting starts at {P['host']} a month and you can cancel any time.")
                        + f'<a class="btn plain" href="{pricing}">See everything that\'s included</a><p class="end">Got other quotes? See <a href="{c["cost"]}">{("what tradesmen pay for a website", "how website prices compare in the UK")[i % 2] if c is UK else ("what contractors pay for a website", "how US website prices compare")[i % 2]}</a>.</p>')
                  + faq(f'Questions from {who}.', x['faq'], True)
                  + sec(h('See yours before you pay.', f"Your business name and your town on a working demo. If you don't want it, there is nothing to pay.") + f'<p><a class="btn" href="{demo_link}">Get my free demo</a></p><ul class="more end">' + ''.join(f'<li><a href="{slug(o)}">Websites for {E(name_of(o))}</a></li>' for o in near) + f'<li><a href="{base}#trades">See every trade</a></li></ul>'),
                  img(x), [service(f'Websites for {who}', path, x['desc'])], b.LIVE)

        # ---------------------------------------------------------------- local SEO
        s = SEO[c['key']]
        path = base + '/local-seo'
        shell(path, s['title'], s['desc'], 'Local SEO', s['h1'], s['lead'],
              sec(h(s['gets_h'], 'This is done once, along with your new website.') + f'<ul class="feat">{li(s["gets"])}</ul>', True)
              + sec(h(s['do_h'], 'These cost nothing and nobody can do them better than you.') + f'<ul class="feat">{li(s["do"])}</ul>')
              + sec(h('What it costs.', f"The website with Google setup is {P['google']} once. A Google Business Profile is free from Google. What you pay us for is setting it up properly.") + f'<a class="btn plain" href="{pricing}">See every price</a>', True)
              + faq('Questions about local SEO.', s['faq'])
              + sec(h('See it on a real page.', 'Try a working sample for your trade and look at how each job gets its own page.') + '<ul class="more">' + ''.join(f'<li><a href="{slug(o)}">Websites for {E(name_of(o))}</a></li>' for o in trades) + '</ul>', True)
              + close(), '/img/pages/share.jpg', [service('Local SEO', path, s['desc'], 'Local SEO')])

        # ---------------------------------------------------------------- what a website costs
        s = COST[c['key']]
        rows = ''.join(f'<tr><td>{t(fill(x))}</td><td>{t(fill(y))}</td><td>{t(z)}</td></tr>' for x, y, z in s['rows'])
        article = {'@context': 'https://schema.org', '@type': 'Article', 'headline': s['h1'], 'description': s['desc'], 'datePublished': '2026-12-24', 'dateModified': '2026-12-24', 'inLanguage': c['lang'],
                   'mainEntityOfPage': b.SITE + c['cost'], 'author': {'@type': 'Organization', 'name': 'Flowxel', 'url': b.SITE + '/'}, 'publisher': {'@type': 'Organization', 'name': 'Flowxel', 'url': b.SITE + '/'}}
        body = f'''<div class="read"><div class="short"><p><b>The short answer.</b></p><p>{t(fill(s['short']))}</p></div>
<h2>What other people charge</h2><div class="scroll"><table><thead><tr><th>Source</th><th>Price</th><th>Who publishes it</th></tr></thead><tbody>{rows}</tbody></table></div><p class="fine">{t(s['note'])} Prices read on {UPDATED} and may have changed since.</p>
<h2>Why quotes are so far apart</h2><ul><li><b>Who does the work.</b> An agency has designers, writers and project managers to pay. A freelancer doesn't.</li><li><b>How much is made from scratch.</b> A one-off design takes far longer than a layout adapted to your business.</li><li><b>Who writes it.</b> Some quotes leave the words and photos to you, and that is often what holds a site up.</li></ul>
<h2>{t(s['year_h'])}</h2><p>{t(fill(s['year']))} Your domain name is paid for separately.</p>
<h2>{t(s['lead_h'])}</h2><p>{t(s['lead_p'])}</p>
<h2>Could you do it yourself?</h2><p>{t(s['diy'])}</p>
<h2>Seven questions to ask first</h2><ol>{''.join(f'<li>{E(q)}</li>' for q in s['ask'])}</ol><p>{t(fill(s['ans']))}</p>
<h2>Read next</h2><ul><li><a href="{pricing}">Our prices for the {c['country']}</a></li><li><a href="{base}/local-seo">Getting found on Google Maps</a></li>{''.join(f'<li><a href="{slug(o)}">Websites for {E(name_of(o))}</a></li>' for o in trades[:3])}</ul></div>'''
        shell(c['cost'], s['title'], s['desc'], 'What a website costs', s['h1'], s['lead'], sec(body, True) + close(), '/img/pages/share.jpg', [article], extra=b.more.CSS)

        # The price page is written by hand. Its menu, phone number, demo links and footer are kept in step with the rest of the country's pages.
        priced = re.sub(r'<header class="bar">.*?</header>', lambda m: header, priced, flags=re.S)
        priced = re.sub(r'<footer>.*?</footer>', lambda m: footer, priced, flags=re.S).replace('href="/#demo"', f'href="{demo_link}"')
        (b.ROOT / c['pricing']).write_text(priced, encoding='utf-8')

    # The Australian home and price pages are written by hand too, so their country tags are set here.
    for file, path in (('index.html', '/'), ('pricing.html', '/pricing'), ('pricing/uk.html', '/pricing/uk'), ('pricing/us.html', '/pricing/us')):
        text = re.sub(r'\n<link rel="alternate" hreflang=[^>]*>', '', (b.ROOT / file).read_text(encoding='utf-8'))
        text, n = re.subn(r'(<link rel="canonical"[^>]*>)', lambda m: m.group(1) + alternates(path), text)
        if n != 1:
            raise SystemExit(f'{file} has changed: could not find its canonical link')
        (b.ROOT / file).write_text(text, encoding='utf-8')
    return done
