#!/usr/bin/env python3
"""Regenerate worker/demo-packs.js from trades.py and stock.py (run after editing either)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from trades import TRADES, ALIASES, PROBLEMS, GENERAL, SVC_BLURBS, GEN_SWAPS
from stock import STOCK, MSTOCK
import markets as MK
from films import film, FILM_FRAMES, FILM_CH, FILMS
import gen, audit, icons, v9
ICONS = {n: icons.ic(n) for n in icons.all_names()}
SVC_ICONS = {k: [icons.svc_icon(s['name'], p['emoji']) for s in p['services']] for k, p in TRADES.items()}
d = {'FILM': {t: film(t) for t in TRADES if film(t)}, 'FILM_FRAMES': FILM_FRAMES, 'FILM_CH': {t: FILM_CH[FILMS[t][0]] for t in TRADES if t in FILMS and FILMS[t][0] in FILM_CH}, 'TRADES': TRADES, 'GENERAL': GENERAL, 'SVC_BLURBS': SVC_BLURBS, 'GEN_SWAPS': GEN_SWAPS, 'ALIASES': ALIASES, 'PROBLEMS': PROBLEMS, 'STOCK': STOCK, 'STEPS': gen.STEPS, 'I': gen.I, 'URG': gen.URG,
     'LIC_TRADES': sorted(gen.LIC_TRADES), 'CAT': audit.CAT, 'POS': audit.POS.pattern, 'NEG': audit.NEG.pattern,
     'ICONS': ICONS, 'MSTOCK': MSTOCK,
     'MK': {'MARKETS': MK.MARKETS, 'PAT': MK.PAT, 'WORDS': MK.WORDS, 'OVERRIDES': MK.OVERRIDES, 'LIC': MK.LIC, 'US_STATE_LIC': MK.US_STATE_LIC,
            'LIC_TRADES': MK.LIC_TRADES, 'AU_STATES': MK.AU_STATES, 'US_STATES': MK.US_STATES, 'UK_PLACES': MK.UK_PLACES}, 'SVC_ICONS': SVC_ICONS, 'TRADE_ICON': icons.TRADE_ICON, 'STEP_ICONS': icons.STEP_ICONS, 'UI': icons.UI, 'V9': v9.V9}
out = os.path.join(HERE, '..', '..', 'worker', 'demo-packs.js')
open(out, 'w').write('// Trade packs (Australian masters plus US and UK market words), stock photos and icons for the demo builder.\n// Generated from tools/demo-builder/trades.py, markets.py and stock.py. Edit those, then regenerate.\nexport const PACKS = ' + json.dumps(d, ensure_ascii=False) + ';\n')
print('wrote', out)
