#!/usr/bin/env python3
"""Build one demo with the add-ons shown on it: python3 plug_in.py fallon.json ../..

The JSON file holds {"lead": {...}, "google": {...}} as for gen.py. On top of the normal pages this adds:
- the website chat on every page, in sample mode (chat.js, S.demo): it answers on the page and sends nothing;
- /demo/<slug>/plugged-in/, a page for the owner showing the missed-call text, the AI receptionist, the chat and the Google
  setup, linked from the preview bar.
Everything on that page is a sample. It must keep saying so: no text is sent and no call is answered from a demo."""
import glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gen, trades
from html import escape as E

CSS = """<style>
.pg{padding:clamp(64px,8vw,120px) 0;border-top:1px solid var(--line)}
.pg.d{background:var(--ink);color:var(--paper);border:0}.pg.d .lede,.pg.d .pg-n{color:rgba(255,255,255,.76)}
.pg.l{background:var(--linen);border:0}.pg.l .tx{background:var(--paper)}.pg.l .tx-b:not(.me){background:var(--linen)}
.pg .w{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(32px,6vw,96px);align-items:center}
.pg.f .w>div:first-child{order:2}
.pg h2{font-size:clamp(36px,4.4vw,60px);text-wrap:balance}
.pg .lede{margin-top:24px;max-width:42ch}.pg-n{margin-top:16px;font-size:15px;color:var(--mute);max-width:46ch}
.pg .b{margin-top:32px}.pg .tx-b{color:var(--ink)}.pg .tx-b.me{color:var(--paper)}
.pg-c{font-size:15px;font-weight:600;color:var(--mute)}
.pg .tx-b small{display:block;font-size:13px;font-weight:600;opacity:.72}
.pg-j{margin-top:16px;padding:24px;border-radius:var(--r2);background:var(--paper);color:var(--ink)}
.pg-j dl{display:grid;grid-template-columns:auto 1fr;gap:8px 24px;margin-top:16px}.pg-j dt{color:var(--mute)}.pg-j dd{font-weight:600}
.pg-g{padding:24px;border-radius:var(--r2);background:var(--paper);box-shadow:var(--s2)}
.pg-g p{font-size:15px;color:var(--mute)}.pg-g h3{font:500 22px/1.3 var(--f);letter-spacing:0;color:#1a0dab;margin:8px 0}
.pg-l{margin-top:24px;list-style:none}.pg-l li{padding:16px 0;border-top:1px solid var(--line)}
@media (max-width:960px){.pg .w{grid-template-columns:minmax(0,1fr)}.pg.f .w>div:first-child{order:0}}
</style>"""

DIR = '/demo/_/img/plumber/'   # our sample photos for the trade, swapped for the business's own when the JSON has "photos"

def bubbles(rows):
    return '<div class="tx-log">' + ''.join(f'<p class="tx-b{" me" if me else ""}">' + (f'<small>{E(who)}</small>' if who else '') + f'{E(t)}</p>' for me, who, t in rows) + '</div>'

def answers(name, phone, town, services, faq):
    names = ', '.join(s['name'][0].lower() + s['name'][1:] for s in services)
    low = {q.lower(): a for q, a in faq}
    def has(word): return next((a for q, a in low.items() if word in q), None)
    out = [['quote|price|cost|how much|call.?out fee', (has('fee') or 'You get a price before anything starts.') + ' Want to leave your details for a free quote?', 1]]
    for pat, word in (('emergenc|urgent|burst|flood|tonight|after.?hours|weekend', 'emergency'), ('licen|gas', 'licensed')):
        if has(word): out.append([pat, has(word)])
    return out + [['area|suburb|where|cover|come to|travel', f"We're in {town} and cover the places around it. Tell us your suburb and we'll let you know."],
                  ['what do you do|service|do you (do|fix|install)|help with|' + '|'.join(s['name'].split()[-1].lower() for s in services), f'We do {names}. What do you need a hand with?'],
                  ['book|call me|ring me|someone|contact|speak|talk', f'Leave your details here, or ring {phone}.', 1],
                  ['^(hi|hey|hello|g.?day)', "Hi. What's going on?"], ['thank|cheers', 'No worries.']]

def extras(name, phone, town, state, title, desc, base):
    sms = [(0, name, f"Hi, {name} missed your call. What do you need done, and what suburb are you in? Reply here and we'll get back to you shortly. Reply STOP to opt out."),
           (1, 'Customer', f'No hot water since this morning. We are in {town}.'), (0, name, "Thanks, got it. We'll ring you back shortly.")]
    ai = [(0, 'AI receptionist', f"Hi, thanks for calling {name}. I'm the AI assistant, and this call is recorded. How can I help?"),
          (1, 'Caller', 'Our hot water has gone cold and the tank is leaking.'), (0, 'AI receptionist', 'Sorry to hear that. Is the water still running out now, and what suburb are you in?'),
          (1, 'Caller', f"It's a slow drip. {town}."), (0, 'AI receptionist', "Thanks. What's the best name and number, and I'll pass this straight on?")]
    return f"""<main>
<section class="ih"><div class="w"><span class="where"><i></i>For the team at {E(name)}</span>
<h1>What&#39;s plugged in</h1>
<div class="ih-s"><p class="lede">The website is one part. This is what can run behind it, so a missed call or a late-night question still turns into a job.</p>
<p class="lede">Everything on this page is a sample. No calls are answered and no texts are sent from this preview.</p></div></div></section>
<section class="pg l"><div class="w"><div><h2>Miss a call, and they get a text</h2>
<p class="lede">If nobody picks up, the caller gets a text within moments asking what they need. Their reply comes to you.</p><p class="pg-n">SMS auto-reply. An optional add-on.</p></div>
<div class="tx"><p class="pg-c">Sample text conversation</p>{bubbles(sms)}</div></div></section>
<section class="pg d f"><div class="w"><div><h2>Or the phone gets answered</h2>
<p class="lede">An AI receptionist picks up when you can&#39;t, takes the job details and sends you a summary. It tells callers it is an AI and that the call is recorded.</p><p class="pg-n">AI receptionist. An optional add-on.</p></div>
<div><div class="tx"><p class="pg-c">Sample call</p>{bubbles(ai)}</div>
<div class="pg-j"><p class="pg-c">What you get after the call</p><dl><dt>Job</dt><dd>Hot water system leaking, no hot water</dd><dt>Where</dt><dd>{E(town)}</dd><dt>How urgent</dt><dd>Today</dd></dl></div></div></div></section>
<section class="pg"><div class="w"><div><h2>Questions answered on the site</h2>
<p class="lede">The chat answers from what is on the website and passes on the person&#39;s details. Try the sample.</p><button class="b" type="button" data-chat>Open the sample chat</button><p class="pg-n">Website chat. An optional add-on. This sample knows a few set answers. The live one uses AI.</p></div>
<div class="tx"><p class="pg-c">Things to ask it</p>{bubbles([(1, '', 'Do you do emergency call-outs?'), (1, '', 'How much is a quote?'), (1, '', 'What areas do you cover?')])}</div></div></section>
<section class="pg l f"><div class="w"><div><h2>Set up for Google</h2>
<p class="lede">Every page has its own title and description, and tells Google who you are, what you do and where.</p>
<ul class="pg-l"><li>Built in: page titles, business details and a page for each service.</li><li>Added when the site goes live: a sitemap, and the switch that lets Google list it. This preview is hidden from Google.</li><li>With the Google setup: your Google Business Profile and Search Console, with your OK.</li></ul></div>
<div class="pg-g"><p>Sample of how the home page could look in Google</p><h3>{E(title)}</h3><p>{E(desc)}</p><p class="pg-n">Google chooses what it shows and where. Nobody can promise a position.</p></div></div></section>
<section class="pg d"><div class="w"><div><h2>Want it on your site?</h2><p class="lede">Pick the website alone, or add any of these when you need them.</p></div>
<div><a class="b" href="https://flowxel.com/services">See what each one includes</a></div></div></section>
</main>
<script>document.querySelector('[data-chat]').addEventListener('click',function(){{var b=document.querySelector('.fxc-open');if(b)b.click();}});</script>"""

def own_photos(h, p, name, page):
    """The business's own photos in place of our sample ones. p: {services: [5], close, wide, team: [...]}, each photo [url, what it
    shows, where to keep the crop centred]. They load from the business's own website, so check them again before a demo is shown."""
    img = lambda r: f'<img src="{E(r[0])}" alt="{E(r[1])}" loading="lazy" style="object-position:{r[2]}">'
    deco = lambda r: re.sub(r' alt="[^"]*"', ' alt=""', img(r))
    d = re.escape(DIR)
    h = re.sub(rf'<video [^>]*(?:data-v|data-src)="{d}s\d\.mp4"[^>]*></video>', '', h)   # hover films of our sample plumber
    def swap(m):
        r = p['services'][int(m.group(1)) - 1]
        out = deco(r) if 'alt=""' in m.group(0) else img(r).replace(' loading="lazy"', '')
        return out.replace('<img ', '<img class="th" ', 1) if 'class="th"' in m.group(0) else out
    h = re.sub(rf'<img [^>]*src="{d}s(\d)\.webp"[^>]*>', swap, h)
    for f, r in (('st', p['close']), ('where', p['wide'])):
        h = re.sub(rf'<img [^>]*src="{d}{f}\.webp"[^>]*>', lambda m: img(r), h)
    before = {'index.html': '<section class="lc">', 'about/index.html': '<section class="q">'}.get(page)
    if before:
        assert before in h, page
        team = f'<section class="gl{" top" if page.startswith("about") else ""}"><div class="w"><h2>The {E(name.split()[0])} team</h2><div class="gl-g">' + ''.join(img(r) for r in p['team']) + '</div></div></section>\n\n'
        h = h.replace(before, team + before, 1)
    h = h.replace('Your logo, photos and prices go in before', 'Your prices and licence number go in before')
    old = 'Sample photos shown until your own are added.'
    assert old in h
    return h.replace(old, f'Photos of the team are from {E(name)}&#39;s own website. The films are samples.')

def main():
    conf, out = json.load(open(sys.argv[1])), sys.argv[2]
    lead, g = conf['lead'], conf['google']
    slug = gen.build(lead, g, out)[0]
    root = os.path.join(out, 'demo', slug); base = f'/demo/{slug}/'
    pk = trades.TRADES[trades.resolve(lead['Trade'])]
    name, phone, town = lead['Business'], lead['Phone'], lead['Town']
    home = open(os.path.join(root, 'index.html')).read()
    cut = lambda h, a, b: h.split(a, 1)[1].split(b, 1)[0]
    title, desc = cut(home, '<title>', '</title>'), cut(home, '<meta name="description" content="', '"')
    from html import unescape
    # the owner's page: the contact page's head, header and footer around its own content
    shell = open(os.path.join(root, 'contact', 'index.html')).read()
    head, rest = shell.split('<main>', 1); foot = rest.split('</main>', 1)[1]
    head = head.replace(cut(head, '<title>', '</title>'), E(f"What's plugged in | {name}")).replace(cut(head, '<meta name="description" content="', '"'), E(f'Samples of what can run behind the {name} website.')).replace('</head>', CSS + '\n</head>', 1)
    os.makedirs(os.path.join(root, 'plugged-in'), exist_ok=True)
    open(os.path.join(root, 'plugged-in', 'index.html'), 'w').write(head + extras(name, phone, town, lead['State'], unescape(title), unescape(desc), base) + foot)
    colour = lambda k: cut(home, f'--{k}:', ';' if k != 'deep' else '}')
    site = {'site': slug, 'name': name, 'phone': phone, 'accent': colour('a'), 'ink': colour('ink'), 'demo': answers(name, phone, town, pk['services'], pk['faq'])}
    tag = f'<script src="/chat.js?v=2" data-site="{E(json.dumps(site))}" defer></script>\n</body>'
    link = f'<span class="fx-a"><a class="go" href="{base}plugged-in/">See what&#39;s plugged in</a> <a class="go" href="https://flowxel.com/pay?site={slug}">Make it yours</a></span>'
    old = f'<a class="go" href="https://flowxel.com/pay?site={slug}">Make it yours</a>'
    n = 0
    for f in glob.glob(os.path.join(root, '**', 'index.html'), recursive=True):
        h = open(f).read(); assert h.count(old) == 1 and h.count('</body>') == 1, f
        h = h.replace(old, link).replace('</body>', tag).replace('</head>', '<style>.fxc-open{outline:1px solid rgba(255,255,255,.28);outline-offset:-1px}.fx-a{display:flex;gap:24px}@media (min-width:961px){.fh-r{bottom:56px}.fh-c{bottom:clamp(168px,24vh,240px)}}@media (max-width:960px){.fh-c{bottom:calc(188px + 100lvh - 100svh)}.fh-r{bottom:56px}}@media (max-width:700px){.fx .w>span:first-child{display:none}.fx-a{flex:1;justify-content:space-between}}</style></head>', 1)
        if conf.get('photos'): h = own_photos(h, conf['photos'], name, os.path.relpath(f, root))
        open(f, 'w').write(h); n += 1
    print(f'{base}: {n} pages')

if __name__ == '__main__': main()
