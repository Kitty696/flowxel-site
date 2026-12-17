#!/usr/bin/env python3
"""Upgrade demo pages built before v4 (Lucide icons, Motion) in place, without the original lead data.
Usage: python3 migrate_v4.py DEMO_DIR [OLD_ICONS_JSON]
Gives the same HTML that gen.py v4 writes for the same lead (checked with parity against old/new gen output)."""
import json, os, re, sys, html
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from trades import TRADES
from icons import ic, svc_icon, TRADE_ICON, STEP_ICONS, UI
import gen

# The icons v3 pages used, exactly as written.
OLD = {
 'phone': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
 'arr': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
 'star': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
 'check': '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
}
BY_SERVICES = {tuple(s['name'] for s in p['services']): k for k, p in TRADES.items()}
U = html.unescape

def trade_of(h):
    names = tuple(U(n) for n in re.findall(r'<li><a href="/demo/[^"]+/services/[^"]+/">(.*?)</a></li>', h.split('<footer', 1)[-1]))
    return BY_SERVICES.get(names)

def fact_kind(b, a):
    b = U(b)
    if b == 'Google rating': return 'rating'
    if b == 'Google reviews': return 'reviews'
    if b == 'In business since': return 'since'
    if b == 'Call or text': return 'call'
    if b.startswith('Based locally') or b.endswith('& surrounds') or b == 'And surrounds': return 'area'
    return 'lic'

def migrate(h):
    if 'site.css?v=4' in h: return h, None
    key = trade_of(h)
    if not key: return h, 'trade not found'
    pk = TRADES[key]
    for k, v in OLD.items(): h = h.replace(v, gen.I[k])
    h = h.replace('site.css?v=3', 'site.css?v=4').replace('site.js?v=3', 'site.js?v=4')
    h = h.replace('<span class="eyebrow">' + html.escape(pk['noun'][0].upper() + pk['noun'][1:]) + ' · ',
                  '<span class="eyebrow badge">' + ic(TRADE_ICON[pk['emoji']]) + html.escape(pk['noun'][0].upper() + pk['noun'][1:]) + ' · ', 1)
    si = lambda n: ic(svc_icon(U(n), pk['emoji']))
    h = re.sub(r'<div class="in"><span class="n">(0\d)</span><h3>(.*?)</h3>', lambda m: f'<div class="in"><span class="ic">{si(m[2])}</span><span class="n">{m[1]}</span><h3>{m[2]}</h3>', h)
    h = re.sub(r'<span class="k">0\d</span><div><h3>(.*?)</h3>', lambda m: f'<span class="k">{si(m[1])}</span><div><h3>{m[1]}</h3>', h)
    titles = [html.escape(a) for a, _ in gen.STEPS[pk['group']]]
    h = re.sub(r'<div class="step r"><h3>(.*?)</h3>', lambda m: f'<div class="step r"><span class="ic">{ic(STEP_ICONS[pk["group"]][titles.index(m[1])])}</span><h3>{m[1]}</h3>', h)
    h = re.sub(r'<div class="fact"><b>(.*?)</b><span>(.*?)</span></div>', lambda m: gen.fact(m[1], m[2], fact_kind(m[2], m[1])), h)
    return h, None

if __name__ == '__main__':
    root = sys.argv[1]
    done = skipped = 0
    for slug in sorted(os.listdir(root)):
        d = os.path.join(root, slug)
        if slug == '_' or not os.path.isdir(d): continue
        for dp, _, fs in os.walk(d):
            for f in fs:
                if not f.endswith('.html'): continue
                p = os.path.join(dp, f); h = open(p).read()
                n, err = migrate(h)
                if err: print('skip', p, err); skipped += 1
                elif n != h: open(p, 'w').write(n); done += 1
    print(done, 'pages upgraded,', skipped, 'skipped')
