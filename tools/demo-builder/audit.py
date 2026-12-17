import re
CAT = [  # (regex on Google category, pack)
 (r'solar', 'Solar'), (r'locksmith|lock ?smith', 'Locksmith'), (r'\btree|arbor|stump', 'Tree services'),
 (r'carpet clean|upholster', 'Carpet cleaning'), (r'paving|paver', 'Paving and driveways'), (r'rubbish|junk|skip bin|waste removal', 'Rubbish removal'),
 (r'glass|glaz|shower screen', 'Glazier'), (r'\bpools?\b|pool clean|pool contractor', 'Pools'),
 (r'electric', 'Electrician'), (r'paint(?!.*protect)|painting|decorator', 'Painter'),
 (r'plumb|gas ?fitt|drainage|septic|wastewater', 'Plumber'), (r'roof|gutter', 'Roofing'),
 (r'cabinet|joiner|kitchen (remodel|supply|furniture)|wardrobe', 'Cabinet maker'),
 (r'air condition|hvac|heating|refrigerat', 'Air conditioning'),
 (r'landscap|irrigation|sprinkler|turf', 'Landscaping'), (r'gardener|lawn|garden', 'Lawn and garden'),
 (r'mechanic|auto repair|car repair|auto electric|diesel|auto (?!body)|car service|tyre|truck repair', 'Mechanic'),
 (r'tile|tiling|waterproof|bathroom', 'Bathroom and tiling'), (r'concrete', 'Concreter'),
 (r'pressure wash|power wash|soft wash|exterior clean|gutter clean', 'Pressure cleaning'),
 (r'car detail|car wash|paint protect|auto detail', 'Car detailing'),
 (r'clean|janitor|maid', 'Cleaner'), (r'handyman|property maint|maintenance', 'Handyman and maintenance'),
 (r'fenc|gate', 'Fencing'), (r'groom|pet ', 'Dog groomer'), (r'shed|carport|patio', 'Sheds'),
 (r'mov(er|ing)|removal', 'Removalist'), (r'pest|termite', 'Pest control'), (r'floor|epoxy|coating', 'Flooring and coatings'),
 (r'plaster|render|drywall', 'Plastering and rendering'), (r'excavat|earth ?work|earthmov|bobcat', 'Earthmoving'),
 (r'carpent|builder|construction|contractor|renovat|remodel', 'Builder and carpenter'),
]
NOT_SERVICE = r'hardware store|supplier|supply store|supplies|auto body|panel beat|registration|insurance|store$'
def cat_pack(cat):
    c = (cat or '').lower()
    if not c: return None
    for rx, p in CAT:
        if re.search(rx, c): return p
    return None

POS = re.compile(r"\b(great|excellent|recommend|happy|professional|amazing|fantastic|best|quality|thank|pleased|reliable|friendly|outstanding|impressed|perfect|wonderful|awesome|top|brilliant|love|helpful|efficient|prompt|punctual|beautiful|tidy|clean|honest|easy|stoked|exceptional|highly|superb|5 star|five star|legend|spot on|went above|on time)\b", re.I)
NEG = re.compile(r"\b(wish|wishes|but|however|although|though|unfortunately|disappoint|issue|problem|wasn'?t|didn'?t|not happy|poor|late|rude|never again|need to work|could have|should have|would have liked|complain|bad|worst|refund|damage)\b", re.I)
def good_quote(t):
    t = t.strip()
    return len(t) >= 25 and bool(POS.search(t)) and not NEG.search(t)

def cap_name(n):
    n = (n or '').strip()
    return n[:1].upper() + n[1:] if n else n

SMALL = {'and','of','the','&','n'}
def clean_name(n):
    n = n.replace('麓', "'").replace('’', "'").strip()
    n = re.sub(r'\s*\((EC|REC)[^)]*\)', '', n, flags=re.I)
    n = re.sub(r'\s+REC-?\d+', '', n, flags=re.I)
    n = re.sub(r'\s*\((Sam|mobile mechanics?|mobile mechanic)\)', '', n, flags=re.I)
    n = re.sub(r'\s+-\s+(by appointment only|electrician|concrete pumping|first rate roofing|carpentry,.*)$', '', n, flags=re.I)
    n = re.sub(r'\.com(\.au)?$', '', n, flags=re.I)
    n = re.sub(r'\s+(pty\.?\s*ltd\.?|pty|ltd|pvt\s+ltd|co\.?\s*ltd)\.?$', '', n, flags=re.I).strip()
    n = re.sub(r'\s+(pty\.?\s*ltd\.?)$', '', n, flags=re.I).strip()
    n = re.sub(r'(\w)&(\s)', r'\1 &\2', n)
    words = n.split()
    def fix(w, i):
        if w.lower() in SMALL and i > 0: return w.lower() if w != '&' else w
        if w.isupper() and (len(w) <= 3 or re.search(r'[:.0-9]', w)): return w  # acronyms like SBN, KVA, AM:PM
        if w.isupper() or w.islower(): return w[:1].upper() + w[1:].lower()
        return w
    allcaps = n.isupper(); alllow = n.islower()
    if allcaps or alllow:
        out = []
        for i, w in enumerate(words):
            if allcaps and len(w) <= 3 and w.isalpha() and w.lower() not in SMALL and i == 0: out.append(w)
            elif alllow and i == 0 and len(w) <= 3 and w.isalpha() and w not in ('aj','my'): out.append(w.upper())
            else: out.append(fix(w, i))
        n = ' '.join(out)
    else:
        out = []
        for i, w in enumerate(words):
            if w.isupper() and len(w) > 3 and not re.search(r'[:.0-9]', w): w = w[:1] + w[1:].lower()
            elif w[:1].islower() and (i == 0 or w.lower() not in SMALL): w = w[:1].upper() + w[1:]
            out.append(w)
        n = ' '.join(out)
    n = re.sub(r'\s+', ' ', n).strip()
    n = re.sub(r'^([A-Z][a-z])(?= )', lambda m: m.group(1).upper() if m.group(1).lower() not in ('my','me','we','go','up','on') else m.group(1), n)
    return n

def possessive(n):
    return n + "'" if n.endswith('s') else n + "'s"
