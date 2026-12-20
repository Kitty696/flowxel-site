#!/usr/bin/env python3
"""Turn Higgsfield clips into the frames of a trade's full-screen scroll film (the demo home page hero).

  python3 tools/demo-builder/make_scroll.py <film-slug> build-a.mp4+build-b.mp4 [closing.mp4 ...]

Each argument is one scene. Clips joined with + share a keyframe (the last frame of one is the first of the next),
so they are butted together with no cut; scenes are cross-faded. Clips are read from tools/demo-builder/hf/scroll/<slug>/
(not in git; the masters stay in the Higgsfield library). Frames go to demo/_/film/<slug>/s/ (1440x810, every frame of the
24 a second master) and s/m/ (540x960 centre crop, 12 a second: the page blends between frames, so phones need half as many).
Prints the numbers to put in v9.py SCROLL.
"""
import glob, os, subprocess, sys

FPS, FADE, Q, QM = 24, 0.5, 56, 54
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def dur(path):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]))


def main():
    slug, scenes = sys.argv[1], [s.split('+') for s in sys.argv[2:]]
    src = os.path.join(HERE, 'hf', 'scroll', slug)
    out = os.path.join(ROOT, 'demo', '_', 'film', slug, 's')
    os.makedirs(os.path.join(out, 'm'), exist_ok=True)
    for old in glob.glob(os.path.join(out, 'f*.webp')) + glob.glob(os.path.join(out, 'm', 'f*.webp')):
        os.remove(old)
    inputs, parts, n, lengths = [], [], 0, []
    for si, clips in enumerate(scenes):
        labels, total = [], 0.0
        for ci, c in enumerate(clips):
            p = os.path.join(src, c)
            inputs += ['-i', p]
            trim = ',trim=start_frame=1,setpts=PTS-STARTPTS' if ci else ''  # drop the shared keyframe
            parts.append(f'[{n}:v]fps={FPS},scale=1920:1080,setsar=1,format=yuv420p{trim}[c{n}]')
            labels.append(f'[c{n}]'); total += dur(p) - (1.0 / FPS if ci else 0); n += 1
        parts.append((''.join(labels) + f'concat=n={len(labels)}:v=1:a=0,fps={FPS},settb=AVTB[s{si}]') if len(labels) > 1 else f'{labels[0]}settb=AVTB[s{si}]')
        lengths.append(total)
    cur, t = '[s0]', lengths[0]
    for si in range(1, len(scenes)):
        parts.append(f'{cur}[s{si}]xfade=transition=fade:duration={FADE}:offset={t - FADE:.3f}[x{si}]')
        cur, t = f'[x{si}]', t + lengths[si] - FADE
    parts.append(f'{cur}split[a][b];[a]scale=1440:810:flags=lanczos[d];[b]fps={FPS // 2},crop=608:1080,scale=540:960:flags=lanczos[m]')
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', ';'.join(parts),
        '-map', '[d]', '-c:v', 'libwebp', '-quality', str(Q), '-start_number', '1', os.path.join(out, 'f%03d.webp'),
        '-map', '[m]', '-c:v', 'libwebp', '-quality', str(QM), '-start_number', '1', os.path.join(out, 'm', 'f%03d.webp')])
    fr, mf = glob.glob(os.path.join(out, 'f*.webp')), glob.glob(os.path.join(out, 'm', 'f*.webp'))
    mb = lambda fs: sum(os.path.getsize(f) for f in fs) / 1e6
    print(f"dict(n={len(fr)}, nm={len(mf)}, secs='{len(fr) / FPS:.1f}')   desktop {mb(fr):.1f} MB, phone {mb(mf):.1f} MB")
    print('scene starts (s):', ', '.join(f'{x:.1f}' for x in [0] + [sum(lengths[:i]) - FADE * i for i in range(1, len(lengths))]))


if __name__ == '__main__':
    main()
