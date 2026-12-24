"""The service pages: one for each thing Flowxel does besides building the website, and a page that lists them all.

Written by build.py, together with the trade pages:  python3 tools/trade-pages/build.py
Change the words here, not in the .html files. Prices come from pricing.html.

`status` is the note under the button. SMS auto-reply and the AI receptionist can be chosen, and say the start date is confirmed first.
Take that note out (set it to '') on the day the phone automations go live, and not before. `plan` is the choice their button makes on /pay.
The website chatbot's note comes out once the first customer's chat is running. `soon` is the short version for the list of services.
"""

HUB = '/services'

SERVICES = [
    {
        'path': '/local-seo',
        'name': 'Local SEO and Google Business Profile',
        'title': 'SEO for tradies: local SEO and Google setup | Flowxel',
        'desc': 'Local SEO for Australian tradies and local businesses: your Google Business Profile, your website wording and honest reviews. No ranking promises.',
        'card': 'Your Google listing, website wording and reviews, set up so people nearby can find you.',
        'h1': 'SEO for tradies, so people nearby can find you.',
        'lead': "When someone searches your trade and town, Google looks at your listing, your website and your reviews. We get all three in order and show you where you stand.",
        'status': '',
        'gets_h': 'What gets set up.',
        'gets_p': 'This is done once, alongside your new website.',
        'gets': [
            ('Your Google Business Profile', 'Category, services, areas, hours and photos filled in properly. If you already have a listing, we tidy that one.'),
            ('Pages that match the search', "Titles and wording that say what you do and where, the way your customers would type it."),
            ('The same details everywhere', 'Your name, phone number and hours match on your website and your listing, so nobody rings an old number.'),
            ('A page list for Google', 'Your site tells Google which pages it has, so new ones can be found.'),
        ],
        'steps_h': 'How it works.',
        'steps': [
            ('You add us as a manager', 'You stay the owner of your Google listing. We never ask for your password.'),
            ('We fix the listing and the site', 'You check the details before anything changes.'),
            ('We pick the searches that matter', 'Five to ten that a real customer would type, agreed with you.'),
            ('You ask for reviews', 'We give you a link to send after every job. It goes to every customer, not only the happy ones.'),
        ],
        'price_h': 'What it costs.',
        'price': "The website with Google setup is {google} once, including GST. Want it looked after every month as well, with new posts, review replies and a report? We're starting that with a small number of customers, so ask us about it. A Google Business Profile is free from Google. What you pay us for is setting it up and managing it.",
        'faq': [
            ('Can you get me to number one on Google?', "No, and nobody can promise that. Google decides the order, and how close you are to the person searching is part of it. We can make your listing complete, your website clear and your reviews easy to leave."),
            ('How long does it take?', 'Usually weeks to months. A complete listing can help sooner than a new website page, but neither is instant.'),
            ('Will I show up in ChatGPT?', "Nobody can guarantee that either. Clear, matching details on your website and listing give these tools something correct to read."),
            ('What happens if I leave?', 'You keep your Google listing and your reviews. We remove ourselves as a manager.'),
        ],
        'type': 'Local SEO',
    },
    {
        'path': '/google-ads-management',
        'name': 'Google Ads management',
        'title': 'Google Ads for tradies: setup and management | Flowxel',
        'desc': 'Small local Google Ads campaigns for Australian tradies and local businesses. Your own account, a budget you set, and a plain report every month.',
        'card': 'Small local campaigns for the jobs you want more of, with a plain monthly report.',
        'h1': 'Google Ads for tradies who want more of the right jobs.',
        'lead': 'Ads put you in front of people who are searching right now. We keep the campaign small, local and aimed at the work you actually want.',
        'status': '',
        'gets_h': 'What we look after.',
        'gets_p': 'Ads work best once your website is live, so there is somewhere good to send people.',
        'gets': [
            ('The right searches', 'Ads for the jobs you choose, in the towns and suburbs you cover.'),
            ('Searches to avoid', 'People looking for work, training or DIY tips get filtered out as we find them.'),
            ('Calls and quote requests counted', "So you can see what the money brought in, not only how many people clicked."),
            ('A plain monthly report', 'What you spent, how many people saw and clicked your ads, and how many got in touch.'),
        ],
        'steps_h': 'How it works.',
        'steps': [
            ('You set the budget', 'You pay Google directly for the ads. Our management fee is separate and shown on its own line.'),
            ('We set up your own account', "It isn't shared with any other business."),
            ('You approve the ads', 'Nothing runs until you have read the wording and agreed to the budget.'),
            ('We check and adjust', 'We cut what wastes money and put more into what brings enquiries.'),
        ],
        'price_h': 'What it costs.',
        'price': "Management is quoted, because one suburb and one service is a smaller job than a whole region. You get a written quote first, with our fee and your ad budget shown separately.",
        'faq': [
            ('Can you guarantee the top spot?', "No. Google runs an auction each time someone searches, and it doesn't let anyone guarantee a place."),
            ('How much should I spend?', "It depends on your trade and area. We look up what clicks tend to cost for your searches and suggest a starting budget. You decide."),
            ('Do I need a website first?', 'Yes, or a page made for the ad. Sending people to a weak page wastes the click you paid for.'),
            ('Can I stop?', 'Yes. The ads can be paused whenever you like, and the quote will spell out how our fee ends.'),
        ],
        'type': 'Google Ads management',
    },
    {
        'path': '/website-chatbot',
        'name': 'Website chatbot',
        'title': 'AI chatbot for small business websites | Flowxel',
        'desc': 'An AI chatbot for your website that answers questions from your own pages and sends each enquiry to your email and phone. For Australian small businesses.',
        'card': "Answers questions on your website and sends the visitor's details to your email and phone.",
        'h1': 'A website chatbot that passes on the job.',
        'lead': "Someone is on your website at 9pm with one question. The chatbot answers it from your own pages, then gets their name, number and what they need to you.",
        'status': "We're setting this up for our first customers now. Tell us you're interested and we'll give you a start date before you pay for it.",
        'soon': 'Taking our first customers now.',
        'gets_h': 'Try ours first.',
        'gets_p': 'Press "Ask a question" at the bottom of this page. That is the same kind of chatbot, answering for Flowxel.',
        'gets': [
            ('Answers from your website', 'Your services, areas, hours and prices, as they are written on your pages. Change the page and the answers change too.'),
            ('Takes the enquiry', 'When someone wants a quote or a call back, it shows a short form with what they already typed filled in.'),
            ('Straight to you', 'The enquiry goes to your email and your mobile, with the whole chat so you know what was said.'),
            ('Says when it does not know', "It doesn't make up a price or promise a time. It offers to pass the question to you."),
        ],
        'steps_h': 'Setting it up.',
        'steps': [
            ('Tell us what people ask', 'The questions you get every week, and anything it should never answer.'),
            ('We check your pages', 'It can only answer what your website says, so we fill the gaps first.'),
            ('You test it', 'Ask it the hard ones. We fix what sounds wrong before your customers see it.'),
            ('It goes on your site', 'We send a test enquiry and make sure it reaches you.'),
        ],
        'price_h': 'What it costs.',
        'price': 'The chatbot is quoted, because it depends on your website and what people ask. You get a written price that includes GST before you decide. It is charged on top of a monthly hosting plan, and you can cancel any time.',
        'faq': [
            ('Will visitors know it is AI?', 'Yes. It says it is an AI assistant at the top of the chat and in its first message.'),
            ('Can it get things wrong?', "Yes, any AI can. It is told to use only your website and to pass on anything it isn't sure about. You get the chat with each enquiry, so you can see what it said."),
            ('Can you add it to a website you did not build?', 'Often, yes. It depends on what your website runs on, so ask us and we will check before quoting.'),
            ('Is it the same as the AI receptionist?', 'No. The chatbot answers typed questions on your website. The AI receptionist is for phone calls you miss.'),
            ('Will a chatbot help me rank on Google?', "Not by itself. The useful part is what people ask it: those questions show you what your pages should answer."),
        ],
        'type': 'Website chatbot',
    },
    {
        'path': '/sms-auto-reply',
        'name': 'SMS auto-reply',
        'title': 'Missed call text back for tradies | Flowxel SMS auto-reply',
        'desc': 'Miss a call on the job and the caller gets a text asking what they need. The job details come to your phone. SMS auto-reply for Australian tradies.',
        'card': 'Miss a call and the caller gets a text straight back asking what the job is.',
        'h1': 'Miss a call. Keep the job.',
        'lead': "You're up a ladder and the phone rings out. The caller gets a text asking what they need and where, and the answer comes to your phone.",
        'status': "You can choose this with your website now. We're finishing the phone setup, so we'll confirm your start date with you.",
        'soon': 'You can choose it now. We confirm your start date with you.',
        'plan': 'sms',
        'gets_h': 'What happens when you miss a call.',
        'gets_p': 'The aim is simple: the caller hears back before they try the next name on the list.',
        'gets': [
            ('The caller gets a text', 'It comes from a number set up for your business and asks what the job is and where.'),
            ('It asks what you would ask', 'Up to two follow-up questions, such as the suburb or how urgent it is.'),
            ('You get the details', 'A text and an email with the job, so you can ring back knowing what it is.'),
            ('Anyone can opt out', 'If a caller replies STOP, they are not texted again.'),
        ],
        'steps_h': 'Setting it up.',
        'steps': [
            ('Fill in a short form', 'Your trade, jobs, areas and hours.'),
            ('We set up a number', 'You keep your own number. Nothing changes on your van or cards.'),
            ('You dial one code', 'It sends the calls you miss to the new number. Calls you answer work as they always have.'),
            ('We test it with you', 'Ring yourself from another phone, let it ring out and watch the text arrive.'),
        ],
        'price_h': 'What it will cost.',
        'price': 'Hosting and SMS auto-reply is {sms} a month including GST, on top of the one-off website fee. You can cancel any time.',
        'faq': [
            ('Who writes the replies?', 'AI does, using what you told us about your jobs and areas. It can get things wrong, so it collects details and leaves prices and promises to you.'),
            ('Do my customers have to do anything?', 'No. They ring your normal number and reply to a normal text.'),
            ('What if a caller is on a landline?', "A landline can't get the text, so that caller only hears a short message. You will still see the missed call on your own phone."),
            ('Can I turn it off?', 'Yes. You dial one code and your missed calls go back to how they were.'),
        ],
        'type': 'Missed call text back',
    },
    {
        'path': '/ai-receptionist',
        'name': 'AI receptionist',
        'title': 'AI receptionist for tradies in Australia | Flowxel',
        'desc': "An AI receptionist answers the calls you miss, finds out the job, name and address, and texts it all to you. For Australian tradies and local businesses.",
        'card': 'Answers the calls you miss, finds out what the job is and texts it to you.',
        'h1': 'An AI receptionist for the calls you miss.',
        'lead': "Some people won't leave a voicemail or answer a text. The AI receptionist picks up, finds out what they need and passes it to you.",
        'status': "You can choose this with your website now. We're finishing the phone setup, so we'll confirm your start date with you.",
        'soon': 'You can choose it now. We confirm your start date with you.',
        'plan': 'ai',
        'gets_h': 'What it does on a call.',
        'gets_p': 'It only picks up when you do not.',
        'gets': [
            ('Answers as your business', 'It tells the caller it is an assistant and that the call is recorded.'),
            ('Finds out the job', 'What needs doing, their name, the address and how urgent it is.'),
            ('Sends you the lot', 'A summary by text and email, with the recording and the written version of the call.'),
            ('Knows its limits', "It doesn't make up a price. It says you will confirm, unless you gave it one to use."),
        ],
        'steps_h': 'Setting it up.',
        'steps': [
            ('Fill in a short form', 'Your trade, jobs, areas, hours and anything it is allowed to tell callers.'),
            ('Choose what happens in an emergency', 'It can put the call through to your mobile, or mark it urgent and tell the caller you will ring.'),
            ('You dial one code', 'It sends the calls you miss to the receptionist. Your number stays the same.'),
            ('Ring it yourself', 'Try to trip it up. We fix what sounds wrong before your customers hear it.'),
        ],
        'price_h': 'What it will cost.',
        'price': 'Hosting, SMS auto-reply and the AI receptionist together are {ai} a month including GST, on top of the one-off website fee. You can cancel any time.',
        'faq': [
            ('Will people know it is AI?', "Yes. It introduces itself as your assistant, and if someone asks whether it's a real person, it says it is an AI."),
            ('Can it book jobs into my calendar?', 'Not at the start. It takes the details and you confirm the time.'),
            ('What if it stops working?', 'The caller gets the SMS auto-reply instead. Phone networks can fail too, so keep checking your missed calls.'),
            ('Does it replace my phone number?', 'No. People keep ringing the number they know. Only the calls you miss go to the receptionist.'),
        ],
        'type': 'AI receptionist',
    },
]


# Where to go next from each service: (words, address).
READ = {
    '/local-seo': [('How to set up a Google Business Profile yourself', '/advice/google-business-profile-for-tradies'), ('What to put on a tradie website', '/advice/what-to-put-on-a-tradie-website')],
    '/google-ads-management': [('Get your free Google listing right first', '/advice/google-business-profile-for-tradies'), ('How much a tradie website costs', '/advice/tradie-website-cost')],
    '/website-chatbot': [('What customers look for on a trade website', '/advice/what-to-put-on-a-tradie-website'), ('How we build your website', '/how-it-works')],
    '/sms-auto-reply': [('How we build your website', '/how-it-works'), ('Do you need a website, or is Facebook enough?', '/advice/website-or-facebook-page')],
    '/ai-receptionist': [('How we build your website', '/how-it-works'), ('Comparing website prices', '/advice/tradie-website-cost')],
}


def write(b):
    """b is build.py, which has the header, footer, prices and page furniture."""
    E = b.E
    prices = {'google': b.GOOGLE_PRICE, 'sms': b.price('Hosting and SMS auto-reply'), 'ai': b.price('Hosting, SMS auto-reply and AI receptionist')}

    def items(pairs):
        return ''.join(f'<li><h3>{E(h)}</h3><p>{E(p)}</p></li>' for h, p in pairs)

    def end(path, body):
        (b.ROOT / f'{path[1:]}.html').write_text(body + f'''</main>
{b.FOOTER}
<script src="/chat.js" defer></script>
</body>
</html>
''', encoding='utf-8')

    for s in SERVICES:
        url = b.SITE + s['path']
        service = {'@context': 'https://schema.org', '@type': 'Service', 'name': s['name'], 'url': url, 'description': s['desc'],
                   'serviceType': s['type'], 'areaServed': {'@type': 'Country', 'name': 'Australia'},
                   'provider': {'@type': 'Organization', 'name': 'Flowxel', 'url': b.SITE + '/'}}
        waiting = bool(s['status'])
        ask = f'<a class="btn" href="/pay?plan={s["plan"]}">Choose this plan</a>' if s.get('plan') else f'<a class="btn" href="/#demo">{"Ask about a start date" if waiting else "Ask about this"}</a>'
        faq = ''.join(f'<details><summary>{E(q)}</summary><p>{E(a)}</p></details>' for q, a in s['faq'])
        others = ''.join(f'<li><a href="{o["path"]}">{E(o["name"])}</a></li>' for o in SERVICES if o is not s)
        read = ''.join(f'<li><a href="{u}">{E(n)}</a></li>' for n, u in READ[s['path']])
        end(s['path'], b.head(s['title'], s['desc'], url, '/img/showcase/plumber.webp', b.crumbs(('Home', '/'), ('Services', HUB), (s['name'], s['path'])), service) + f'''<body>
{b.HEADER}
<main class="trade">
  <section class="hero">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / <a href="{HUB}">Services</a> / {E(s['name'])}</p>
      <h1>{E(s['h1'])}</h1>
      <p class="lead">{E(s['lead'])}</p>
      <div class="cta">{ask}<a class="tel" href="tel:+61473953853">or call 0473 953 853</a></div>
      {f'<p class="note">{E(s["status"])}</p>' if waiting else ''}
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>{E(s['gets_h'])}</h2><p class="sub">{E(s['gets_p'])}</p></div>
      <ul class="feat">{items(s['gets'])}</ul>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>{E(s['steps_h'])}</h2></div>
      <ol class="steps">{items(s['steps'])}</ol>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>{E(s['price_h'])}</h2><p class="sub">{E(s['price'].format(**prices))}</p></div>
      <a class="btn plain" href="/pricing">See every price</a>
    </div>
  </section>
  <section class="sec">
    <div class="wrap qa">
      <div class="head"><h2>Questions people ask.</h2><p class="sub">Something else? Call <a href="tel:+61473953853">0473 953 853</a> or see <a href="/contact">other ways to reach us</a>. You can also read <a href="/about">who runs Flowxel</a>.</p></div>
      <div class="faq">{faq}</div>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>It starts with a good website.</h2><p class="sub">Tell us your business name, what you do and where you work. We build a working demo with your details, and you see it before you pay.</p><p class="end"><a class="btn" href="/#demo">Get my free demo</a></p></div>
      <h3 style="margin-bottom:1rem">Read next</h3><ul class="more" style="margin-bottom:2rem">{read}</ul>
      <h3 style="margin-bottom:1rem">Other services</h3><ul class="more">{others}<li><a href="{b.HUB}">Websites by trade</a></li></ul>
    </div>
  </section>
''')

    cards = [('Websites', b.HUB, f'Built for phones first, with a page for each job you want. {b.SITE_PRICE} once, including GST.')]
    cards += [(s['name'], s['path'], s['card'] + (' ' + s.get('soon', 'Not switched on yet.') if s['status'] else '')) for s in SERVICES]
    cards += [('Hosting and care', '/pricing', f'We keep your site online and make small changes when your hours or services move. From {b.HOST_PRICE} a month, including GST.')]
    name = 'Marketing for tradies and local businesses | Flowxel'
    desc = 'Websites, local SEO, Google Ads, chatbots, SMS auto-reply and an AI receptionist for Australian tradies and local businesses, with prices.'
    listing = {'@context': 'https://schema.org', '@type': 'ItemList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': s['name'], 'url': b.SITE + s['path']} for i, s in enumerate(SERVICES, 1)]}
    end(HUB, b.head(name, desc, b.SITE + HUB, '/img/showcase/plumber.webp', b.crumbs(('Home', '/'), ('Services', HUB)), listing) + f'''<body>
{b.HEADER}
<main class="trade">
  <section class="hero">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / Services</p>
      <h1>Get found, get chosen, get the call.</h1>
      <p class="lead">A website is where most people start. Add the rest when you need it, one piece at a time.</p>
      <div class="cta"><a class="btn" href="/#demo">Get my free demo</a><a class="tel" href="tel:+61473953853">or call 0473 953 853</a></div>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <ul class="feat">{''.join(f'<li><h2><a href="{u}">{E(n)}</a></h2><p>{E(p)}</p></li>' for n, u, p in cards)}</ul>
    </div>
  </section>
''')
    return [HUB] + [s['path'] for s in SERVICES]
