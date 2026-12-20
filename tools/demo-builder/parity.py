#!/usr/bin/env python3
"""Check that the on-demand builder (worker/demo.js) makes the same pages as gen.py.
Run after changing either one:  python3 parity.py   (needs node)."""
import json, os, sys, subprocess, tempfile, hashlib, filecmp, difflib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gen
from trades import TRADES

G = {'ph': ['~AF1QipTestPhotoA', '~AF1QipTestPhotoB', '~AF1QipTestPhotoC'],
     'q': ['Great job, very professional and tidy. Would recommend to anyone.'],
     'rev': [['sam', 'Excellent service from start to finish, on time and friendly.'], ['jo', 'Fantastic work, really happy with the result and the price.'],
             ['lee', 'Highly recommend, honest and reliable tradie.'], ['kim', 'Was late and it was a bad experience.'],
             ['pat', 'We had a problem with the hot water for weeks. Josh was professional and explained everything clearly. He had it fixed within the hour. ' + 'Cannot fault the work at all and the price was fair too. ' * 6],
             ['al', 'Great bloke, but the quote took a while.'], ['vic', 'Came out on a Sunday. No dramas.']],
     'tp': ['hot water', 'blocked drain']}
LEADS = []
for i, t in enumerate(sorted(TRADES)):
    LEADS.append(({'Business': f'Test {t} Co', 'Trade': t, 'Town': 'Dubbo', 'State': ['NSW', 'QLD', 'VIC', 'WA'][i % 4],
                   'Phone': '0400 123 456', 'Google rating': ['4.9', '5', '4.2', ''][i % 4], 'Google reviews': ['37', '12', '9', ''][i % 4], 'Email': ['jo@test-co.com.au', '', 'not an email', ''][i % 4]},
                  dict(G, n=f'Test {t} Co', **({'logo': 'https://example.com/img/logo.png?a=1&b=2'} if i % 4 == 1 else {})) if i % 2 else {}))

for b, t in [('ACE PRO PAINTING GROUP', 'Painter'), ('mow worries lawns pty ltd', 'Gardener'), ('Watts-Up Electrical REC-12345', 'electrical'),
             ("Bob's Plumbing & Gas Pty. Ltd.", 'Plumbing & gas'), ('ab tree lopping', 'Tree lopper')]:
    LEADS.append(({'Business': b, 'Trade': t, 'Town': 'Wagga Wagga', 'State': 'VIC', 'Phone': '02 6921 0000', 'Google rating': '4.8', 'Google reviews': '6'}, {}))

# Businesses that aren't trades: the general layout, with and without their own services, Google photos and a market.
for i, (b, t, sv) in enumerate([('Corner Cup', 'Café', 'Coffee, Breakfast, catering; Cakes\nCoffee'), ('Bright Smile Dental', 'Dentist', ''), ('IT Fix', 'IT support', 'Repairs'),
                                ('Mainstreet Books', 'bookshop', 'New books, Second-hand, Kids, Stationery, Gift cards, Orders'), ('Whatever Pty Ltd', 'Other', ''), ('Peak Physio', 'Physiotherapist & sports massage clinic for everyone', 'Physio, Massage')]):
    lead = {'Business': b, 'Trade': t, 'Services': sv, 'Town': ['Orange', 'Boise', 'Bath'][i % 3], 'State': ['NSW', 'ID', 'Somerset'][i % 3], 'Phone': ['02 6360 0000', '(208) 555-0142', '07700 900123'][i % 3],
            'Google rating': ['4.9', ''][i % 2], 'Google reviews': ['41', ''][i % 2]}
    LEADS.append((lead, dict(G, n=b, logo='https://example.com/logo.png') if i % 2 == 0 else {}))

# US and UK leads: every trade in each market, with and without a state/county, licence and accreditations.
for mk, towns, phones in [('US', [('Boise', 'ID'), ('Austin', 'TX'), ('Spokane', 'WA'), ('Asheville', '')], ['(208) 555-0142', '512-555-0199', '+1 509 555 0100', '828 555 0123']),
                          ('UK', [('Harrogate', 'North Yorkshire'), ('Exeter', 'Devon'), ('Chester', ''), ('Bath', 'Somerset')], ['07700 900123', '01423 555000', '+44 7700 900456', '020 7946 0000'])]:
    for i, t in enumerate(sorted(TRADES)):
        town, st = towns[i % 4]
        lead = {'Business': f'{mk} {t} Co', 'Trade': t, 'Town': town, 'State': st, 'Phone': phones[i % 4],
                'Google rating': ['4.9', '', '4.7', '5'][i % 4], 'Google reviews': ['37', '', '8', '12'][i % 4],
                'Licence': ['', '123456', 'Gas Safe 654321', ''][i % 4], 'Accreditations': ['', 'TrustMark, Checkatrade', '', 'BBB A+; Angi Super Service'][i % 4]}
        if i % 3 == 0: lead['Market'] = mk
        LEADS.append((lead, dict(G, n=f'{mk} {t} Co') if i % 2 else {}))

def main():
    tmp = tempfile.mkdtemp()
    py, js = os.path.join(tmp, 'py'), os.path.join(tmp, 'js')
    for lead, g in LEADS: gen.build(lead, g, py)
    jobs = [{'lead': l, 'g': g, 'seed': int(hashlib.md5(gen.slugify(l['Business'] + ' ' + l['Town']).encode()).hexdigest(), 16) % 3} for l, g in LEADS]
    worker = os.path.join(HERE, '..', '..', 'worker', 'demo.js')
    code = ("import {build} from %s; import fs from 'fs'; import path from 'path';"
            "for (const j of JSON.parse(fs.readFileSync(0,'utf8'))) { const r = build(j.lead, j.g, {seed: j.seed});"
            " for (const [p, h] of Object.entries(r.pages)) { const d = path.join(%s, 'demo', r.slug, p); fs.mkdirSync(d, {recursive: true}); fs.writeFileSync(path.join(d, 'index.html'), h); } }"
            ) % (json.dumps('file://' + os.path.abspath(worker)), json.dumps(js))
    subprocess.run(['node', '--input-type=module', '-e', code], input=json.dumps(jobs).encode(), check=True)
    bad = 0; n = 0
    for root, _, files in os.walk(py):
        for f in files:
            a = os.path.join(root, f); b = a.replace(py, js, 1); n += 1
            if not os.path.exists(b): print('missing in JS:', b); bad += 1; continue
            if not filecmp.cmp(a, b, shallow=False):
                bad += 1
                if bad <= 3:
                    d = difflib.unified_diff(open(a).read().splitlines(), open(b).read().splitlines(), 'gen.py', 'demo.js', n=0, lineterm='')
                    print('\n'.join(list(d)[:12]))
    print(f'{n} pages compared, {bad} different')
    sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
