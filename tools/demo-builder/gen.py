#!/usr/bin/env python3
"""Flowxel trade demo generator (v2, Australian masters).
Usage: gen.py leads.json google.json OUTDIR
Writes OUTDIR/demo/_/site.css|js and OUTDIR/demo/<slug>/... (10 pages per business)."""
import json, re, sys, os, html, hashlib, shutil
from trades import pack, pack_key, TRADES, PROBLEMS, GENERAL, general_label, custom_services, gen_swap
import markets as MK
from markets import MARKETS, market_of, loc, mpack, mproblems
from urllib.parse import quote
from audit import cat_pack, NOT_SERVICE, good_quote, cap_name, clean_name, possessive
import difflib
OVERRIDE = {35:'Plumber',37:'Plumber',40:'Plastering and rendering',48:'Lawn and garden',57:'Handyman and maintenance',74:'Mechanic',82:'Concreter',
 118:'Lawn and garden',132:'Car detailing',133:'Electrician',168:'Lawn and garden',183:'Dog groomer',197:'Lawn and garden',204:'Plastering and rendering',
 224:'Car detailing',231:'Lawn and garden',249:'Plumber',294:'Cleaner',296:'Dog groomer',298:'Dog groomer'}  # reviewed by hand against Google category and name
NOT_FIT = {127:'Car body restorer, not a house painter', 209:'Hardware store, not a trade service', 211:'Panel beater, not a house painter',
 212:'Landscape supply yard, not a landscaper', 256:'Tile shop, not a tiler'}
NOTES = {}
from stock import stock
from films import film, film_ch, FILM_FRAMES
from icons import ic, svc_icon, TRADE_ICON, STEP_ICONS, UI
import v9

E = html.escape
HERE = os.path.dirname(os.path.abspath(__file__))

def slugify(s):
    s = s.lower().replace('&', ' and ')
    s = re.sub(r"[’'`]", '', s)
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return re.sub(r'-+', '-', s)

def tidy_name(n):
    n = n.strip()
    if n.isupper() and len(n) > 4:
        n = ' '.join(w if (len(w) <= 3 and w.isalpha() and w not in ('AND', 'THE', 'OF')) else w.capitalize() for w in n.split())
        n = n.replace(' And ', ' and ')
    n = re.sub(r'\s+(pty\.?\s*ltd\.?|pty|ltd|pvt\s+ltd)\.?$', '', n, flags=re.I).strip()
    n = re.sub(r'\s*\((EC|REC)[^)]*\)\s*', ' ', n).strip()
    return n

def initials(n):
    w = [x for x in re.split(r'[^A-Za-z0-9]+', n) if x and x.lower() not in ('and', 'the', 'of', 'co', 'services', 'pty', 'ltd', 'group')]
    if not w: return n[:2].upper()
    if len(w) == 1: return w[0][:2].upper() if not w[0].isupper() or len(w[0]) > 3 else w[0][:3]
    return (w[0][0] + w[1][0]).upper()

def hero_photo(html, url, name):
    """A business that isn't a trade and has its own photos opens on its own photo, not our sample film."""
    fig = f'<div class="stage ph"><div class="fl"><div class="panel"><img class="poster" src="{E(url)}" alt="{E(name)}"></div></div></div>\n</div>'
    html = re.sub(r'<div class="stage"[\s\S]*?<script type="application/json" class="stages">[\s\S]*?</script>', lambda m: fig, html, count=1)
    return re.sub(r'<link rel="preload" as="image" href="[^"]*f72\.webp"[^>]*>\n', '', html)

def photo(p, w=1600, h=1000):
    if p.startswith('~'): return f'https://lh3.googleusercontent.com/gps-cs-s/{p[1:]}=w{w}-h{h}-k-no'
    if re.match(r'https?://', p): return p
    return f'https://lh3.googleusercontent.com/{p}=w{w}-h{h}-k-no'

def clean_review(t):
    t = re.sub(r'\s+', ' ', t).strip().rstrip('…').strip()
    if len(t) > 60 and not re.search(r'[.!?)]$', t):
        m = list(re.finditer(r'[.!?](\s|$)', t))
        t = t[:m[-1].end()].strip() if m and m[-1].end() > 50 else t.rsplit(' ', 1)[0] + '…'
    return t

from audit import POS, NEG
def best_part(t):
    """A long Google review cut down to its best run of sentences (same as bestPart in worker/demo.js)."""
    if good_quote(t) and len(t) <= 280: return t
    parts = re.split(r'(?<=[.!?])\s+', t)
    start = next((i for i, x in enumerate(parts) if POS.search(x) and not NEG.search(x)), -1)
    if start < 0: return ''
    out = ''
    for x in parts[start:]:
        if NEG.search(x) or (out and len(out) + 1 + len(x) > 280): break
        out = out + ' ' + x if out else x
    if len(out) > 280:
        cut = out[:280]; k = cut.rfind(' ')
        out = (cut[:k] if k > 0 else cut) + '…'
    return out if len(out) >= 25 else ''

def tel(p, m='AU'):
    return MK.tel(p, m)

I = {
 'phone': ic('phone'),
 'arr': ic('arrow-right'),
 'star': ic('star').replace('fill="none"', 'fill="currentColor"'),
 'g': '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
 'check': ic('check'),
}
STARS = '<span class="stars" aria-hidden="true">' + I['star'] * 5 + '</span>'

# The heading of the second screen when the page opens on the scroll film (the film carries the H1).
CUR = {'drop': 'tap', 'brush': 'paint-roller'}   # desktop cursor icon where the trade badge icon isn't the clearest tool
KICK = {'urgent': 'Need it sorted <em>today?</em>', 'craft': 'Built to <em>last.</em>', 'service': 'Booked in <em>minutes.</em>', 'outdoor': 'Outside, <em>done right.</em>'}
STEPS = {
 'urgent': [("You ring or message", "Tell us what's going on. Photos help."), ("We give you a time and a price", "Before we start, not after."), ("We fix it", "Properly, so we're not back next month."), ("We clean up", "And show you what we did.")],
 'craft': [("You ring or message", "Tell us what you're after."), ("We come and measure", "It's free, and you get a written price."), ("We do the work", "With updates, so you know where it's at."), ("We walk through it with you", "Anything not right gets fixed before we leave.")],
 'outdoor': [("You ring or message", "Tell us what's going on. Photos help."), ("We come and look", "It's free, and you get a price on the spot or the next day."), ("We do the job", "On the day we said, with our own gear."), ("We clean up", "You get your yard back the way we found it.")],
 'service': [("You book", "Ring, text or use the form."), ("We lock in a time", "And tell you the price."), ("We do the job", "No fuss, no upsell."), ("Book again when you like", "Regulars get looked after.")],
}

def H1(biz, pk, d, seed):
    rating, n, town = d['rating'], d['reviews'], d['town']
    if rating >= 4.8 and n >= 5:
        v = [f"{E(town)}'s <em>5-star</em> {E(pk['noun'])}." if rating >= 4.95 else f"{E(town)}'s <em>{rating:.1f}-star</em> {E(pk['noun'])}.",
             f"Rated <em>{rating:.1f}</em> by {E(town)} locals.",
             f"The {E(pk['noun'])} {E(town)} <em>recommends</em>."]
        return v[seed % 3]
    return E(pk['head'])

def ld(c):
    d = {"@context": "https://schema.org", "@type": "LocalBusiness", "name": c['name'], "telephone": c['phone'],
         "address": {"@type": "PostalAddress", "addressLocality": c['town'], "addressRegion": c['state'], "addressCountry": MARKETS[c['m']]['country']}, "areaServed": c['town']}
    if c.get('rating') and c.get('reviews'): d["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": c['rating'], "reviewCount": c['reviews']}
    return '<script type="application/ld+json">' + json.dumps(d).replace('</', '<\\/') + '</script>'

def page(ctx, title, desc, body, active=''):
    c = ctx
    L, M = c['L'], MARKETS[c['m']]
    nav = ''.join(f'<a href="{c["base"]}{href}"{" aria-current=page" if k == active else ""}>{lab}</a>' for k, href, lab in
                  [('services', 'services/', 'Services'), ('reviews', 'reviews/', 'Reviews'), ('about', 'about/', 'About'), ('contact', 'contact/', 'Contact')])
    svc_links = ''.join(f'<li><a href="{c["base"]}services/{s["slug"]}/">{E(s["name"])}</a></li>' for s in c['services'])
    mark = f'<span class="mark logo"><img src="{E(c["logo"])}" alt=""></span>' if c.get('logo') else f'<span class="mark"><span>{E(c["ini"])}</span></span>'
    return f'''<!doctype html><html lang="{M['lang']}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)}</title><meta name="description" content="{E(desc)}"><meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="{c['ink']}"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23{c['ink'][1:]}'/%3E%3Ccircle cx='52' cy='52' r='16' fill='%23{c['accent'][1:]}'/%3E%3C/svg%3E">
<meta property="og:title" content="{E(c['name'])}"><meta property="og:description" content="{E(desc)}">{f'<meta property="og:image" content="{c["ph"][0]}">' if c['ph'] else ''}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="/demo/_/site.css?v=9">
<style>:root{{--a:{c['accent']};--ink:{c['ink']}}}</style>{ld(c)}</head><body class="g-{c['group']}{' has-open' if '<section class="open"' in body else ''}">
<div class="fx"><div class="wrap"><span><b>Preview built for {E(c['name'])}</b> <span class="t2">by Flowxel{', using your public Google profile' if not c['stock'] else ''}. Your logo, photos and prices go in before it&#39;s live.</span></span><a class="go" href="https://flowxel.com/pay?site={c['slug']}">Make it yours →</a></div></div>
<header class="hd"><div class="wrap"><a class="brand" href="{c['base']}">{mark}<span>{E(c['name'])}<small>{E(c['trade_label'])} · {E(c['town'])}</small></span></a>
<nav class="nav" id="nav">{nav}</nav><a class="btn" href="tel:{c['tel']}">{I['phone']}{E(c['phone'])}</a>
<button class="burger" aria-label="Menu" aria-controls="nav" aria-expanded="false"><i></i><i></i><i></i></button></div></header>
<main>{body}</main>
<footer class="ft"><div class="wrap"><div class="cols">
<div><a class="brand" href="{c['base']}" style="color:#fff">{mark}<span>{E(c['name'])}</span></a><p style="margin-top:16px;max-width:320px">{E(c['sub'])}</p></div>
<div><h4>Services</h4><ul>{svc_links}</ul></div>
<div><h4>Company</h4><ul><li><a href="{c['base']}about/">About</a></li><li><a href="{c['base']}reviews/">Reviews</a></li><li><a href="{c['base']}contact/">{L('Free quote')}</a></li></ul></div>
<div><h4>Contact</h4><ul><li><a href="tel:{c['tel']}">{E(c['phone'])}</a></li><li>{E(c['town_state'])} &amp; {L('surrounds')}</li>{f'<li>ABN {E(c["abn"])}</li>' if c['abn'] and M['abn'] else ''}{f'<li>{E(c["lic"])}</li>' if c.get('lic') else (f'<li class="licph">{E(c["lic_ph"])} added before going live</li>' if c.get('lic_needed') else '')}{''.join(f'<li>{E(b)}</li>' for b in c['badges'])}</ul></div>
</div><div class="base"><span>© {E(c['name'])}</span><span>Preview by <a href="https://flowxel.com" style="text-decoration:underline">Flowxel</a>. {'Sample photos shown until your own are added.' if c['stock'] else 'Photos and reviews are from this business&#39;s Google profile.'}</span></div></div></footer>
<div class="mbar"><a class="c" href="tel:{c['tel']}">{I['phone']}Call</a><a class="k" href="{c['base']}contact/">{L('Free quote')}</a></div>
<div class="lb" role="dialog" aria-label="Photo"><img alt=""></div>
<i class="cur" aria-hidden="true">{c['cur']}</i><a class="fcta" href="{c['base']}contact/">{L('Get a free quote')} {I['arr']}</a><script src="/demo/_/site.js?v=9" defer></script></body></html>'''

URG = {'urgent': ["Urgent, today", "This week", "Just planning"], 'craft': ["As soon as possible", "In the next month", "Just planning"],
       'outdoor': ["As soon as possible", "In the next month", "Just planning"], 'service': ["This week", "Next few weeks", "Just looking"]}
def quote_form(c):
    L, M = c['L'], MARKETS[c['m']]
    svc = ''.join(f'<label class="opt"><input type="radio" name="j" value="{E(s["name"])}"{" checked" if i == 0 else ""}><span>{E(s["name"])}</span></label>' for i, s in enumerate(c['services']))
    urg = ''.join(f'<label class="opt"><input type="radio" name="u" value="{E(u)}"{" checked" if i == 1 else ""}><span>{E(u)}</span></label>' for i, u in enumerate(L(x) for x in URG[c['group']]))
    return f'''<form class="qf wiz" action="#" novalidate data-step="1">
<div class="prog"><i></i></div><p class="stepno"><b>1</b> of 3</p>
<fieldset data-s="1"><legend>What do you need?</legend><div class="opts">{svc}<label class="opt"><input type="radio" name="j" value="Something else"><span>Something else</span></label></div></fieldset>
<fieldset data-s="2" hidden><legend>When do you need it?</legend><div class="opts">{urg}</div><label>{M['area']}<input name="s" placeholder="{E(c['town'])}"></label><label>Anything we should know?<textarea name="d" rows="2" placeholder="A short description helps us quote faster"></textarea></label></fieldset>
<fieldset data-s="3" hidden><legend>Where can we reach you?</legend><label>Name<input name="n" autocomplete="name"></label><label>Phone<input name="p" type="tel" autocomplete="tel" inputmode="tel"></label></fieldset>
<div class="navs"><button class="btn ghost2" type="button" data-back hidden>Back</button><button class="btn" type="button" data-next>Next {I['arr']}</button><button class="btn" type="submit" hidden>{L('Get my free quote')} {I['arr']}</button></div>
<p class="note">{L('On the live site this goes straight to')} {E(c['name'])} {L('by SMS and email.')}</p>
<div class="ok"><div class="tickc">{I['check']}</div><h3>Thanks, request sent.</h3><p class="note" style="margin-top:8px">This is a preview, so nothing was sent. On the live site {E(c['first_word'])} gets it instantly.</p></div></form>'''

def cta(c):
    L = c['L']
    return f'''<section class="s"><div class="wrap"><div class="cta r"><div><span class="eyebrow">{L('Free quote')}</span><h2 style="margin-top:14px">Tell us about the job.</h2>
<p class="lead">Send a few details and we'll get back to you with a time and a clear price. Prefer to talk? Call now.</p>
<div class="ph"><span style="color:rgba(255,255,255,.6);font-size:14px">Call {E(c['name'])}</span><a href="tel:{c['tel']}">{E(c['phone'])}</a></div></div>{quote_form(c)}</div></div></section>'''

def quotes_html(c, k=3, dark=True):
    out = []
    for name, text in c['quotes'][:k]:
        ini = (name[:1] or 'G').upper()
        out.append(f'<div class="q r"><p>“{E(text)}”</p><cite><span class="av">{E(ini)}</span>{E(name) if name else "Google review"} · {I["g"].replace("<svg", "<svg width=16 height=16")}</cite></div>')
    return ''.join(out)

LIC_TRADES = {'Electrician','Plumber','Builder and carpenter','Air conditioning','Roofing','Bathroom and tiling','Concreter','Pest control','Fencing','Painter','Cabinet maker','Plastering and rendering','Locksmith','Solar','Glazier'}
def lic_label(key, state):
    if key == 'Electrician':
        return {'VIC': 'REC', 'WA': 'EC', 'QLD': 'Electrical Contractor Licence', 'SA': 'Licence No.', 'TAS': 'Electrical Contractor Licence'}.get(state, 'Licence No.')
    if key == 'Air conditioning': return 'ARCtick Licence'
    if key == 'Locksmith': return 'Security Licence'
    if key == 'Solar': return 'Electrical Licence'
    if state == 'QLD': return 'QBCC Licence'
    return 'Licence No.'
def lic_from_name(n):
    m = re.search(r'\b(REC|EC)[\s-]?(\d{4,6})\b', n, re.I)
    return (m.group(1).upper(), m.group(2)) if m else None

def fact(a, b, k):
    return f'<div class="fact"><span class="ic">{ic(UI[k])}</span><b>{a}</b><span>{b}</span></div>'

def norm(s): return re.sub(r'[^a-z0-9 ]', '', clean_name(s).lower().replace('&', 'and'))
def sim(a, b): return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()

def build(lead, g, outdir, idx=None):
    notes = []
    name = clean_name(lead['Business'])
    if g and not g.get('err'):
        s1 = sim(lead['Business'], g.get('n', ''))
        if s1 < 0.5 and not (norm(g.get('n',''))[:8] and norm(g.get('n',''))[:8] in norm(lead['Business'])) and not (norm(lead['Business'])[:8] in norm(g.get('n',''))):
            notes.append(f"Google listing didn't clearly match ({g.get('n','')}), so its photos/reviews were not used")
            g = {}
    key = OVERRIDE.get(idx) or pack_key(lead['Trade'])
    cp = cat_pack(g.get('c')) if g else None
    if cp and cp != key and idx not in OVERRIDE:
        notes.append(f"Google category '{g.get('c')}' suggests {cp}, sheet says {lead['Trade']}")
    if key != pack_key(lead['Trade']): notes.append(f"Trade corrected to {key} (sheet said {lead['Trade']})")
    if g and re.search(NOT_SERVICE, (g.get('c') or '').lower()): notes.append(f"Not a service business? Google lists it as '{g.get('c')}'")
    m = market_of(lead)
    L = lambda x: loc(x, m)
    pk = mpack(key, m, TRADES)
    if key == GENERAL:   # not a trade: call it what it is, and list its own services when we were given them
        label = general_label(lead['Trade'])
        pk = dict(pk, noun=label if re.match(r'[A-Z]{2}', label) else label[0].lower() + label[1:], services=custom_services(lead.get('Services')) or pk['services'])
    town, state = lead['Town'].strip(), lead.get('State', '').strip()
    town_state = f'{town}, {state}' if state else town
    slug = slugify(lead['Business'] + ' ' + town)
    try: rating = float(lead.get('Google rating') or 0)
    except: rating = 0.0
    try: reviews = int(float(lead.get('Google reviews') or 0))
    except: reviews = 0
    raw = list(g.get('ph') or [])
    ph = [photo(p) for p in raw]
    is_stock = not ph
    if is_stock:
        ph = stock(lead['Trade'], m=m)
    quotes = [('', clean_review(q)) for q in (g.get('q') or []) if good_quote(q)]
    for n, t in (g.get('rev') or []):
        t = best_part(clean_review(t))
        if good_quote(t) and all(t[:40] != x[1][:40] for x in quotes): quotes.append((cap_name(n), t))
    dropped = len(g.get('q') or []) + len(g.get('rev') or []) - len(quotes)
    # put named reviews first for credibility
    quotes = [q for q in quotes if q[0]] + [q for q in quotes if not q[0]]
    abn_year = (lead.get('ABN registered') or '')[:4] if sim(lead.get('Name on register', ''), lead['Business']) >= 0.6 else ''
    seed = int(hashlib.md5(slug.encode()).hexdigest(), 16)
    services = [dict(s, slug=slugify(s['name']), icon=svc_icon(TRADES[key]['services'][i]['name'], pk['emoji'])) for i, s in enumerate(pk['services'])]
    trade_label = pk['noun'][0].upper() + pk['noun'][1:]
    c = dict(slug=slug, base=f'/demo/{slug}/', logo=g['logo'] if re.fullmatch(r'https://[^\s"\'<>]+', str(g.get('logo') or '')) else '', name=name, ini=initials(name), first_word=name.split()[0], town=town, state=state,
             phone=lead['Phone'], tel=tel(lead['Phone'], m), m=m, L=L, town_state=town_state, abn=lead.get('ABN', ''), accent=pk['accent'], ink=pk['ink'], sub=pk['sub'],
             services=services, ph=ph, quotes=quotes, trade_label=trade_label, stock=is_stock, group=pk['group'], rating=rating, reviews=reviews,
             cur=ic(CUR.get(pk['emoji'], TRADE_ICON[pk['emoji']])))
    if rating < 4.5 or reviews < 3:
        notes.append(f'Rating {rating} from {reviews} reviews kept off the headline')
        rating_ok = False
    else: rating_ok = True
    if not rating_ok: rating, reviews = 0.0, 0
    c['rating'], c['reviews'] = rating, reviews
    ln = lic_from_name(lead['Business']) or ((None, lead.get('Licence', '').strip()) if lead.get('Licence', '').strip() else None)
    lab = lic_label(key, state) if m == 'AU' else MK.lic_label(key, state, m)
    if ln and m != 'AU' and not ln[0] and re.search('[A-Za-z]{2}', ln[1]): c['lic'] = ln[1]   # "Gas Safe 123456", "CSLB #1012345": shown as given
    else: c['lic'] = (ln[0] or lab) + ' ' + ln[1] if ln else ''
    c['lic_needed'] = key in LIC_TRADES if m == 'AU' else key in MK.LIC_TRADES[m]
    c['lic_ph'] = MARKETS[m]['licno'] if m == 'AU' else lab
    c['badges'] = [b.strip()[:40] for b in re.split(r'[,;\n]', lead.get('Accreditations') or '') if b.strip()][:6]
    em = (lead.get('Email') or '').strip()
    c['email'] = em if re.fullmatch(r'[^\s@<>"]+@[^\s@<>"]+\.[a-zA-Z]{2,}', em) else ''
    if c['lic_needed'] and not c['lic']: notes.append('Licence number needed before going live')
    d = dict(rating=rating if rating_ok else 0, reviews=reviews if rating_ok else 0, town=town)
    h1 = H1(name, pk, d, seed)
    svc_h2 = E(pk['head']) if h1 != E(pk['head']) else f'Everything we do around {E(town)}.'  # never repeat the hero line
    topics = [t for t in (g.get('tp') or []) if 4 < len(t) < 40 and ' ' in t][:6]
    hero_bg = f'style="background-image:url(\'{ph[0]}\')"' if ph else ''
    top_q = quotes[0] if quotes else None
    proof = ''
    if rating_ok:
        proof = f'''<div class="proof r"><div class="top"><span class="num">{rating:.1f}</span><div>{STARS}<div class="cnt">{reviews} Google review{'s' if reviews != 1 else ''}</div></div></div>
{f'<blockquote>“{E(top_q[1][:170])}{"…" if len(top_q[1]) > 170 else ""}”<cite>{E(top_q[0] or "Google review")}</cite></blockquote>' if top_q else ''}</div>'''
    tick_items = [s['name'] for s in services] + [f'{town} & {L("surrounds")}', L('Free quotes')] + ([f'{rating:.1f}★ on Google'] if rating else [])
    tick = '<span>' + '</span><span>'.join(E(x) for x in tick_items) + '</span>'
    def card(i, s):
        pimg = ph[(i + 1) % len(ph)] if ph else ''
        cls = 'card r' + (' w' if i < 2 else '') + ('' if pimg else ' np')
        return f'<a class="{cls}" href="{c["base"]}services/{s["slug"]}/"><div class="ph" {f"style=\"background-image:url({chr(39)}{pimg}{chr(39)})\"" if pimg else ""}></div><span class="arr">{I["arr"]}</span><div class="in"><span class="ic">{ic(s["icon"])}</span><span class="n">0{i+1}</span><h3>{E(s["name"])}</h3><p>{E(s["blurb"])}</p></div></a>'
    cards = ''.join(card(i, s) for i, s in enumerate(services[:5]))
    steps = ''.join(f'<div class="step r"><span class="ic">{ic(STEP_ICONS[pk["group"]][k])}</span><h3>{E(L(a))}</h3><p>{E(L(b))}</p></div>' for k, (a, b) in enumerate(STEPS[pk['group']]))
    gal = ''
    if len(raw) >= 3:
        gal = '<section class="s"><div class="wrap"><div class="sh"><div><span class="eyebrow">Recent work</span><h2>Real jobs. Real photos.</h2></div><p class="lead">From ' + E(name) + "'s own Google profile.</p></div><div class=\"gal r\">" + ''.join(
            f'<button data-full="{photo(p, 2000, 1400)}" aria-label="Open photo {i+1}"><img src="{photo(p, 900, 700)}" alt="Job photo {i+1} by {E(name)}" loading="lazy"></button>'
            for i, p in enumerate(raw[:5])) + '</div></div></section>'
    facts = []
    if rating: facts.append((f'<span data-count="{rating:.1f}">{rating:.1f}</span>★', 'Google rating', 'rating'))
    if reviews: facts.append((f'<span data-count="{reviews}">{reviews}</span>', 'Google reviews', 'reviews'))
    if abn_year and abn_year.isdigit() and int(abn_year) <= 2024: facts.append((abn_year, 'In business since', 'since'))
    facts.append((E(town), f'Based locally, {E(state)}' if state else 'Based locally', 'area'))
    facts_html = ''.join(fact(a, b, k) for a, b, k in facts[:4])
    mapq = E(f'{lead["Business"]} {town} {state}').replace(' ', '+')
    faq = ''.join(f'<details><summary>{E(q)}</summary><p>{E(a)}</p></details>' for q, a in pk['faq'])
    bigq = ''
    if quotes:
        bigq = f'''<section class="s dark"><div class="wrap bigq"><div class="r"><span class="eyebrow">What customers say</span>
<div class="score" style="margin-top:20px">{f'<span data-count="{rating:.1f}">{rating:.1f}</span>' if rating else '★'}<small>{f"Average from {reviews} Google reviews." if reviews else "From Google reviews."}<br>{STARS}</small></div>
{('<div class="tags">' + ''.join(f'<span class="tag">{E(t)}</span>' for t in topics) + '</div>') if topics else ''}</div>
<div class="qs">{quotes_html(dict(c, quotes=c['quotes'][1:] if len(c['quotes']) > 3 else c['quotes']), 3)}</div></div></section>'''
    rail = ''
    if len(quotes) >= 4:
        items = ''.join(f'<div class="q"><p>“{E(t)}”</p><cite><span class="av">{E((n or "G")[:1].upper())}</span>{E(n or "Google review")}</cite></div>' for n, t in quotes)
        rail = f'<section class="s soft" style="padding:64px 0"><div class="wrap"><div class="sh r" style="margin-bottom:28px"><div><span class="eyebrow">Google reviews</span><h2 style="font-size:clamp(28px,3.4vw,40px)">More from happy customers.</h2></div></div></div><div class="rail" aria-label="Customer reviews"><div class="rail-in">{items}{items}</div></div></section>'
    # Each kind of trade gets its own home page: call-out trades lead with "what's wrong?", craft trades with their work,
    # booked services with a booking card, outdoor trades with big photos. The inner pages are shared.
    grp = pk['group']
    price = lambda s: f'<span class="price">{E(s["price"])}</span>' if s.get('price') else ''
    badge = f'<span class="eyebrow badge">{ic(TRADE_ICON[pk["emoji"]])}{E(trade_label)} · {E(town)} & {L("surrounds")}</span>'
    quote_btn = f'<a class="btn" href="{c["base"]}contact/">{L("Get a free quote")} {I["arr"]}</a>'
    accr = ('<div class="accr r">' + ''.join(f'<span>{I["check"]}{E(b)}</span>' for b in c['badges']) + '</div>') if c['badges'] else ''
    call_btn = lambda cls: f'<a class="btn {cls}" href="tel:{c["tel"]}">{I["phone"]}{E(c["phone"])}</a>'
    tick_row = f'<div class="tick" aria-hidden="true"><div>{tick}{tick}</div></div>'
    svc_head = f'<div class="sh r"><div><span class="eyebrow">Services</span><h2>{svc_h2}</h2></div><a class="btn dark" href="{c["base"]}services/">All services {I["arr"]}</a></div>'
    svc_sec = f'<section class="s"><div class="wrap">{svc_head}<div class="cards">{cards}</div></div></section>'
    steps_sec = f'<section class="s"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How it works</span><h2>Simple from the first call.</h2></div></div><div class="steps tl"><span class="tl-line"><i></i></span>{steps}</div></div></section>'
    area_sec = f'''<section class="s{' soft' if gal else ''}"><div class="wrap split"><div class="r"><span class="eyebrow">Service area</span><h2 style="margin-top:14px">Local to {E(town)}.</h2><p class="lead" style="margin-top:16px">Based in {E(town_state)}, and working across the {L('surrounding suburbs')}. Not sure if you're in the area? Just ask.</p><div class="facts">{facts_html}</div></div>
<div class="map r"><iframe loading="lazy" title="Map of {E(town)}" src="https://www.google.com/maps?q={mapq}&output=embed"></iframe></div></div></section>'''
    faq_sec = f'<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Questions</span><h2 style="margin-top:14px">Good to know.</h2></div><div class="r">{faq}</div></div></section>'
    tail = f'''{bigq}
{rail}
{steps_sec}
{gal}
{area_sec}
{faq_sec}
{cta(c)}'''
    # Cinematic layer (v7). Previews that use stock photos open on a full-screen film that plays as you scroll: the trade's
    # job going from before to after, with four chapter captions, like a showreel. A video band with the trade's loop sits
    # further down. A live site with its own photos keeps the photo hero and a photo film of how it works instead.
    FV = film(key) if is_stock else ''
    vid = ''
    chapters = ''.join(f'<li><span class="n">0{k+1}</span><span class="ic">{ic(STEP_ICONS[grp][k])}</span><h3>{E(L(a))}</h3><p>{E(L(b))}</p></li>' for k, (a, b) in enumerate(STEPS[grp]))
    film_src = f'data-src="{FV}" data-n="{FILM_FRAMES}"' if FV else f'data-ph="{E("|".join(ph[:4]))}"'
    film_sec = f'<section class="film" {film_src}><div class="film-stage"><canvas class="film-cv" aria-hidden="true"></canvas><div class="film-shade"></div><div class="wrap film-ui"><div class="film-head"><span class="eyebrow">How it works</span><h2>Simple from the <em>first call.</em></h2></div><ol class="film-ch">{chapters}</ol><div class="film-bar" aria-hidden="true"><i></i></div></div></div></section>' if (FV or ph) else steps_sec
    if FV:
        chs = film_ch(key)
        ch_li = ''.join(f'<li><span class="n">0{k+1} <i>/ 0{len(chs)}</i></span><h2>{E(a)} <em>{E(b)}</em></h2><p>{E(t)}</p></li>' for k, (a, b, t) in enumerate(chs))
        opener = (f'<section class="open" data-src="{FV}" data-n="{FILM_FRAMES}"><div class="open-stage" style="background-image:url(\'{FV}f01.webp\')">'
                  f'<canvas class="open-cv" aria-hidden="true"></canvas><div class="open-shade"></div><div class="wrap open-ui">'
                  f'<div class="open-t"><span class="open-k">{E(trade_label)} · {E(town)}</span><h1>{h1}</h1><p class="sub">{E(pk["sub"])}</p>'
                  f'<div class="ctas">{quote_btn}{call_btn("ghost")}</div></div><ol class="open-ch">{ch_li}</ol></div>'
                  f'<div class="open-rail" aria-hidden="true"><span>Scroll</span><b><i></i></b></div><span class="open-cue" aria-hidden="true">Scroll to watch</span></div></section>')
        band = (f'<section class="band"><video class="bgv" autoplay muted loop playsinline preload="none" aria-hidden="true"><source src="{FV}hero.mp4" type="video/mp4"></video>'
                f'<div class="wrap"><p class="band-q r">Local to {E(town)}. <em>Proud of every job.</em></p><a class="btn" href="{c["base"]}contact/">Get a free quote {I["arr"]}</a></div></section>')
        tail = tail.replace(steps_sec, band + steps_sec)
    else:
        tail = tail.replace(steps_sec, film_sec)
    pick = lambda k: ph[k % len(ph)] if ph else ''
    enc = lambda s: quote(s, safe="!'()*-._~")
    if grp == 'urgent':
        probs = ''.join(f'<a class="prob" href="{c["base"]}contact/?j={enc(services[si]["name"])}&amp;d={enc(lab)}"><span class="ic">{ic(services[si]["icon"])}</span><span>{E(lab)}</span>{I["arr"]}</a>' for lab, si in mproblems(key, m, PROBLEMS))
        lic = (f'<div class="ti"><span class="ic">{ic(UI["lic"])}</span><b>{E(c["lic"])}</b><span>{MARKETS[m]["licd"]} {E(pk["noun"])}</span></div>' if c['lic']
               else (f'<div class="ti licph"><span class="ic">{ic(UI["lic"])}</span><b>{E(c["lic_ph"])}</b><span>Shown here once it&#39;s added</span></div>' if c['lic_needed'] else ''))
        last = (f'<div class="ti"><span class="ic">{ic(UI["rating"])}</span><b>{rating:.1f} on Google</b><span>From {reviews} reviews</span></div>' if rating
                else f'<div class="ti"><span class="ic">{ic(UI["area"])}</span><b>Local to {E(town)}</b><span>And the {L("surrounding suburbs")}</span></div>')
        home = f'''<section class="hero hu{'' if ph else ' nophoto'}"><div class="bg" {hero_bg}>{vid}</div><div class="wrap"><div>
{badge}<h1>{h1}</h1><p class="sub">{E(pk['sub'])}</p>
<div class="ctas">{call_btn('call')}{quote_btn.replace('class="btn"', 'class="btn ghost"')}</div>{accr}</div>
<div class="sos r"><span class="k">Tell us what&#39;s wrong</span><h2>What do you need help with?</h2><div class="probs">{probs}</div><p class="fine">Not on the list? <a href="{c['base']}contact/">Send a quick request</a> or call <a href="tel:{c['tel']}">{E(c['phone'])}</a>.</p></div></div></section>
<section class="trust"><div class="wrap">{lic}<div class="ti"><span class="ic">{ic(STEP_ICONS['urgent'][1])}</span><b>Price agreed first</b><span>Before any work starts</span></div><div class="ti"><span class="ic">{ic(STEP_ICONS['urgent'][3])}</span><b>Left clean and tidy</b><span>We clean up after ourselves</span></div>{last}</div></section>
{svc_sec}
{tail}'''
    elif grp == 'craft':
        bento = ''.join(f'<div class="b b{k}"' + (f' style="background-image:url(\'{pick(k)}\')"' if pick(k) else '') + f'>{vid if k == 0 else ""}</div>' for k in range(3))
        home = f'''<section class="hero hc"><div class="wrap"><div class="hc-t">
{badge}<h1>{h1}</h1><p class="sub">{E(pk['sub'])}</p>
<div class="ctas">{quote_btn}{call_btn('line')}</div>{accr}{proof}</div>
<div class="bento r">{bento}<span class="chip">{ic(services[0]['icon'])}{E(services[0]['name'])}</span></div></div></section>
{tick_row}
{svc_sec}
<section class="s soft"><div class="wrap split"><div class="r"><span class="eyebrow">Your quote</span><h2 style="margin-top:14px">No guesswork. No surprises.</h2><p class="lead" style="margin-top:16px">{L('Every quote is written down and itemised')}, so you know exactly what you&#39;re paying for before we start.</p><div class="ctas" style="margin-top:28px">{quote_btn}</div></div>
<ul class="qinc r"><li>{I['check']}<span><b>{L('Itemised price')}</b>{L('Materials and labour, line by line.')}</span></li><li>{I['check']}<span><b>Start date and timeframe</b>When we can start and how long it takes.</span></li><li>{I['check']}<span><b>Exactly what&#39;s included</b>And what isn&#39;t, in plain English.</span></li><li>{I['check']}<span><b>{L('Licence and insurance') if c['lic_needed'] else 'Insurance'}</b>Details on the quote, ready to check.</span></li></ul></div></section>
{tail}'''
    elif grp == 'service':
        opts = ''.join(f'<option>{E(s["name"])}</option>' for s in services)
        when = ''.join(f'<label class="opt"><input type="radio" name="u" value="{E(u)}"{" checked" if i == 0 else ""}><span>{E(u)}</span></label>' for i, u in enumerate(L(x) for x in URG['service']))
        inc = ''.join(f'<a class="ig r" href="{c["base"]}services/{s["slug"]}/"><span class="ic">{ic(s["icon"])}</span><h3>{E(s["name"])}</h3><ul>' + ''.join(f'<li>{I["check"]}{E(x)}</li>' for x in s['inc']) + f'</ul>{price(s)}<span class="more">Details {I["arr"]}</span></a>' for s in services)
        home = f'''<section class="hero hs"><div class="bg" {hero_bg}>{vid}</div><div class="wrap"><div class="hs-t">
{badge}<h1>{h1}</h1><p class="sub">{E(pk['sub'])}</p>
<div class="ctas">{call_btn('line')}</div>{accr}{proof}</div>
<form class="book r" action="{c['base']}contact/" method="get"><span class="k">Book in</span><h2>Find a time that suits.</h2>
<label>What do you need?<select name="j">{opts}</select></label><label>{L('Your suburb')}<input name="s" placeholder="{E(town)}"></label>
<fieldset><legend>When?</legend><div class="opts">{when}</div></fieldset><button class="btn" type="submit">Check a time {I['arr']}</button><p class="fine">Or call <a href="tel:{c['tel']}">{E(c['phone'])}</a></p></form></div></section>
{tick_row}
<section class="s"><div class="wrap">{svc_head}<div class="incg">{inc}</div></div></section>
{tail}'''
    else:
        strip = ''.join(f'<a class="st r" href="{c["base"]}services/{s["slug"]}/"><div class="ph"' + (f' style="background-image:url(\'{pick(i + 1)}\')"' if pick(i + 1) else '') + f'></div><div class="in"><span class="n">0{i+1}</span><h3>{E(s["name"])}</h3><p>{E(s["blurb"])}</p>{price(s)}</div></a>' for i, s in enumerate(services))
        home = f'''<section class="hero ho{'' if ph else ' nophoto'}"><div class="bg" {hero_bg}>{vid}</div><div class="wrap"><div>
{badge}<h1>{h1}</h1><p class="sub">{E(pk['sub'])}</p>
<div class="ctas">{quote_btn}{call_btn('ghost')}</div>{accr}</div>{proof}</div><span class="cue" aria-hidden="true"></span></section>
<section class="s strip"><div class="wrap">{svc_head}</div><div class="strip-in">{strip}</div></section>
{tail}'''
    if FV:
        home = opener + home.replace(f'<h1>{h1}</h1>', f'<h2 class="kick">{KICK[grp]}</h2>', 1).replace('<section class="hero ', '<section class="hero after ', 1)
    pages = {}
    title_base = f'{name} | {trade_label} in {town_state}'
    # v9: the home page is the "flagship" layout for every trade (v9.py + v9_home.html). The v8 home above is no longer written here;
    # worker/demo.js still uses its copy for live client sites, which show their own photos instead of our demo film.
    v9x = dict(film=film(key), frames=FILM_FRAMES, chapters=film_ch(key), steps=STEPS[grp], quotes=quotes, raw=len(raw), raw_ph=len(raw),
                        gal=[(photo(p, 900, 700), f'Job photo {i+1} by {name}') for i, p in enumerate(raw[:5])], ld=ld(c), title=title_base,
                        desc=L(v9.copy_for(key, m)['lede'].replace('{town}', town) + f' Ring {c["phone"]}.'), town_state=town_state, abn=MARKETS[m]['abn'], urg=URG[grp], mapq=mapq, noun=pk['noun'])
    inner_bg = lambda k: f'style="background-image:url(\'{ph[k % len(ph)]}\')"' if ph else ''
    pv = f' data-v="{FV}hero.mp4"' if FV else ''   # inner page heroes play the trade's film loop
    li_img = lambda i: f' data-img="{ph[(i + 2) % len(ph)]}"' if ph else ''
    def ph_hero(k, eyebrow, h, lead_txt, crumb=''):
        return f'<section class="ph-hero"{pv}><div class="bg" {inner_bg(k)}></div><div class="wrap"><div class="crumb"><a href="{c["base"]}">Home</a>{crumb}</div><h1>{h}</h1><p class="lead" style="color:rgba(255,255,255,.8)">{lead_txt}</p></div></section>'
    lst = ''.join(f'<a href="{c["base"]}services/{s["slug"]}/" class="r"{li_img(i)}><span class="k">{ic(s["icon"])}</span><div><h3>{E(s["name"])}</h3><p>{E(s["blurb"])}</p></div><span class="arr" style="background:var(--soft);color:var(--ink);position:static">{I["arr"]}</span></a>' for i, s in enumerate(services))
    pages['services/'] = page(c, f'Services | {name}', pk['sub'], ph_hero(1, 'Services', 'Services', E(pk['sub']), ' / Services') + f'<section class="s"><div class="wrap"><div class="list">{lst}</div></div></section>' + cta(c), 'services')
    for i, s in enumerate(services):
        others = ''.join(f'<li><a href="{c["base"]}services/{o["slug"]}/" style="text-decoration:underline">{E(o["name"])}</a></li>' for o in services if o is not s)
        pimg = ph[(i + 2) % len(ph)] if ph else ''
        body = ph_hero(i + 2, '', E(s['name']), E(s['blurb']), f' / <a href="{c["base"]}services/">Services</a>') + f'''
<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">What's included</span><h2 style="margin-top:14px">{E(s['name'])} in {E(town)}.</h2>
<ul class="inc">{''.join(f"<li>{E(x)}</li>" for x in s['inc'])}</ul><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:32px"><a class="btn" href="{c['base']}contact/">{L('Get a free quote')} {I['arr']}</a><a class="btn dark" href="tel:{c['tel']}">{I['phone']}Call {E(c['phone'])}</a></div></div>
<div class="r">{f'<div class="photo"><img src="{pimg}" alt="{E(s["name"])} by {E(name)}"></div>' if pimg else ''}<div style="margin-top:28px"><h3>Other services</h3><ul style="margin-top:12px;display:grid;gap:8px;padding-left:18px">{others}</ul></div></div></div></section>
{('<section class="s dark"><div class="wrap"><div class="qs" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));display:grid">' + quotes_html(c, 2) + '</div></div></section>') if quotes else ''}{cta(c)}'''
        pages[f'services/{s["slug"]}/'] = page(c, f'{s["name"]} in {town} | {name}', s['blurb'], body, 'services')
    allq = ''.join(f'<div class="q"><p>“{E(t)}”</p><cite><span class="av">{E((n or "G")[:1].upper())}</span>{E(n or "Google review")}</cite></div>' for n, t in quotes)
    rv_lead = f'{rating:.1f} stars from {reviews} Google reviews.' if rating else 'What customers say on Google.'
    pages['reviews/'] = page(c, f'Reviews | {name}', rv_lead, ph_hero(0, '', 'Reviews', E(rv_lead) + ' ' + STARS, ' / Reviews') + (f'<section class="s soft"><div class="wrap"><div class="rv">{allq}</div><p style="margin-top:20px"><a class="btn dark" target="_blank" rel="noopener" href="https://www.google.com/maps?q={mapq}">Read them all on Google {I["arr"]}</a></p></div></section>' if quotes else '') + cta(c), 'reviews')
    about = f'''<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">About us</span><h2 style="margin-top:14px">Local {E(pk['plural'])} who do it properly.</h2>
<p class="lead" style="margin-top:18px">{E(name)} is a {E(pk['noun'])} based in {E(town_state)}. {E(pk['sub'])}</p>
<p class="lead" style="margin-top:14px">You deal with the people doing the work, get a clear price up front, and the job is finished the way it was promised.</p>
<div class="facts">{facts_html}</div></div><div class="r">{f'<div class="photo"><img src="{ph[-1]}" alt="{E(name)}"></div>' if ph else ''}</div></div></section>
<section class="s soft"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How we work</span><h2>What you can expect.</h2></div></div><div class="steps tl"><span class="tl-line"><i></i></span>{steps}</div></div></section>{cta(c)}'''
    pages['about/'] = page(c, f'About | {name}', f'{name}, {pk["noun"]} in {town}.', ph_hero(3, '', f'About {E(name)}', E(pk['sub']), ' / About') + about, 'about')
    contact = f'''<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Contact</span><h2 style="margin-top:14px">{L('Get a free quote')}.</h2><p class="lead" style="margin-top:16px">Send the form and we'll get back to you, or call now for a faster answer.</p>
<div class="facts">{fact(f'<a href="tel:{c["tel"]}">{E(c["phone"])}</a>', 'Call or text', 'call')}{fact(E(town), f'{E(state)} &amp; {L("surrounds")}' if state else L('And surrounds'), 'area')}{fact(E(c["lic"].split(" ")[-1]), E(" ".join(c["lic"].split(" ")[:-1])), 'lic') if c.get('lic') else ''}{fact(f'<a href="mailto:{E(c["email"])}">{E(c["email"])}</a>', 'Email', 'mail') if c['email'] else ''}</div>
<div class="map" style="margin-top:20px"><iframe loading="lazy" title="Map" src="https://www.google.com/maps?q={mapq}&output=embed"></iframe></div></div><div class="r">{quote_form(c)}</div></div></section>'''
    pages['contact/'] = page(c, f'{L("Free quote")} | {name}', f'{L("Get a free quote")} from {name}.', ph_hero(4, '', L('Free quote'), 'Usually a reply the same day.', ' / Contact') + contact, 'contact')
    pages.update(v9.pages(c, key, pk, v9x))   # v9 for every page: these replace the v8 pages built above
    if key == GENERAL and raw and '' in pages: pages[''] = hero_photo(pages[''], photo(raw[0], 1600, 1000), name)
    if key == GENERAL: pages = {k: gen_swap(v) for k, v in pages.items()}
    root = os.path.join(outdir, 'demo', slug)
    if os.path.isdir(root): shutil.rmtree(root)
    for k, v in pages.items():
        p = os.path.join(root, k)
        os.makedirs(p, exist_ok=True)
        open(os.path.join(p, 'index.html'), 'w').write(v)
    return slug, 0 if is_stock else len(ph), len(quotes), notes, key

if __name__ == '__main__':
    leads, gdata, out = sys.argv[1], sys.argv[2], sys.argv[3]
    L = json.load(open(leads)); G = json.load(open(gdata))
    os.makedirs(os.path.join(out, 'demo', '_'), exist_ok=True)
    shutil.copy(os.path.join(HERE, 'site.css'), os.path.join(out, 'demo', '_', 'site.css'))
    shutil.copy(os.path.join(HERE, 'site.js'), os.path.join(out, 'demo', '_', 'site.js'))
    shutil.copy(os.path.join(HERE, 'motion.js'), os.path.join(out, 'demo', '_', 'motion.js'))
    res = []
    for i, lead in enumerate(L):
        g = G.get(str(i)) or {}
        res.append((i,) + build(lead, g, out, i))
    json.dump(res, open(os.path.join(HERE, 'built.json'), 'w'), indent=0)
    print(len(res), 'built;', sum(1 for r in res if r[2]), 'with photos;', sum(1 for r in res if r[3]), 'with reviews')
