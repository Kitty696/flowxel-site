#!/usr/bin/env python3
"""Download each trade's clip (films.py) and write demo/_/film/<slug>/hero.mp4 + f01..fNN.webp."""
import os, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from films import FILMS, FILM_FRAMES
OUT = os.path.join(HERE, '..', '..', 'demo', '_', 'film')

HF = os.path.join(HERE, 'hf')   # Higgsfield masters (hf/<ident>.mp4), kept out of git

def src_url(kind, ident):
    if kind == 'hf': return os.path.join(HF, f'{ident}.mp4')
    return f'https://assets.mixkit.co/videos/{ident}/{ident}-720.mp4' if kind == 'mk' else f'https://cdn.coverr.co/videos/coverr-{ident}/720p.mp4'

def run(*a): subprocess.run(a, check=True)

for trade, (slug, kind, ident) in FILMS.items():
    d = os.path.join(OUT, slug)
    if os.path.exists(os.path.join(d, f'f{FILM_FRAMES:02d}.webp')) and '--force' not in sys.argv: continue
    os.makedirs(d, exist_ok=True)
    tmp = tempfile.mktemp(suffix='.mp4')
    if kind == 'hf': shutil.copyfile(src_url(kind, ident), tmp)
    else: run('curl', '-sfL', '-m', '120', '-A', 'Mozilla/5.0', '-o', tmp, src_url(kind, ident))
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], capture_output=True, text=True).stdout)
    length = min(dur, 9.0)
    crop = 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720'
    run('ffmpeg', '-v', 'error', '-y', '-i', tmp, '-t', f'{length:.2f}', '-an', '-vf', crop + ',fps=25', '-c:v', 'libx264', '-preset', 'slow',
        '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', os.path.join(d, 'hero.mp4'))
    fps = FILM_FRAMES / length
    run('ffmpeg', '-v', 'error', '-y', '-i', tmp, '-t', f'{length:.2f}', '-an',
        '-vf', f'fps={fps:.4f},scale=960:540:force_original_aspect_ratio=increase,crop=960:540', '-frames:v', str(FILM_FRAMES),
        '-c:v', 'libwebp', '-quality', '58', os.path.join(d, 'f%02d.webp'))
    os.remove(tmp)
    n = len([x for x in os.listdir(d) if x.endswith('.webp')])
    print(trade, slug, n, 'frames')
