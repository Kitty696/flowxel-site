#!/usr/bin/env python3
"""The Fallon Solutions demo in its own design: python3 fallon_site.py ../..   (run plug_in.py fallon.json first; its chat and
"plugged in" page are kept and put in this design.)

Every fact is from fallonsolutions.com.au or its public Google reviews, read on 30 Dec 2026. Photos load from Fallon's own site.
Nothing here is a sample job: if a fact changes on their site, change it here."""
import html, json, os, re, sys
E = html.escape
ROOT = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '../..', 'demo', 'fallon-solutions-mansfield')
B, U = '/demo/fallon-solutions-mansfield/', 'https://fallonsolutions.com.au/wp-content/uploads/'
PHONE, TEL = '1300 762 260', 'tel:1300762260'
LOGO = U + '2026/08/Fallon-2026-Long-final-03.png'
P = dict(team=('2026/07/IMG_7194-1536x1308.webp', 'Fallon tradies in khaki work shirts laughing beside a Fallon van'),
  vans=('2026/07/fallon-plumbers-1536x1024.webp', 'Four of the Fallon team in front of a Fallon van'),
  pool=('2024/06/IMG_0867-1536x1024.jpg', 'A Fallon tradie at a customer\'s home'), coffee=('2024/04/IMG_8145-1536x1024.jpg', 'Three of the Fallon team having a coffee'),
  hws=('2024/10/unnamed-1-1-rotated-1.jpg', 'A Fallon plumber connecting a hot water system'), van=('2024/08/IMG_8828-1536x1024.jpg', 'One of the Fallon team beside a Fallon van'),
  drain=('2024/04/Drain-clearing-IMG_0875-1536x1024.jpg', 'A Fallon plumber clearing a kitchen sink drain'), rinnai=('2025/08/IMG_2663-1536x1024.jpg', 'A Fallon plumber connecting a Rinnai hot water unit'),
  sink=('2025/04/fallon-plumber-1.webp', 'A Fallon plumber working under a kitchen sink'), gas=('2024/06/Gas-Fitting.webp', 'A Fallon gas fitter connecting a gas hot water unit'), toilet=('2024/06/IMG_8513-1536x1024.jpg', 'A Fallon plumber fitting a toilet'))
def img(k, pos='50% 50%', extra='loading="lazy"'):
    return f'<img src="{U}{P[k][0]}" alt="{E(P[k][1])}" style="object-position:{pos}" {extra}>'

JOBS = [('Augustine Heights', 'Plumbing', 'Two toilets, six mixers, two shower rails and two garden taps, all replaced in one visit.', '2026/11/b9d1fe5e-72ad-40ad-81a4-12211b2a461a_cdv_photo_001-768x1024.jpg', 'The new toilet at the Augustine Heights job'),
  ('Wynnum', 'Electrical', 'A new switchboard and earth stake, then every circuit in the house tested and certified.', '2026/11/68b990cb-c2a7-4260-ba5a-886fed15f61c_cdv_photo_015-1.jpg?width=1024', 'Testing the switchboard at the Wynnum job'),
  ('Mount Cotton', 'Air conditioning', 'Ducted system serviced, drain line flushed, and the outdoor unit checked for nesting pests.', '2026/11/13a6e910-5481-423c-b2d9-c0d34584e2ad_cdv_photo_001.jpg?width=1024', 'The outdoor unit at the Mount Cotton job'),
  ('Gordon Park', 'Appliance repairs', 'A Fisher & Paykel washer that would not lock its door. New part in, tested and running.', '2026/11/260d8db6-3254-4439-aeb4-4959630375a2_cdv_photo_001.jpg?width=1024', 'The washing machine at the Gordon Park job'),
  ('Sherwood', 'Security', 'Cameras, video intercom and alarm, all running from one app on the owner\'s phone.', '2026/11/a22192d2-ff64-45d1-91e7-64a42d65f9ab_cdv_photo_011.jpg?width=1024', 'The security work at the Sherwood job')]
REV = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fallon.json')))['google']['rev']
DG = 'He arrived as promised shortly after a frantic phone call from me on Boxing Day with faulty smoke alarms. My stress levels instantly dropped after he calmly & professionally outlined my options.'
PLUMB = [
 ('blocked-drains', 'Blocked drains', 'drain', '38% 50%', 'Slow sink, bad smell or a toilet coming back up. We clear it, then find out why it happened.',
  ['Camera down the pipe to see what is blocking it', 'High-pressure water jet and electric eel', 'Tree roots, cracked pipes and stormwater', 'Pipe relining and repairs']),
 ('hot-water-systems', 'Hot water systems', 'rinnai', '70% 50%', 'Leaking tank or a cold shower. We repair and replace all the major brands.',
  ['Rheem, Rinnai, Vulcan and Dux', 'Electric, gas, solar and heat pump', 'Storage tanks and instant hot water', 'Tempering valves and anodes checked']),
 ('leaking-taps-and-pipes', 'Leaking taps and pipes', 'sink', '73% 50%', 'A dripping tap can waste thousands of litres a year. A hidden leak costs more.',
  ['Taps, mixers, showers and cisterns', 'Hidden leaks found with listening gear and heat cameras', 'Old flexi hoses replaced before they burst', 'Rusted galvanised pipe in older Queenslanders']),
 ('gas-fitting', 'Gas fitting', 'gas', '57% 50%', 'Gas work done by a licensed gas fitter, with a compliance certificate every time.',
  ['Gas leaks found and fixed', 'New gas lines for renovations', 'Gas hot water put in and commissioned', 'Gas compliance certificate']),
 ('bathroom-and-kitchen-plumbing', 'Bathrooms and kitchens', 'toilet', '82% 50%', 'One worn-out tap or the whole house in a visit.',
  ['Vanities, showers, basins and toilets', 'Sinks, mixers and kitchen fit-outs', 'Dishwashers and fridge water lines', 'Renovation plumbing'])]
TRADES = [('plumbing', 'Plumbing', 'Taps, toilets, drains, gas and leaks, from a quick fix to a full renovation.', [(n, f'{B}services/{s}/') for s, n, *_ in PLUMB if s != 'hot-water-systems']),
  ('hot-water', 'Hot water', 'Repairs, replacements and upgrades to solar or heat pump.', [('Hot water systems', f'{B}services/hot-water-systems/')]),
  ('electrical', 'Electrical', 'Licensed electricians for the small jobs and the big ones.', ['Switchboards', 'Safety switches', 'Smoke alarms', 'Ceiling fans', 'Lighting', 'EV chargers']),
  ('air-con', 'Air con', 'Put in, repaired, serviced and cleaned.', ['Split systems', 'Ducted', 'Servicing', 'Filter cleans']),
  ('solar', 'Solar', 'Panels, inverters and home batteries.', ['New systems', 'Batteries', 'Repairs', 'Inspections']),
  ('security', 'Security', 'One system you can check from your phone.', ['Cameras', 'Alarms', 'Intercoms', 'Monitoring']),
  ('carpentry', 'Carpentry', 'Repairs and new timber work around the house.', ['Doors and windows', 'Decks and stairs', 'Pergolas', 'Fences and gates']),
  ('appliances', 'Appliances', 'Fixed at your place, often for less than a new one.', ['Washing machines', 'Dryers', 'Ovens and cooktops', 'Dishwashers'])]
STEPS = [('You book', 'Ring, or send the form. Same-day visits are often possible.'), ('We ring before we arrive', 'You get a call 15 to 30 minutes out, so you are not waiting around all day.'),
  ('You see a fixed price', 'We explain the problem in plain English and give you options. No major work starts until you approve the price.'), ('We stand behind it', 'The work is backed by a limited lifetime labour warranty and a written guarantee.')]
FEE = 'The call-out fee is $88. It gets a licensed tradie to your door to find the problem, and includes a home safety inspection.'

LD = json.dumps({'@context': 'https://schema.org', '@type': 'HomeAndConstructionBusiness', 'name': 'Fallon Solutions', 'telephone': PHONE, 'foundingDate': '1962', 'address': {'@type': 'PostalAddress', 'streetAddress': '41 Devlan St', 'addressLocality': 'Mansfield', 'addressRegion': 'QLD', 'postalCode': '4122', 'addressCountry': 'AU'}, 'areaServed': ['Brisbane', 'Gold Coast', 'Sunshine Coast']})
acts = lambda cls='wh': f'<div class="acts"><a class="btn {cls}" href="{B}contact/">Book a tradie</a><a class="call" href="{TEL}">{PHONE}</a></div>'
steps = lambda: '<ol class="steps">' + ''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in STEPS) + '</ol>'
book = lambda: f'<section class="book"><div class="w"><div class="top"><h2>What happens when you book</h2><p class="lead">{FEE}</p></div>{steps()}</div></section>'
revs = lambda rows: '<ul class="rv">' + ''.join(f'<li><p>{E(t)}</p><cite>{E(n)}</cite></li>' for n, t in rows) + '</ul>'
boxing = f'<section class="blue"><div class="w bx"><blockquote><p>&ldquo;{E(DG)}&rdquo;</p><cite>David Goody, on Google, December 2026</cite></blockquote><aside><h3>That was Boxing Day.</h3><p>Smoke alarms, burst pipes and gas leaks don\'t wait for business hours, so the phone is on day and night.</p><p><a class="call" href="{TEL}">{PHONE}</a></p></aside></div></section>'

def form(pick=''):
    ch = ''.join(f'<label><input type="radio" name="j" value="{t}"{" checked" if t == pick else ""}><span>{t}</span></label>' for _, t, *_ in TRADES)
    wh = ''.join(f'<label><input type="radio" name="u" value="{t}"{" checked" if i == 1 else ""}><span>{t}</span></label>' for i, t in enumerate(('Today', 'This week', 'Just planning')))
    return f'''<form action="#" novalidate><fieldset><legend>What needs doing?</legend><div class="chips">{ch}</div></fieldset><fieldset><legend>When?</legend><div class="chips">{wh}</div></fieldset>
<div class="two f"><label>Your name<input name="n" autocomplete="name" required></label><label>Phone<input name="p" type="tel" autocomplete="tel" required></label></div>
<label class="f">Suburb and anything we should know<textarea name="d" rows="2"></textarea></label>
<button class="btn" type="submit">Send my booking</button><p class="err" role="alert" hidden>Please add your name and phone number.</p><p class="note">This is a preview, so nothing is sent.</p></form>'''
def ask(h='Got something for the list?', pick='', lvl='h2'):
    return f'<section class="red"><div class="w"><div><{lvl}>{h}</{lvl}><p class="lead">Tell us what needs doing and where you are, and we\'ll ring you back. If it\'s urgent, ring us now.</p><a class="call" href="{TEL}">{PHONE}</a></div>{form(pick)}</div></section>'

def shell(path, title, desc, body, chat, extra=''):
    on = lambda p: ' aria-current="page"' if path.startswith(p) else ''
    nav = ''.join(f'<a href="{B}{p}/"{on(p)}>{t}</a>' for p, t in (('services', 'What we do'), ('reviews', 'Reviews'), ('about', 'About'), ('contact', 'Contact')))
    out = f'''<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)}</title><meta name="description" content="{E(desc)}"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:type" content="website">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#d9251c">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M14 8h46L48 40H2z' fill='%23d9251c'/%3E%3Cpath d='M1 44h46l-4 12H-3z' fill='%23006a9e'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,100..112,400..800;1,100..112,700..800&display=swap">
<link rel="stylesheet" href="/demo/_/fallon/site.css?v=1"><script>document.documentElement.className='js'</script><script type="application/ld+json">{LD}</script>{extra}</head><body>
<div class="pv"><div class="w"><span><b>Preview</b> <span class="t2">built for Fallon Solutions by Flowxel.</span></span><span><a href="{B}plugged-in/">See what's plugged in</a><a href="https://flowxel.com/pay?site=fallon-solutions-mansfield">Make it yours</a></span></div></div>
<header class="hd"><div class="w"><a class="logo" href="{B}"><img src="{LOGO}" alt="Fallon Solutions home"></a><nav class="nav" aria-label="Main">{nav}</nav><a class="btn" href="{TEL}">{PHONE}</a><button class="burger" type="button" aria-expanded="false">Menu</button></div></header>
<main>{body}</main>
<footer class="ft"><div class="w"><div class="g"><div><span class="logo"><img src="{LOGO}" alt=""></span><p>41 Devlan Street, Mansfield. Working across Brisbane, the Gold Coast and the Sunshine Coast.</p></div>
<div><h2>Trades</h2><ul>{''.join(f'<li><a href="{B}services/#{i}">{t}</a></li>' for i, t, *_ in TRADES)}</ul></div><div><h2>Fallon</h2><ul><li><a href="{B}about/">About</a></li><li><a href="{B}reviews/">Reviews</a></li><li><a href="{B}contact/">Book a tradie</a></li></ul></div>
<div><h2>Ring us</h2><a class="call" href="{TEL}">{PHONE}</a></div></div><small>Preview by <a href="https://flowxel.com">Flowxel</a>. Facts, photos and jobs are from Fallon Solutions' own website, and reviews are from Google, as read on 30 December 2026. Licence numbers go in before it's live.</small></div></footer>
<div class="mbar"><a href="{TEL}">Call</a><a class="k" href="{B}contact/">Book a tradie</a></div>
<script src="/demo/_/fallon/site.js?v=1" defer></script>
{chat}
</body></html>
'''
    f = os.path.join(ROOT, path, 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w').write(out)

def main():
    old = open(os.path.join(ROOT, 'plugged-in', 'index.html')).read()
    # the sample chat, with Fallon's real answers in place of the general plumber ones
    m = re.search(r'<script src="/chat\.js[^>]*data-site="([^"]*)"[^>]*></script>', old); site = json.loads(html.unescape(m.group(1)))
    site.update(accent='#d9251c', ink='#14181b', demo=[
      ['quote|price|cost|how much|call.?out|fee', FEE + ' You approve a fixed price before any major work starts. Want to leave your details?', 1],
      ['emergenc|urgent|burst|flood|tonight|after.?hours|weekend', f'Yes, day or night. For anything urgent, ring {PHONE}.'],
      ['warrant|guarantee', 'The work is backed by a limited lifetime labour warranty and a written guarantee.'],
      ['licen|gas', 'Gas work is done by a licensed gas fitter, and you get a compliance certificate.'],
      ['area|suburb|where|cover|come to|travel', 'We work across Brisbane, the Gold Coast and the Sunshine Coast. Which suburb are you in?'],
      ['what do you do|service|do you (do|fix|install)|help with|' + '|'.join(t.split()[0].lower() for _, t, *_ in TRADES), 'Plumbing, hot water, electrical, air con, solar, security, carpentry and appliance repairs. What do you need a hand with?'],
      ['book|call me|ring me|someone|contact|speak|talk', f'Leave your details here, or ring {PHONE}.', 1], ['^(hi|hey|hello|g.?day)', "Hi. What's going on?"], ['thank|cheers', 'No worries.']])
    chat = f'<script src="/chat.js?v=2" data-site="{E(json.dumps(site))}" defer></script>'
    page = lambda *a, **k: shell(*a, chat, **k)

    jobs = ''.join(f'<li class="job{" on" if i == 0 else ""}"><figure><img src="{U}{f}" alt="{E(alt)}" loading="lazy"></figure><div><h3 class="big">{E(s)}</h3><p><b>{E(t)}.</b> {E(d)}</p></div></li>' for i, (s, t, d, f, alt) in enumerate(JOBS))
    page('', 'Fallon Solutions | Plumbers, electricians and more in Brisbane', 'Plumbing, electrical, air con and more across Brisbane, the Gold Coast and the Sunshine Coast. Ring 1300 762 260.', f'''
<section class="hero"><div class="hero-p">{img('team', '50% 22%', 'data-drift fetchpriority="high"')}</div><div class="panel"><h1>Turning up since 1962</h1><div class="panel-r"><p class="lead">Plumbers, electricians, air con and more. One number for the lot, from the Gold Coast to the Sunshine Coast.</p>{acts()}</div></div></section>
<div class="stripe" aria-hidden="true"></div>
<section class="proof" aria-label="Why people pick Fallon"><div class="w"><ul><li><b>4.6 stars on Google</b> from 9,002 reviews</li><li><b>Over 40,000 jobs a year</b> across South East Queensland</li><li><b>$88 call-out</b> with a home safety inspection</li></ul></div></section>
<section class="jobs"><div class="w"><h2>Where we've been lately</h2><ul class="jobs-l">{jobs}</ul></div></section>
{boxing}{book()}
<section class="van"><div class="w"><h2 class="sr">What we do</h2><p class="lead">It's all on the side of the van.</p><ul>{''.join(f'<li><a class="big" href="{B}services/#{i}">{t}</a></li> ' for i, t, *_ in TRADES)}</ul></div></section>
<section class="team"><div class="w team-g"><div class="team-t"><h2>It started with one sparky</h2><p class="lead">Neil Fallon was 21 when he started out as an electrician in Brisbane in 1962. The name on the van is still his.</p><p><a class="call" href="{B}about/">Read the story</a></p></div>
<figure class="t1">{img('vans', '50% 55%')}</figure><figure class="t2">{img('pool', '45% 40%')}</figure><figure class="t3">{img('hws', '50% 60%')}</figure><figure class="t4">{img('coffee', '70% 40%')}</figure></div></section>
<section><div class="w"><div class="rv-h"><h2>What people say</h2><a class="call" href="{B}reviews/">More reviews</a></div>{revs([REV[1], REV[0], REV[2], REV[3]])}</div></section>
{ask()}''')

    page('services', 'What we do | Fallon Solutions', 'Plumbing, hot water, electrical, air con, solar, security, carpentry and appliance repairs across South East Queensland.', f'''
<section class="ph"><div class="w g"><h1>One number for the whole house</h1><div><p class="lead">Eight kinds of tradie, all licensed for the work they do. {FEE}</p></div></div><div class="wide">{img('van', '30% 30%', 'data-drift')}</div></section><div class="stripe" aria-hidden="true"></div>
<section><div class="w">{''.join(f'<div class="tl" id="{i}"><h2 class="big">{t}</h2><div><p class="lead">{E(d)}</p><ul>' + ''.join(f'<li><a href="{x[1]}">{x[0]}</a></li>' if isinstance(x, tuple) else f'<li>{x}</li>' for x in items) + '</ul></div></div>' for i, t, d, items in TRADES)}</div></section>{ask()}''')

    for s, n, ph, pos, lead, items in PLUMB:
        page(f'services/{s}', f'{n} | Fallon Solutions', f'{lead} Ring {PHONE}.', f'''
<section><div class="w sp"><div><h1 class="big" style="font-size:clamp(42px,5.4vw,84px)">{n}</h1><p class="lead" style="margin:20px 0 28px">{E(lead)}</p>{acts('')}</div><figure>{img(ph, pos, 'fetchpriority="high"')}</figure></div></section>
<section class="team"><div class="w sp"><h2>What that covers</h2><ul>{''.join(f'<li>{E(x)}</li>' for x in items)}</ul></div></section>
{book()}{ask('Need it looked at?', 'Hot water' if s.startswith('hot') else 'Plumbing')}
<section><div class="w"><h2>Other plumbing we do</h2><div class="more">{''.join(f'<a href="{B}services/{a}/">{b}</a>' for a, b, *_ in PLUMB if a != s)}</div></div></section>''')

    page('reviews', 'Reviews | Fallon Solutions', 'Fallon Solutions is rated 4.6 on Google from 9,002 reviews.', f'''
<section class="ph"><div class="w g"><h1>4.6 stars, 9,002 reviews</h1><p class="lead">From Google. A lot of people mention their tradie by name, so you'll meet Wayne, Damien, Jesse and Josh below.</p></div></section>
{boxing}<section><div class="w">{revs(REV)}</div></section>{ask()}''')

    page('about', 'About | Fallon Solutions', 'Neil Fallon started out as a Brisbane electrician in 1962. Today Fallon Solutions does over 40,000 jobs a year.', f'''
<section class="ph"><div class="w g"><h1>It started with one sparky</h1><p class="lead">Fallon has been working on homes around Brisbane for more than 60 years. Plenty of our work is for people who have had us before.</p></div><div class="wide">{img('team', '50% 30%', 'data-drift')}</div></section><div class="stripe" aria-hidden="true"></div>
<section><div class="w"><dl class="hist">{''.join(f'<dt class="big">{y}</dt><dd><p class="lead">{t}</p></dd>' for y, t in (('1962', 'Neil T Fallon, 21, starts out as an electrical contractor in Brisbane. Appliance repairs and TV aerials follow.'), ('2005', 'Neil retires and sells to another local Brisbane family.'), ('2013', 'By now there are plumbers, sparkies and more, so Fallon Services becomes Fallon Solutions.'), ('Today', 'Over 40,000 jobs a year across Brisbane, the Gold Coast and the Sunshine Coast.')))}</dl></div></section>
<section class="team"><div class="w team-g"><div class="team-t"><h2>How we treat your place</h2><p class="lead">We turn up when we say we will. We ring first so you know we're on the way, we offer to clean up after ourselves, and we guarantee our work.</p></div>
<figure class="t1">{img('vans', '50% 55%')}</figure><figure class="t2">{img('pool', '45% 40%')}</figure><figure class="t3">{img('hws', '50% 60%')}</figure><figure class="t4">{img('coffee', '70% 40%')}</figure></div></section>{ask()}''')

    page('contact', 'Book a tradie | Fallon Solutions', f'Ring {PHONE} or send your booking.', f'''
{ask('Tell us what needs doing', lvl='h1')}{book()}
<section class="faq"><div class="w"><h2>Before you book</h2><details><summary>Do you do emergencies?</summary><p>Yes, day and night. Ring {PHONE} and don't wait for a reply to the form.</p></details><details><summary>What does the $88 cover?</summary><p>{FEE} The work itself is a separate fixed price that you approve first.</p></details><details><summary>Where do you work?</summary><p>Brisbane, Logan, Ipswich, Moreton Bay, Redlands, the Gold Coast and the Sunshine Coast.</p></details><details><summary>Can I pay it off?</summary><p>There are finance options for some work. Approval criteria, fees, terms and conditions apply, so ask when you book.</p></details></div></section>''')

    old = re.sub(r'<h3>Fallon Solutions \| Plumber in Mansfield, QLD</h3><p>.*?</p>', '<h3>Fallon Solutions | Plumbers, electricians and more in Brisbane</h3><p>Plumbing, electrical, air con and more across Brisbane, the Gold Coast and the Sunshine Coast. Ring 1300 762 260.</p>', old)
    body = old.split('<main>', 1)[1].split('</main>', 1)
    own = re.search(r'<style>\s*\.pg\{.*?</style>', old, re.S)
    if own:   # first run: take the page out of the shared design. Later runs find it already moved.
        css = own.group(0)[7:-8]
        css = ':root{--paper:#fff;--linen:var(--khaki-l);--r2:0;--s2:none}.pg .b{display:inline-flex;align-items:center;min-height:54px;padding:0 26px;background:var(--red);color:#fff;font:700 17px/1 var(--f);border:0;text-decoration:none;cursor:pointer}.ih h1{font-size:clamp(44px,6.4vw,100px)}.ih .lede{margin-top:18px;max-width:60ch}.ih .where{display:none}.tx{padding:24px;background:var(--khaki-l)}.tx-log{display:grid;gap:10px;margin-top:14px}.tx-b{padding:12px 16px;background:#fff;max-width:86%}.tx-b.me{justify-self:end;background:var(--blue);color:#fff}' + css
        page('plugged-in', "What's plugged in | Fallon Solutions", 'Samples of what can run behind the Fallon Solutions website.', body[0] + re.search(r"<script>document\.querySelector\('\[data-chat\]'\).*?</script>", old, re.S).group(0), extra=f'<style id="pg">{css}</style>')
    else:
        page('plugged-in', "What's plugged in | Fallon Solutions", 'Samples of what can run behind the Fallon Solutions website.', body[0], extra=re.search(r'<style id="pg">.*?</style>', old, re.S).group(0))
    print('built', ROOT)
main()
