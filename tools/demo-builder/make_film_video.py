#!/usr/bin/env python3
"""Cut a trade's scroll film as one video file for desktop: demo/_/film/<slug>/s/film.mp4.

  python3 tools/demo-builder/make_film_video.py <film-slug> a.mp4 b.mp4 c.mp4

The clips (4K upscales of the masters, read from tools/demo-builder/hf/scroll/<slug>/) share keyframes, so they are butted
together with the repeated frame dropped, exactly as make_scroll.py does: the film is the same length and the same frames
as the sheets, which phones and any browser that cannot play the file still use. The page seeks this file to the scroll
position, so a key frame comes every 6 frames to keep a seek cheap. Cloudflare serves files up to 25 MB: the rate is capped under that.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
W, H, FPS, MAX_MB = 2560, 1440, 24, 21.0


def main():
    slug, clips = sys.argv[1], sys.argv[2:]
    src = os.path.join(HERE, 'hf', 'scroll', slug)
    out = os.path.join(ROOT, 'demo', '_', 'film', slug, 's', 'film.mp4')
    inputs, parts, labels = [], [], []
    for i, c in enumerate(clips):
        inputs += ['-i', os.path.join(src, c)]
        trim = ',trim=start_frame=1,setpts=PTS-STARTPTS' if i else ''
        parts.append(f'[{i}:v]fps={FPS},scale={W}:{H}:flags=lanczos,setsar=1,format=yuv420p{trim}[c{i}]'); labels.append(f'[c{i}]')
    parts.append(''.join(labels) + f'concat=n={len(labels)}:v=1:a=0[v]')
    secs = (len(clips) * 5 * FPS + 1) / FPS
    rate = int(MAX_MB * 8000 / secs)   # kbit/s that fills the cap
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', ';'.join(parts), '-map', '[v]', '-an',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', f'{rate}k', '-bufsize', f'{rate * 2}k', '-g', '6', '-keyint_min', '6',
        '-sc_threshold', '0', '-bf', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out])
    print(f'{slug}: {os.path.getsize(out) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
