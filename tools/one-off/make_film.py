#!/usr/bin/env python3
"""Turn Higgsfield clips into the frames a one-off site's scroll film plays.

  python3 tools/one-off/make_film.py <client-slug> build-a.mp4+build-b.mp4 interior.mp4 aerial.mp4

Each argument is one scene. Clips joined with + share a keyframe (the last frame of one is the first
frame of the next), so they are butted together. Scenes are cross-faded into each other.
Clips are read from tools/one-off/hf/ (not in git; they stay in the Higgsfield library).
Frames go to one-off/<client-slug>/film/ (1600x900) and film/m/ (540x960, centre crop for phones).
Prints the frame count and length to put in the page's data-n and data-secs.
"""
import glob, os, subprocess, sys

FPS, FADE, Q, QM = 12, 0.5, 46, 50
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def dur(path):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path])
    return float(out)


def main():
    slug, scenes = sys.argv[1], [s.split('+') for s in sys.argv[2:]]
    out = os.path.join(ROOT, 'one-off', slug, 'film')
    os.makedirs(os.path.join(out, 'm'), exist_ok=True)
    for old in glob.glob(os.path.join(out, 'f*.webp')) + glob.glob(os.path.join(out, 'm', 'f*.webp')):
        os.remove(old)

    inputs, parts, n = [], [], 0
    lengths = []
    for si, clips in enumerate(scenes):
        labels, total = [], 0.0
        for ci, c in enumerate(clips):
            p = os.path.join(HERE, 'hf', c)
            inputs += ['-i', p]
            trim = ',trim=start_frame=1,setpts=PTS-STARTPTS' if ci else ''  # drop the shared keyframe
            parts.append(f'[{n}:v]fps={FPS},scale=1920:1080,setsar=1,format=yuv420p{trim}[c{n}]')
            labels.append(f'[c{n}]'); total += dur(p) - (1.0 / 24 if ci else 0); n += 1
        if len(labels) > 1:
            parts.append(''.join(labels) + f'concat=n={len(labels)}:v=1:a=0,fps={FPS},settb=AVTB[s{si}]')
        else:
            parts.append(f'{labels[0]}settb=AVTB[s{si}]')
        lengths.append(total)
    cur, t = '[s0]', lengths[0]
    for si in range(1, len(scenes)):
        parts.append(f'{cur}[s{si}]xfade=transition=fade:duration={FADE}:offset={t - FADE:.3f}[x{si}]')
        cur, t = f'[x{si}]', t + lengths[si] - FADE
    parts.append(f'{cur}split[a][b];[a]scale=1600:900:flags=lanczos[d];[b]crop=608:1080,scale=540:960:flags=lanczos[m]')
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', ';'.join(parts),
        '-map', '[d]', '-c:v', 'libwebp', '-quality', str(Q), '-start_number', '1', os.path.join(out, 'f%03d.webp'),
        '-map', '[m]', '-c:v', 'libwebp', '-quality', str(QM), '-start_number', '1', os.path.join(out, 'm', 'f%03d.webp')])
    frames = len(glob.glob(os.path.join(out, 'f*.webp')))
    size = sum(os.path.getsize(f) for f in glob.glob(os.path.join(out, 'f*.webp'))) / 1e6
    msize = sum(os.path.getsize(f) for f in glob.glob(os.path.join(out, 'm', 'f*.webp'))) / 1e6
    print(f'data-n="{frames}" data-secs="{frames / FPS:.1f}"  desktop {size:.1f} MB, phone {msize:.1f} MB')
    print('scene starts (s):', ', '.join(f'{x:.1f}' for x in [0] + [sum(lengths[:i]) - FADE * i for i in range(1, len(lengths))]))


if __name__ == '__main__':
    main()
