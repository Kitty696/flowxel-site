"""Stock video per trade for the cinematic demos (hero loop + scroll film frames).
Only clips whose licence allows use on client websites:
  cv = Coverr (coverr.co/license: free, commercial and client work, no attribution)
  mk = Mixkit clips under the "Stock Video Free License" (not the Restricted one).
  hf = our own AI clips made in Higgsfield (Kling), master at tools/demo-builder/hf/<id>.mp4 (not in git).
Trades with no clip here use a photo film made from their stock photos instead.
Build the files with:  python3 make_films.py   (needs ffmpeg and network)"""

FILM_FRAMES = 48   # frames per scroll film (demo/_/film/<slug>/f01.webp ... f48.webp)

FILMS = {
    'Plumber':                  ('plumber',   'cv', 'dripping-faucet-5085'),
    'Bathroom and tiling':      ('bathroom',  'mk', '10342'),
    'Builder and carpenter':    ('builder',   'cv', 'carpenter-sawing-wood-6348'),
    'Cabinet maker':            ('cabinet',   'mk', '39698'),
    'Handyman and maintenance': ('handyman',  'mk', '777'),
    'Mechanic':                 ('mechanic',  'mk', '4716'),
    'Painter':                  ('painter',   'cv', 'woman-painting-white-walls-8969'),
    'Cleaner':                  ('cleaner',   'cv', 'a-sweeping-the-house-with-a-broom-and-dustpan-4106'),
    'Landscaping':              ('landscape', 'mk', '4776'),
    'Lawn and garden':          ('lawn',      'mk', '10472'),
    'Pools':                    ('pools',     'mk', '4045'),
    'Tree services':            ('tree',      'cv', 'a-trunk-of-a-big-tree-5595'),
    'Rubbish removal':          ('rubbish',   'cv', 'cleaning-garbage-on-a-construction-site-6057'),
}

def film(trade):
    """'/demo/_/film/<slug>/' for a trade with a clip, else ''."""
    f = FILMS.get(trade)
    return f'/demo/_/film/{f[0]}/' if f else ''
