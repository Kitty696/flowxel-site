#!/usr/bin/env python3
"""Write demo/_/film/<slug>/hero.mp4 (seamless loop) + f01..fNN.webp (scroll film) for each trade in films.py.
Higgsfield masters are read from hf/<id>.mp4; stock kinds (cv, mk) are downloaded. Add --force to rebuild existing ones, and slugs to do only those."""
import os, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from films import FILMS, FILM_FRAMES
OUT = os.path.join(HERE, '..', '..', 'demo', '_', 'film')
HF = os.path.join(HERE, 'hf')   # Higgsfield masters (hf/<id>.mp4), kept out of git
XF = 0.6                        # seconds of crossfade that join the hero loop's end back to its start

def src_url(kind, ident):
    if kind == 'hf': return os.path.join(HF, f'{ident}.mp4')
    return f'https://assets.mixkit.co/videos/{ident}/{ident}-720.mp4' if kind == 'mk' else f'https://cdn.coverr.co/videos/coverr-{ident}/720p.mp4'

def run(*a): subprocess.run(a, check=True)

def fetch(kind, ident):
    tmp = tempfile.mktemp(suffix='.mp4')
    if kind == 'hf': shutil.copyfile(src_url(kind, ident), tmp)
    else: run('curl', '-sfL', '-m', '120', '-A', 'Mozilla/5.0', '-o', tmp, src_url(kind, ident))
    return tmp

def duration(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)

def hero(src, dst):
    """1280x720 H.264 loop of up to 9s. The last XF seconds fade into the first frames, so the loop has no visible cut."""
    length = min(duration(src), 9.0)
    crop = 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=25,format=yuv420p'
    graph = (f'[0:v]{crop},split[a][b];[a]trim={XF}:{length:.2f},setpts=PTS-STARTPTS[body];'
             f'[b]trim=0:{XF},setpts=PTS-STARTPTS[head];[body][head]xfade=transition=fade:duration={XF}:offset={length - 2 * XF:.2f}[v]')
    run('ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', graph, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow',
        '-crf', '28', '-movflags', '+faststart', dst)

def frames(src, d):
    length = min(duration(src), 9.0)
    run('ffmpeg', '-v', 'error', '-y', '-i', src, '-t', f'{length:.2f}', '-an',
        '-vf', f'fps={FILM_FRAMES / length:.4f},scale=1024:576:force_original_aspect_ratio=increase,crop=1024:576', '-frames:v', str(FILM_FRAMES),
        '-c:v', 'libwebp', '-quality', '45', os.path.join(d, 'f%02d.webp'))

only = [a for a in sys.argv[1:] if not a.startswith('--')]   # optional slugs to rebuild, e.g. make_films.py --force builder
for trade, (slug, kind, ident, *rest) in FILMS.items():
    if only and slug not in only: continue
    d = os.path.join(OUT, slug)
    if os.path.exists(os.path.join(d, f'f{FILM_FRAMES:02d}.webp')) and '--force' not in sys.argv: continue
    os.makedirs(d, exist_ok=True)
    for f in os.listdir(d): os.remove(os.path.join(d, f))
    src = fetch(kind, ident)
    hero(src, os.path.join(d, 'hero.mp4'))
    film_src = fetch(kind, rest[0]) if rest else src
    frames(film_src, d)
    for p in {src, film_src}: os.remove(p)
    print(trade, slug, len([x for x in os.listdir(d) if x.endswith('.webp')]), 'frames')
