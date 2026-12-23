"""The other pages: examples, how it works, about, contact, Google setup, advice articles and page not found.

Written by build.py, together with the trade pages:  python3 tools/trade-pages/build.py
Change the words here, not in the .html files. Prices come from pricing.html.
Plain text is escaped for you. To link to another page inside text, write [words](/address).
Advice articles live under /advice/. Don't use /guides/ or /articles/: Google still lists the old recruitment pages there.
"""
import re

UPDATED = '2026-12-24'
TEL = '<a class="tel" href="tel:+61473953853">or call 0473 953 853</a>'
DEMO = '<a class="btn" href="/#demo">Get my free demo</a>'

CSS = '''<style>
.shot { display: block; width: 100%; height: auto; border-radius: 12px; }
.pair { display: grid; gap: 1.5rem 4rem; align-items: center; }
.work { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.285fr); gap: 1rem; align-items: end; }
.work img { display: block; width: 100%; height: auto; border: 1px solid var(--rule); border-radius: 10px; }
.job + .job { margin-top: clamp(3.5rem, 7vw, 6rem); }
.job .kind { margin: 0 0 0.6rem; }
.job .ticks { margin: 1.3rem 0 1.5rem; }
.steps.long { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2.4rem 4rem; }
.read { max-width: 44rem; }
.read h2 { font-size: clamp(1.5rem, 2.6vw, 2rem); margin: 2.8rem 0 0.8rem; }
.read h2:first-child { margin-top: 0; }
.read p, .read ul, .read ol { margin: 0 0 1.1rem; }
.read li { margin-bottom: 0.45rem; }
.read .short { padding: 1.3rem 1.5rem; background: var(--paper); border: 1px solid var(--rule); border-radius: var(--r); }
.read .short p:last-child { margin: 0; }
.scroll { overflow-x: auto; margin: 0 0 1.3rem; }
.read table { width: 100%; border-collapse: collapse; }
.read th, .read td { text-align: left; vertical-align: top; padding: 0.7rem 1rem 0.7rem 0; border-bottom: 1px solid var(--rule); }
.read th { font-weight: 600; border-bottom-color: var(--ink); }
.arts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); gap: 2.4rem 2rem; }
.arts a { text-decoration: none; }
.arts a:hover h2 { text-decoration: underline; }
.arts h2 { font-size: 1.4rem; line-height: 1.2; letter-spacing: -0.015em; margin: 1rem 0 0.4rem; }
.arts p { color: var(--mute); }
@media (min-width: 60rem) { .pair { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .pair.wide { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); } }
@media (max-width: 46rem) { .steps.long { grid-template-columns: minmax(0, 1fr); } }
</style>'''


def make(b):
    E = b.E
    SITE_P, GOOGLE_P, HOST_P = b.SITE_PRICE, b.GOOGLE_PRICE, b.HOST_PRICE
    num = lambda s: int(s.strip('$').replace(',', ''))
    YEAR1 = f'${num(SITE_P) + 12 * num(HOST_P):,}'
    YEAR1_G = f'${num(GOOGLE_P) + 12 * num(HOST_P):,}'
    ORG = {'@type': 'Organization', 'name': 'Flowxel', 'legalName': 'Floxel Pty Ltd', 'url': b.SITE + '/'}

    def t(s):
        """Escape, then turn [words](/address) into a link."""
        return re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', r'<a href="\2">\1</a>', E(s))

    def li(items):
        return ''.join(f'<li><h3>{t(h)}</h3><p>{t(p)}</p></li>' for h, p in items)

    def sec(inner, alt=False):
        return f'<section class="sec{" alt" if alt else ""}"><div class="wrap">{inner}</div></section>'

    def h(title, sub=''):
        return f'<div class="head"><h2>{t(title)}</h2>' + (f'<p class="sub">{t(sub)}</p>' if sub else '') + '</div>'

    def img(name, alt, eager=False):
        return f'<img class="shot" src="/img/pages/{name}.webp" width="1376" height="768" alt="{E(alt)}"' + (' fetchpriority="high">' if eager else ' loading="lazy">')

    def faq(title, items):
        rows = ''.join(f'<details><summary>{t(q)}</summary><p>{t(a)}</p></details>' for q, a in items)
        return f'''<section class="sec"><div class="wrap qa"><div class="head"><h2>{t(title)}</h2><p class="sub">Something else? Call <a href="tel:+61473953853">0473 953 853</a> or email <a href="mailto:team@flowxel.com">team@flowxel.com</a>.</p></div><div class="faq">{rows}</div></div></section>'''

    def close():
        return sec(f'<div class="head"><h2>See yours before you pay.</h2><p class="sub">Tell us your business name, what you do and where you work. We build a working demo with your details. If you don\'t want it, there is nothing to pay.</p><p class="end">{DEMO}</p></div>', True)

    def shell(path, name, desc, crumb, h1, lead, body, image='/img/pages/share.jpg', data=(), cta=True, hero='', up=()):
        url = b.SITE + path
        steps = [('Home', '/')] + list(up) + [(crumb, path)]
        trail = ' / '.join([f'<a href="{u}">{E(n)}</a>' for n, u in steps[:-1]] + [E(crumb)])
        top = f'<p class="crumb">{trail}</p><h1>{t(h1)}</h1><p class="lead">{t(lead)}</p>' + (f'<div class="cta">{DEMO}{TEL}</div>' if cta else '')
        if hero:
            top = f'<div class="pair"><div>{top}</div><div>{hero}</div></div>'
        page = b.head(name, desc, url, image, b.crumbs(*steps), *data).replace('build.py. Change the words there', 'more.py. Change the words there').replace('</head>', CSS + '\n</head>')
        return page + f'<body>\n{b.HEADER}\n<main class="trade">\n<section class="hero"><div class="wrap">{top}</div></section>\n{body}\n</main>\n{b.FOOTER}\n</body>\n</html>\n'

    pages = {}

    # ---------------------------------------------------------------- examples
    WORK = [
        ('luxe', 'Luxe Cleaning Sydney', 'Home and end of lease cleaning', 'https://luxecleaning.sydney/', 'luxecleaning.sydney',
         'A messy flat gets cleaned as you scroll, so visitors see the job before they read about it.',
         ['A page for each cleaning service, and one for property managers', 'Separate pages for areas such as the Eastern Suburbs and North Shore', 'A quote form that asks for the job, the property and the date'], (1280, 808)),
        ('biltmore', 'Biltmore Insurance Group', 'Insurance brokerage', 'https://biltmoreinsurancegroup.com/', 'biltmoreinsurancegroup.com',
         'Business cover laid out so people can find their own industry quickly.',
         ['Cover listed by industry and by type', 'Quote request form and online booking for a call', 'Claims steps and contact details in their own section'], (1280, 808)),
        ('fortress', 'Fortress Finances', 'Mortgage and business lending', 'https://fortressfinances.com/', 'fortressfinances.com',
         'Visitors pick what they are financing and get the page written for that loan.',
         ['A separate page for each type of lending', 'Repayment and equity calculators', 'Online booking for a consultation'], (1280, 698)),
    ]
    jobs = ''.join(f'''<div class="job pair wide"><div><p class="kind">{E(kind)}</p><h2>{E(name)}</h2><p class="sub">{E(line)}</p><ul class="ticks">{''.join(f'<li>{E(x)}</li>' for x in ticks)}</ul><a href="{url}" rel="noopener">Visit {E(dom)}</a></div><div class="work"><img src="/img/work/{key}.webp" width="{w}" height="{ht}" alt="{E(name)} website on a computer"{'' if key == 'luxe' else ' loading="lazy"'}><img src="/img/work/{key}-phone.webp" width="390" height="800" alt="{E(name)} website on a phone"{'' if key == 'luxe' else ' loading="lazy"'}></div></div>''' for key, name, kind, url, dom, line, ticks, (w, ht) in WORK)
    pages['/examples'] = shell('/examples', 'Website examples: live sites we have built | Flowxel',
        'Three live business websites built by Flowxel, shown on computer and phone, plus working sample sites for plumbers, electricians, builders and more.',
        'Examples', "Websites we've built, live right now.",
        "Open them on your phone and have a proper look around. All three belong to businesses run by our founder, so they're our own work on our own businesses, not client reviews.",
        sec(jobs, True) + sec(h('See one for your trade.', 'These are samples with made-up business names and computer-generated photos. They show how a site for your trade could look and work.')
            + '<ul class="cards">' + ''.join(f'<li><a href="/{b.slug(x)}"><img src="/img/showcase/{x["shot"]}.webp" width="1120" height="700" alt="" loading="lazy"><span>Websites for {E(x["plural"])}</span></a></li>' for x in b.TRADES[:9])
            + f'</ul><p class="end"><a class="btn plain" href="{b.HUB}">See every trade</a></p>') + close(),
        image='/img/work/luxe.webp')

    # ---------------------------------------------------------------- how it works
    pages['/how-it-works'] = shell('/how-it-works', 'How it works: see your website before you pay | Flowxel',
        'How Flowxel builds a website for your business: a short form, a working demo with your details, your changes, then live on your own domain. Pay after the demo.',
        'How it works', 'You see the website first. Then you decide.',
        "Most people buy a website from a promise. We build a working demo with your business name on it, and you choose once you've seen it.",
        sec(h('From first call to live site.') + '<ol class="steps long">' + li([
            ('Tell us the basics', 'Your business name, what you do, where you work and a phone number. We call you to confirm the details.'),
            ('Look at your demo', "We send a link to a working page with your details on it. Open it on your phone and show whoever you'd normally ask."),
            ('Pick what you want', f"If you'd like to go ahead, choose the website on its own for {SITE_P} or with your Google Business Profile for {GOOGLE_P}. You also pick a monthly plan, from {HOST_P}. Prices include GST and you pay by card through Stripe."),
            ('Send us your details', "You get a form for your services, areas, licence numbers and photos. Photos from your phone are fine. We write the wording."),
            ('Check it and ask for changes', "Read it through before it goes live. What it says about your licences, services and prices needs to be right, and you're the one who knows."),
            ('Go live on your own domain', "Already have a domain? We point it at the new site once you're happy. If you don't have one, it gets registered in your name."),
        ]) + '</ol>', True)
        + sec('<div class="pair"><div>' + h("What we need from you.", "Less than you'd think. If you're missing something, we can start without it.") + '<ul class="ticks"><li>The jobs you want more of, and the ones you don\'t</li><li>The towns or suburbs you cover</li><li>Your licence and insurance details, if your trade has them</li><li>A few photos of finished work</li><li>Your logo, if you have one</li></ul><p class="end"><a href="/advice/what-to-put-on-a-tradie-website">What to put on a tradie website</a></p></div><div>' + img('deck', 'Taking a phone photo of a finished timber deck') + '</div></div>')
        + sec(h('After it goes live.') + '<ul class="feat">' + li([
            ('Small changes', 'New hours, prices or services? Send us the change and we update the site. It is part of every monthly plan.'),
            ('Hosting and security', 'We keep the site online and looked after.'),
            ('Leaving', 'Cancel the monthly plan any time, with no cancellation fee. It runs to the end of the month you have paid for, then the site goes offline. Your domain stays yours.'),
            ('Changing your mind early', 'Ask before the site goes live on your domain and the website fee is refunded in full.'),
        ]) + '</ul>', True)
        + faq('Questions about the process.', [
            ('How long does it take?', "Days, not months. The biggest delay is usually waiting for photos and details, so the sooner you send those, the sooner it's live."),
            ('Do I have to pay for the demo?', "No. If you don't want the site, there is nothing to pay."),
            ("Will my email stop working when you move my domain?", "It shouldn't. Email settings are separate from the website, and we copy them across before switching anything. Tell us if you use email on your domain so we can check it."),
            ('Can you use my Facebook photos?', 'Yes, if they are photos of your own work. The original files from your phone look better, so send those if you still have them.'),
        ]) + close(), image='/img/pages/deck.webp')

    # ---------------------------------------------------------------- Google setup
    pages['/google-business-profile-setup'] = shell('/google-business-profile-setup', 'Google Business Profile setup for tradies | Flowxel',
        f'Get your trade business set up properly on Google Maps, with a website to match. {GOOGLE_P} including GST for both. See a free demo of your site first.',
        'Google Business Profile setup', 'Google Business Profile setup for tradies.',
        "When someone nearby searches for your trade, Google often shows a map with a few businesses on it. Your profile is what appears there. We set it up, or fix the one you've got, and build the website it links to.",
        sec(h('What we set up.') + '<ul class="feat">' + li([
            ('The right category', 'Your main category tells Google what you do. We pick the closest match, then add your other services.'),
            ('Your service area', "The towns, suburbs or postcodes you travel to. If customers don't come to you, your home address stays hidden."),
            ('Hours and phone', 'The same number and hours as your website, so nobody rings the wrong one.'),
            ('Photos of your work', 'Real jobs, sent from your phone.'),
            ('A website that agrees with it', 'Your trade, towns and services in the page titles and wording, so the site and the profile say the same thing.'),
            ('Your name on it', "You stay the owner of the profile. We're added as a manager, and you can remove us any time."),
        ]) + '</ul>', True)
        + sec(h("What nobody can promise you.", "Google decides who shows up. It looks at how well you match the search, how close you are and how well known you are. There's no way to pay Google for a better spot in those map results, and nobody can guarantee you one.")
              + '<div class="read"><p>' + t("The profile itself is free, and you can set it up on your own. Our [step-by-step guide for tradies](/advice/google-business-profile-for-tradies) shows you how. You're paying us to do the work and build the website it sends people to.") + '</p></div>')
        + sec(h('What it costs.', f'{GOOGLE_P} once for the website and Google setup together, including GST. Hosting starts at {HOST_P} a month and you can cancel any time.') + '<a class="btn plain" href="/pricing">See everything that\'s included</a>', True)
        + faq('Questions about Google.', [
            ('I already have a profile. Can you fix it?', 'Yes. We tidy what is there and leave your reviews alone. You need to be able to sign in as the owner, or claim it first.'),
            ('Will I need to verify it?', 'If it is new, yes. Google chooses the method, which can be a phone call or text, email, a video or a postcard. You do that step yourself and we tell you what to expect.'),
            ('Can I put my suburb or trade in the business name?', "Only if it's part of your real business name. Google doesn't allow extra words in the name and can suspend a profile for it."),
            ('Do you run Google Ads too?', 'Yes, quoted separately. It makes more sense once the website is live. Ads are different from the map results: you pay for those.'),
        ]) + close(), image='/img/pages/town.webp', hero=img('town', 'An Australian country town from above', True), data=[{'@context': 'https://schema.org', '@type': 'Service', 'name': 'Google Business Profile setup', 'serviceType': 'Google Business Profile setup', 'url': b.SITE + '/google-business-profile-setup', 'areaServed': {'@type': 'Country', 'name': 'Australia'}, 'provider': ORG}])

    # ---------------------------------------------------------------- about
    pages['/about'] = shell('/about', 'About Flowxel: who builds your website',
        'Flowxel is run by Floxel Pty Ltd, a registered Australian company based in Sydney. Who you deal with, how you pay and what stays yours.',
        'About', "Know who you're dealing with.",
        'Before you pay anyone for a website, you should know who they are. Flowxel builds websites for tradies and local businesses, and everything on this page can be checked.',
        sec('<ul class="feat">' + li([
            ('A registered Australian company', 'Flowxel is run by Floxel Pty Ltd, ABN 17 681 329 760, based in Sydney. [Check it on ABN Lookup](https://abr.business.gov.au/ABN/View?abn=17681329760).'),
            ('Run by Evan Misra', 'Evan is the managing director. He also runs the three businesses on our [examples page](/examples), so we use what we build.'),
            ('Card payments through Stripe', "You pay on Stripe's secure checkout, so we never see your full card number. A tax invoice is emailed after every payment."),
            ('Your domain stays yours', 'Your web address is registered in your name. If you leave, you keep it.'),
            ('Terms you can read', 'No minimum term and no cancellation fee on the monthly plan. [Read the terms](/terms). They are short.'),
            ("Claims we won't make", "We don't promise a number one spot on Google or a set number of jobs. Nobody honest can."),
        ]) + '</ul>', True)
        + sec(h('Why the demo comes first.') + '<div class="read"><p>' + t("It's hard to judge a website from a sales call. So we build one with your business name, your trade and your town, and send you the link. You look at the actual thing on your own phone, then decide.") + '</p><p>' + t("The business name and photos on our trade samples are made up, and we say so on every one. The three sites on the [examples page](/examples) are real.") + '</p></div>') + close(),
        data=[{'@context': 'https://schema.org', '@type': 'AboutPage', 'url': b.SITE + '/about', 'mainEntity': dict(ORG, taxID='17 681 329 760', telephone='+61473953853', email='team@flowxel.com')}])

    # ---------------------------------------------------------------- contact
    pages['/contact'] = shell('/contact', 'Contact Flowxel: call, email or get a free demo',
        'Call 0473 953 853 or email team@flowxel.com about a website for your business. Or send your details and see a free working demo before you pay.',
        'Contact', 'Talk to us about your website.',
        'Ring, email or send the form, whichever is easiest from a job site.',
        sec('<ul class="feat">' + li([
            ('Call', '[0473 953 853](tel:+61473953853)'),
            ('Email', '[team@flowxel.com](mailto:team@flowxel.com)'),
            ('Get a free demo', 'Send your business name, trade and town through the [demo form](/#demo). We call to confirm the details, then send you a link.'),
            ('Already seen your demo?', 'Choose your website and monthly plan on the [payment page](/pay).'),
            ('Already a customer?', 'Email the change you want, with any photos attached. Include your business name so we can find your site.'),
            ('Want to know more first?', 'See the [prices](/pricing), [how it works](/how-it-works) or [websites we have built](/examples).'),
        ]) + '</ul><p class="fine end">Floxel Pty Ltd, ABN 17 681 329 760. Sydney, Australia.</p>', True), cta=False,
        data=[{'@context': 'https://schema.org', '@type': 'ContactPage', 'url': b.SITE + '/contact', 'mainEntity': dict(ORG, telephone='+61473953853', email='team@flowxel.com')}])

    # ---------------------------------------------------------------- advice
    ARTICLES = [
        ('tradie-website-cost', 'How much does a tradie website cost in Australia? | Flowxel', 'How much does a tradie website cost?',
         'What Australian tradies pay for a website in 2026, what the monthly fees cover, and the questions to ask before you agree to a quote.', 'quote', 'A notebook, tape measure and calculator on a timber bench',
         "Quotes for the same small website can be thousands of dollars apart. Here's what the money goes on, and how to compare them.", f'''
<div class="short"><p><b>The short answer.</b> Two Australian price guides put a small business website at about $1,490 to $6,000, and $3,000 to $10,000. Monthly costs are extra. Ours is {SITE_P} once, plus hosting from {HOST_P} a month, including GST.</p></div>
<h2>What other people charge</h2>
<p>Treat published prices as a rough guide, because most come from companies that sell websites or sell leads to them.</p>
<div class="scroll"><table><thead><tr><th>Source</th><th>Small business website</th><th>Who publishes it</th></tr></thead><tbody>
<tr><td><a href="https://whatsthedamage.com.au/web-design-cost/" rel="noopener">What's The Damage</a></td><td>$1,490 to $6,000</td><td>A cost guide that sells quote requests to agencies</td></tr>
<tr><td><a href="https://wpcreative.com.au/how-much-does-a-website-cost-in-australia/" rel="noopener">WP Creative</a></td><td>$3,000 to $10,000</td><td>A web agency</td></tr>
<tr><td><a href="/pricing">Flowxel</a></td><td>{SITE_P}, or {GOOGLE_P} with Google setup</td><td>Us, so weigh that up too</td></tr>
</tbody></table></div>
<p class="fine">Prices read on 24 December 2026. The guides may have changed since, and may not include GST.</p>
<h2>Why the gap is so big</h2>
<ul>
<li><b>Who does the work.</b> An agency has designers, writers and project managers to pay. A freelancer doesn't.</li>
<li><b>How much is custom.</b> A layout drawn from scratch takes far longer than one adapted to your business.</li>
<li><b>Who writes it.</b> Some quotes leave the words and photos to you. That's often what holds a site up.</li>
<li><b>What it has to do.</b> An online shop or a booking system costs more than pages with a quote form. Most tradies don't need either to start.</li>
</ul>
<h2>Look at the first year, not the build price</h2>
<p>A cheap build with a dear monthly fee can cost more than it looks. Add them together. With us, a website and 12 months of basic hosting comes to {YEAR1}. With Google setup it's {YEAR1_G}. Both include GST. You pay for your domain name separately.</p>
<h2>Could you do it yourself for less?</h2>
<p>Yes. Website builders are cheaper up front, and a simple page you finish beats a fancy one you don't. The cost is your evenings. If you enjoy that sort of thing, give it a go. If it's been on your list for two years, pay someone.</p>
<h2>Eight questions to ask before you say yes</h2>
<ol>
<li>Is that price including GST?</li>
<li>What do I pay each month, and what do I get for it?</li>
<li>Is there a minimum term or a cancellation fee?</li>
<li>Will the domain be registered in my name?</li>
<li>If I leave, what do I keep?</li>
<li>Who writes the words?</li>
<li>What does it cost to change something later?</li>
<li>Can I see it before I pay?</li>
</ol>
<p>Our answers: yes; hosting, security and small changes; no to both; yes; your domain, words and photos, but not the design, and the site goes offline when the plan ends; we do; small changes are included; yes.</p>'''),
        ('google-business-profile-for-tradies', 'Google Business Profile for tradies: how to set it up | Flowxel', 'How to set up Google Business Profile as a tradie',
         'Set up a Google Business Profile for a trade business: hiding your home address, choosing service areas, getting verified and asking for reviews.', 'ute', 'A phone in a dash holder inside a work ute',
         "It's free, and it's how you show up on Google Maps. Here's how to set it up when you work from a ute and not a shopfront.", '''
<div class="short"><p><b>The short answer.</b> Create one profile with your real business name, hide your home address, list the areas you travel to, get verified, then ask every customer for a review.</p></div>
<h2>1. Check you don't already have one</h2>
<p>Search your business name on Google Maps. If a listing comes up, claim it. Google wants <a href="https://support.google.com/business/answer/3038177" rel="noopener">one profile per business</a>, so don't make a second.</p>
<h2>2. Use your real business name</h2>
<p>Put the name that's on your ute and invoices. "Smith Electrical" is fine if that's your name. "Smith Electrical Cheap Emergency Sparky Dubbo" is not. Google says extra words in the name aren't permitted and can get the profile suspended.</p>
<h2>3. Hide your home address</h2>
<p>If customers don't visit you, Google says you should <a href="https://support.google.com/business/answer/9157481" rel="noopener">take the address off your profile</a>. PO boxes don't count as a location, and neither does a rented mailing address you don't work from.</p>
<h2>4. Choose where you work</h2>
<p>You can list up to 20 areas by town, suburb or postcode. You can't draw a circle around your place. Google also says the whole area shouldn't stretch more than about two hours' drive from your base. List the places you'd really go for a normal job.</p>
<h2>5. Pick your category and services</h2>
<p>Choose the closest match to your main trade first, because it helps Google work out which searches you suit. Add the other work you do after that.</p>
<h2>6. Get verified</h2>
<p>Google <a href="https://support.google.com/business/answer/7107242" rel="noopener">chooses the method</a>. It could be a phone call or text, email, a video recording, a live video call or a postcard. If you get the video option, have your tools, vehicle and something with your business name on it ready. Google says its review can take up to five business days.</p>
<h2>7. Add photos of your own jobs</h2>
<p>Finished work, before and after, and the ute. Skip stock photos. Ask before you post anything that shows someone's home or number plate.</p>
<h2>8. Ask for reviews the right way</h2>
<p>Send each customer your review link when the job's done. Ask everyone, not only the happy ones. Don't offer a discount or gift for a review, because Google <a href="https://support.google.com/business/answer/3474122" rel="noopener">strictly prohibits it</a>. Reply to the reviews you get, including the rough ones.</p>
<h2>What decides who shows up</h2>
<p>Google names <a href="https://support.google.com/business/answer/7091" rel="noopener">three things</a>: how relevant you are to the search, how far away you are and how well known you are. You can't move your base, but you can fill in the profile properly and keep earning reviews. Google also says there's no way to pay for a better local ranking, so be wary of anyone who sells one.</p>
<h2>Where the website fits</h2>
<p>The profile gets you seen. The website is where people check your licence, look at your work and ask for a quote. If you'd like both done for you, see <a href="/google-business-profile-setup">Google Business Profile setup</a>.</p>'''),
        ('what-to-put-on-a-tradie-website', 'What to put on a tradie website: a checklist | Flowxel', 'What to put on a tradie website',
         'A practical checklist for a trade website: phone number, areas, licence number, a page for each job, photos and a quote form that people finish.', 'deck', 'Taking a phone photo of a finished timber deck',
         "You don't need much. You need the few things a customer checks before they ring, where they can find them.", '''
<div class="short"><p><b>The short answer.</b> Your phone number, what you do, where you go, your licence number, photos of real jobs, a page for each job you want more of, and a short quote form.</p></div>
<h2>On the first screen</h2>
<ul>
<li><b>Your trade and your area, in plain words.</b> "Plumber in Dubbo" beats "Quality solutions for every need".</li>
<li><b>A phone number people can tap.</b> Keep it on screen as they scroll.</li>
<li><b>One more way to reach you.</b> A text or quote button suits people who can't talk at work.</li>
</ul>
<h2>Your licence number</h2>
<p>If your trade is licensed, show it. In New South Wales, the licensee's name and licence number <a href="https://www.nsw.gov.au/business-and-economy/running-a-business/advertising-laws-and-your-business/building-trade-advertisements" rel="noopener">must be shown in all advertising</a> for building trades, and the government's page lists the internet as advertising. You can use a registered business name in place of the licensee's name. Rules differ in other states, so check with your own regulator.</p>
<h2>A page for each job you want</h2>
<p>Someone looking for a switchboard upgrade isn't looking for a ceiling fan. Give each main job its own page and answer what people ask you on the phone: what's involved, how long it takes and what changes the price. Three good pages beat fifteen thin ones.</p>
<h2>Where you work</h2>
<p>List the towns or suburbs you actually travel to. Don't copy the same page twenty times and swap the suburb name. Google <a href="https://developers.google.com/search/docs/essentials/spam-policies" rel="noopener">treats that as spam</a>, and customers can tell.</p>
<h2>Photos of real work</h2>
<p>Your own photos do more than any stock picture. When you finish a job, take three: one wide, one close, and one from where you took the "before". Clean the lens, turn the phone sideways and open the blinds. Ask the owner if they mind.</p>
<h2>A short quote form</h2>
<p>Name, phone, suburb and what they need. Every extra box is a reason to give up. If photos help you quote, let people add them, but don't make it compulsory.</p>
<h2>What to leave out</h2>
<ul>
<li>Reviews you wrote yourself, or "over 500 happy customers" if you haven't counted.</li>
<li>Licences or insurance that have lapsed.</li>
<li>A long company history before the phone number.</li>
<li>Music and pop-ups.</li>
</ul>
<h2>See it on a working site</h2>
<p>Every item here is on our sample sites. <a href="/websites-for-tradies">Find your trade and try one</a>.</p>'''),
        ('website-or-facebook-page', 'Do tradies need a website, or is Facebook enough? | Flowxel', 'Do I need a website, or is Facebook enough?',
         'What a Facebook page does well for a trade business, where it falls short, and when it makes sense to pay for a website of your own.', 'blank-ute', 'A plain white work ute parked outside a weatherboard house',
         "Plenty of good tradies run on word of mouth and a Facebook page. Here's when that's fine, and when it starts costing you work.", '''
<div class="short"><p><b>The short answer.</b> If you're booked out by people who already know you, Facebook may be enough. If you want strangers searching for your trade to find you and trust you, have your own site too.</p></div>
<h2>What Facebook does well</h2>
<ul>
<li>It's free and quick to update from the ute.</li>
<li>Local groups are where people ask "can anyone recommend a sparky?"</li>
<li>Your customers can tag you, and their friends see it.</li>
</ul>
<p>Keep doing that. A website doesn't replace it.</p>
<h2>Where it falls short</h2>
<ul>
<li><b>It isn't built for someone in a hurry.</b> They want your number, your area and whether you do the job. On a page, that's mixed in with old posts.</li>
<li><b>There's no page for each job.</b> You can't give "hot water replacement" its own page to be found by.</li>
<li><b>It isn't yours.</b> If the account is hacked or locked, your shopfront goes with it.</li>
<li><b>Some people won't use it.</b> A property manager or builder checking you out may want something more solid.</li>
</ul>
<h2>What about a free Google listing?</h2>
<p>Do that first if you've done nothing yet. It costs nothing and puts you on Google Maps. Here's <a href="/advice/google-business-profile-for-tradies">how to set one up</a>.</p>
<h2>When a website is worth paying for</h2>
<ul>
<li>You want more of a certain kind of job, not just more calls.</li>
<li>You're moving into a new area where nobody knows you.</li>
<li>You quote bigger jobs, where people compare a few businesses.</li>
<li>You keep answering the same questions on the phone.</li>
</ul>
<h2>When to wait</h2>
<p>If you're flat out for months and happy with the work, you don't need one today. It's still worth registering your business domain before someone else does. A .com.au name is for businesses <a href="https://www.auda.org.au/au-domain-names/domain-name-help/comau-and-netau-rules-eligibility-and-allocation" rel="noopener">with a connection to Australia</a>, which an ABN usually covers.</p>
<h2>A cheap way to find out</h2>
<p>Search your own business name, then your trade and town, on your phone. What would you think if you were the customer? If you'd like to see what a site of your own would look like, we can build you a demo for nothing. More on <a href="/advice/tradie-website-cost">what a website costs</a>.</p>'''),
    ]
    up = [('Advice', '/advice')]
    for key, title, h1, desc, pic, alt, lead, body in ARTICLES:
        path = '/advice/' + key
        others = ''.join(f'<li><a href="/advice/{o[0]}">{E(o[2])}</a></li>' for o in ARTICLES if o[0] != key)
        art = {'@context': 'https://schema.org', '@type': 'Article', 'headline': h1, 'description': desc, 'image': f'{b.SITE}/img/pages/{pic}.webp',
               'datePublished': UPDATED, 'dateModified': UPDATED, 'author': ORG, 'publisher': ORG, 'mainEntityOfPage': b.SITE + path}
        pages[path] = shell(path, title, desc, h1, h1, lead,
            sec(f'{img(pic, alt, True)}<p class="fine" style="margin:0.7rem 0 2.6rem">Computer-generated photo. Updated 24 December 2026.</p><article class="read">{body.strip()}</article>', True)
            + sec(f'<div class="head"><h2>See yours before you pay.</h2><p class="sub">We build a working demo with your business name, trade and town. If you don\'t want it, there is nothing to pay.</p><p class="end">{DEMO}</p></div><h3 style="margin-bottom:1rem">More advice</h3><ul class="more">{others}</ul>'),
            image=f'/img/pages/{pic}.webp', data=[art], cta=False, up=up)

    cards = ''.join(f'<li><a href="/advice/{a[0]}"><img class="shot" src="/img/pages/{a[4]}.webp" width="1376" height="768" alt="" loading="lazy"><h2>{E(a[2])}</h2><p>{E(a[3])}</p></a></li>' for a in ARTICLES)
    pages['/advice'] = shell('/advice', 'Website and Google advice for tradies | Flowxel',
        'Plain-English advice for tradies on website costs, what to put on your site, setting up Google Business Profile and whether Facebook is enough.',
        'Advice', 'Straight answers about websites and Google.',
        "Written for people who'd rather be on the tools. You can use all of it without buying anything from us.",
        sec(f'<ul class="arts">{cards}</ul>', True) + close(), cta=False)

    # ---------------------------------------------------------------- page not found (not in the sitemap)
    lost = shell('/404', 'Page not found | Flowxel', "That page isn't here. Find websites by trade, prices and contact details.", 'Page not found',
        "This path doesn't go anywhere yet.", "The page you wanted has moved or never existed. One of these should get you back on track.",
        sec('<ul class="feat">' + li([('Websites by trade', '[Find your trade](/websites-for-tradies) and try a working sample.'), ('Prices', '[See what a website costs](/pricing).'),
            ('Examples', "[Look at live sites we've built](/examples)."), ('Talk to us', 'Call [0473 953 853](tel:+61473953853) or [email us](/contact).')]) + '</ul>', True),
        cta=False, hero=img('path', 'A garden path that stops halfway across a lawn', True))
    lost = re.sub(r'<link rel="canonical"[^>]*>', '<meta name="robots" content="noindex">', lost)
    lost = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', '', lost, flags=re.S)
    return pages, lost


def write(b):
    pages, lost = make(b)
    for path, text in pages.items():
        f = b.ROOT / (path[1:] + '.html')
        f.parent.mkdir(exist_ok=True)
        f.write_text(text, encoding='utf-8')
    (b.ROOT / '404.html').write_text(lost, encoding='utf-8')
    return list(pages)
