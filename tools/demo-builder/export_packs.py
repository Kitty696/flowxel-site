#!/usr/bin/env python3
"""Regenerate worker/demo-packs.js from trades.py and stock.py (run after editing either)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from trades import TRADES, ALIASES, PROBLEMS
from stock import STOCK
from films import film, FILM_FRAMES
import gen, audit, icons
ICONS = {n: icons.ic(n) for n in icons.all_names()}
SVC_ICONS = {k: [icons.svc_icon(s['name'], p['emoji']) for s in p['services']] for k, p in TRADES.items()}
d = {'FILM': {t: film(t) for t in TRADES if film(t)}, 'FILM_FRAMES': FILM_FRAMES, 'TRADES': TRADES, 'ALIASES': ALIASES, 'PROBLEMS': PROBLEMS, 'STOCK': STOCK, 'STEPS': gen.STEPS, 'I': gen.I, 'URG': gen.URG,
     'LIC_TRADES': sorted(gen.LIC_TRADES), 'CAT': audit.CAT, 'POS': audit.POS.pattern, 'NEG': audit.NEG.pattern,
     'ICONS': ICONS, 'SVC_ICONS': SVC_ICONS, 'TRADE_ICON': icons.TRADE_ICON, 'STEP_ICONS': icons.STEP_ICONS, 'UI': icons.UI}
out = os.path.join(HERE, '..', '..', 'worker', 'demo-packs.js')
open(out, 'w').write('// Australian trade packs, stock photos and icons for the demo builder.\n// Generated from tools/demo-builder/trades.py and stock.py. Edit those, then regenerate.\nexport const PACKS = ' + json.dumps(d, ensure_ascii=False) + ';\n')
print('wrote', out)
