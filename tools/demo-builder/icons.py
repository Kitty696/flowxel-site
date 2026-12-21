"""Lucide icons for the demo sites (https://lucide.dev, ISC licence).

Icons are inlined as SVG, so demos load no icon font or extra files.
Which icon goes where is decided here; the SVG shapes live in icons_svg.py,
written by make_icons.py from the lucide-static package.
To use a new icon: add its Lucide name below, then run
  npm i lucide-static && python3 make_icons.py node_modules/lucide-static/icons
"""
import re
from icons_svg import SVG

# Our own drawings, for trades where Lucide has nothing that reads as the trade at cursor size.
OWN = {
    'tap': '<path d="M3 5v10" /><path d="M3 8h11a6 6 0 0 1 6 6v1h-4v-1a2 2 0 0 0-2-2H3" /><path d="M10 8V4" /><path d="M7 4h6" />'
           '<path d="M18 18.5c-.9 1.2-1.3 1.9-1.3 2.4a1.3 1.3 0 0 0 2.6 0c0-.5-.4-1.2-1.3-2.4z" />',
}
SVG = dict(SVG, **OWN)

def ic(name, cls='i'):
    return (f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{SVG[name]}</svg>')

# One icon per trade (trades.py "emoji" key -> Lucide name).
TRADE_ICON = {
    'bolt': 'zap', 'brush': 'paintbrush', 'hammer': 'hammer', 'drop': 'droplet', 'cabinet': 'archive', 'leaf': 'leaf',
    'roof': 'house', 'wrench': 'wrench', 'tile': 'grid-2x2', 'slab': 'brick-wall', 'sparkle': 'sparkles', 'toolbox': 'toolbox', 'shop': 'door-open',
    'fence': 'fence', 'paw': 'paw-print', 'snow': 'snowflake', 'spray': 'spray-can', 'car': 'car', 'shed': 'warehouse',
    'truck': 'truck', 'shield': 'shield-check', 'floor': 'layers', 'trowel': 'paint-roller', 'digger': 'tractor',
    'tree': 'trees', 'key': 'key-round', 'sun': 'sun', 'pave': 'brick-wall', 'pool': 'waves', 'glass': 'app-window',
}

# Service icons, matched on the service name in order. No match = the trade's icon.
SVC_RULES = [
    (r'de-shed', 'bubbles'), (r'garden shed|garage|workshop|carport', 'warehouse'), (r'approval', 'stamp'),
    (r'gutter', 'umbrella'), (r'clean-out', 'trash-2'), (r'pool clean', 'waves'), (r'feature wall', 'paintbrush'),
    (r'interior detail', 'car-front'), (r'ceramic', 'shield-check'), (r'paint correction', 'paintbrush'), (r'washes', 'droplets'),
    (r'driveway|path|paving|pool surround|relay', 'brick-wall'),
    (r'switchboard|fault|safety check', 'gauge'), (r'light', 'lightbulb'), (r'power point|data', 'plug'),
    (r'fan', 'fan'), (r'ev charger', 'plug-zap'), (r'batter', 'battery-charging'), (r'inverter', 'cable'),
    (r'solar panel', 'sun'), (r'drain', 'droplets'), (r'hot water', 'flame'), (r'gas', 'flame'),
    (r'tap|pipe|leak(?!s$)', 'droplet'), (r'kitchen|cabinet', 'cooking-pot'), (r'wardrobe|robe', 'shirt'),
    (r'vanit|bathroom|shower', 'bath'), (r'laundr|storage|packing', 'package'), (r'entertainment|study', 'tv'),
    (r'turf|lawn|mow', 'sprout'), (r'hedg|prun|trim', 'scissors'), (r'irrigation|reticulation', 'droplets'),
    (r'garden|green waste|mulch', 'leaf'), (r'stump|tree removal', 'axe'), (r'storm', 'cloud-lightning'),
    (r'\\broof', 'house'), (r'termite|pest', 'bug'), (r'rodent', 'rat'), (r'wasp|bee|bird', 'shield-alert'),
    (r'lockout', 'door-open'), (r'lock|rekey', 'lock-keyhole'), (r'key cutting', 'key-round'), (r'security', 'shield-check'),
    (r'safe', 'vault'), (r'mirror|splashback|glass|window', 'app-window'), (r'groom|bath & tidy', 'scissors'),
    (r'puppy', 'heart-handshake'), (r'nail', 'paw-print'), (r'logbook|servic', 'wrench'),
    (r'brake|suspension', 'disc'), (r'diagnos', 'search-check'), (r'roadworthy|pre-purchase|inspection', 'clipboard-check'),
    (r'tyre', 'car-front'), (r'detail|paint correction|ceramic|wash', 'sparkles'), (r'deck|pergola|patio|verandah', 'sun'),
    (r'renovat|extension', 'hard-hat'), (r'carpentry|framing', 'ruler'), (r'repair|maintenance', 'wrench'),
    (r'paint', 'paint-roller'), (r'fence|fencing|\\bgates?\\b', 'fence'),
    (r'slab|concrete|aggregate|epoxy', 'layers'), (r'tiling|tile|grout', 'grid-2x2'), (r'waterproof', 'umbrella'),
    (r'plaster|cornice|ceiling|render', 'paint-roller'), (r'timber|hybrid|floor', 'layers'),
    (r'excavat|site cut|trench|land clearing|machine', 'tractor'),     (r'office|commercial', 'building-2'), (r'end-of-lease|bond', 'key-round'), (r'clean', 'sparkles'),
    (r'stain|odour', 'spray-can'), (r'rug|upholster|furniture', 'sofa'), (r'removal|moves|deliver', 'truck'),
    (r'clean-out|waste|single item', 'trash-2'), (r'split system|ducted|aircon', 'snowflake'), (r'heating', 'thermometer-sun'),
    (r'green pool', 'droplets'), (r'equipment', 'wrench'), (r'pool', 'waves'), (r'flat-pack|install', 'drill'),
    (r'rental|strata|pre-sale', 'key-round'), (r'design|construction', 'ruler'), (r'odd|small|general', 'toolbox'),
]

def svc_icon(service_name, trade_emoji):
    s = service_name.lower()
    for pat, name in SVC_RULES:
        if re.search(pat, s): return name
    return TRADE_ICON.get(trade_emoji, 'wrench')

# "How it works" steps, one icon per step, by trade group.
STEP_ICONS = {
    'urgent': ['phone-call', 'calendar-clock', 'wrench', 'sparkles'],
    'craft': ['ruler', 'file-text', 'hammer', 'badge-check'],
    'outdoor': ['map-pin', 'clipboard-list', 'shovel', 'trash-2'],
    'service': ['calendar-check', 'message-square-quote', 'circle-check', 'repeat'],
}

# Small icons used across the page (key -> Lucide name).
UI = {'phone': 'phone', 'arr': 'arrow-right', 'check': 'check', 'rating': 'star', 'reviews': 'messages-square',
      'since': 'calendar', 'area': 'map-pin', 'lic': 'shield-check', 'call': 'phone-call', 'mail': 'mail'}

def all_names():
    names = set(TRADE_ICON.values()) | {n for _, n in SVC_RULES} | {n for v in STEP_ICONS.values() for n in v} | set(UI.values())
    names |= {'chevron-down', 'circle-check'}
    names |= set(OWN)
    return sorted(names)
