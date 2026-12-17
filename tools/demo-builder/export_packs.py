#!/usr/bin/env python3
"""Regenerate worker/demo-packs.js from trades.py and stock.py (run after editing either)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from trades import TRADES, ALIASES
from stock import STOCK
import gen, audit
d = {'TRADES': TRADES, 'ALIASES': ALIASES, 'STOCK': STOCK, 'STEPS': gen.STEPS, 'I': gen.I, 'URG': gen.URG,
     'LIC_TRADES': sorted(gen.LIC_TRADES), 'CAT': audit.CAT, 'POS': audit.POS.pattern, 'NEG': audit.NEG.pattern}
out = os.path.join(HERE, '..', '..', 'worker', 'demo-packs.js')
open(out, 'w').write('// Australian trade packs, stock photos and icons for the demo builder.\n// Generated from tools/demo-builder/trades.py and stock.py. Edit those, then regenerate.\nexport const PACKS = ' + json.dumps(d, ensure_ascii=False) + ';\n')
print('wrote', out)
