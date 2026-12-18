"""Video per trade for the cinematic demos (hero loop + scroll film frames).
Every trade has its own clip, made for Flowxel in Higgsfield (Kling 4.5, 1080p, Dec 2026). We own these, so no stock licence applies.
Masters live in tools/demo-builder/hf/<id>.mp4 (not in git; download them from Evan's Higgsfield library).
An entry is (slug, kind, hero_id[, film_id]): film_id, when given, is a separate clip for the scroll film (the builder's
"house builds as you scroll" time-lapse). Older kinds still work: cv = Coverr, mk = Mixkit "Stock Video Free License" only.
Build the files with:  python3 make_films.py --force   (needs ffmpeg)"""

FILM_FRAMES = 48   # frames per scroll film (demo/_/film/<slug>/f01.webp ... f48.webp)

FILMS = {
    'Builder and carpenter':    ('builder', 'hf', 'builder', 'builder-film'),
    'Electrician':              ('electrician', 'hf', 'electrician'),
    'Painter':                  ('painter', 'hf', 'painter'),
    'Plumber':                  ('plumber', 'hf', 'plumber'),
    'Cabinet maker':            ('cabinet', 'hf', 'cabinet'),
    'Landscaping':              ('landscape', 'hf', 'landscape'),
    'Roofing':                  ('roofing', 'hf', 'roofing'),
    'Mechanic':                 ('mechanic', 'hf', 'mechanic'),
    'Bathroom and tiling':      ('bathroom', 'hf', 'bathroom'),
    'Concreter':                ('concreter', 'hf', 'concreter'),
    'Cleaner':                  ('cleaner', 'hf', 'cleaner'),
    'Handyman and maintenance': ('handyman', 'hf', 'handyman'),
    'Fencing':                  ('fencing', 'hf', 'fencing'),
    'Dog groomer':              ('groomer', 'hf', 'groomer'),
    'Air conditioning':         ('aircon', 'hf', 'aircon'),
    'Pressure cleaning':        ('pressure', 'hf', 'pressure'),
    'Car detailing':            ('detailing', 'hf', 'detailing'),
    'Lawn and garden':          ('lawn', 'hf', 'lawn'),
    'Sheds':                    ('sheds', 'hf', 'sheds'),
    'Removalist':               ('removalist', 'hf', 'removalist'),
    'Pest control':             ('pest', 'hf', 'pest'),
    'Flooring and coatings':    ('flooring', 'hf', 'flooring'),
    'Plastering and rendering': ('plaster', 'hf', 'plaster'),
    'Earthmoving':              ('earthmoving', 'hf', 'earthmoving'),
    'Tree services':            ('tree', 'hf', 'tree'),
    'Locksmith':                ('locksmith', 'hf', 'locksmith'),
    'Solar':                    ('solar', 'hf', 'solar'),
    'Carpet cleaning':          ('carpet', 'hf', 'carpet'),
    'Paving and driveways':     ('paving', 'hf', 'paving'),
    'Rubbish removal':          ('rubbish', 'hf', 'rubbish'),
    'Glazier':                  ('glazier', 'hf', 'glazier'),
    'Pools':                    ('pools', 'hf', 'pools'),
}

def film(trade):
    """'/demo/_/film/<slug>/' for a trade with a clip, else ''."""
    f = FILMS.get(trade)
    return f'/demo/_/film/{f[0]}/' if f else ''
