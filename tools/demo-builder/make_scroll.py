#!/usr/bin/env python3
"""Turn Higgsfield clips into the frames of a trade's full-screen scroll film (the demo home page hero).

  python3 tools/demo-builder/make_scroll.py <film-slug> build-a.mp4+build-b.mp4 [closing.mp4 ...]

Each argument is one scene. Clips joined with + share a keyframe (the last frame of one is the first of the next),
so they are butted together with no cut; scenes are cross-faded. Frames are packed 8 to a sheet (12 on phones). Clips are read from tools/demo-builder/hf/scroll/<slug>/
(not in git; the masters stay in the Higgsfield library). Frames go to demo/_/film/<slug>/s/ (1920x1080, every frame of the
24 a second master) and s/m/ (720x1280 centre crop, 12 a second: the page blends between frames, so phones need half as many).
Prints the numbers to put in v9.py SCROLL.
"""
import glob, os, subprocess, sys

FPS, FADE, Q, QM = 24, 0.5, 74, 70
FW, FH, MW, MH = 1920, 1080, 720, 1280   # one frame: desktop at the master's full size, phone a centre crop
MAX_MB, MAX_MB_M = 30.0, 6.0   # whole film, desktop and phone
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
    # Frames are packed into sheets (desktop 4x2, phone 6x2) so a trade is about 60 files, not 540: Cloudflare caps a site at 20,000 files.
    base = list(parts)
    def graph(fd, fm, soft):   # busy footage (trees, gravel) gets fewer frames (the page blends between them) and, last, a light denoise
        dn = 'hqdn3d=4:4:8:8,' if soft else ''
        return base + [f'{cur}split=4[a][b][pa][pb];[a]fps={fd},{dn}scale={FW}:{FH}:flags=lanczos,tile=4x2[d];[b]fps={fm},crop=608:1080,{dn}scale={MW}:{MH}:flags=lanczos,tile=6x2[m];'
                       f'[pa]trim=end_frame=1,scale={FW}:{FH}:flags=lanczos[pd];[pb]trim=end_frame=1,crop=608:1080,scale={MW}:{MH}:flags=lanczos[pm]']
    mb = lambda fs: sum(os.path.getsize(f) for f in fs) / 1e6
    total = round(sum(lengths) - FADE * (len(lengths) - 1), 3)
    MODES = [(24, 12, Q, QM, 0), (24, 12, 62, 60, 0), (12, 8, 72, 68, 0), (12, 8, 60, 58, 0), (12, 8, 48, 48, 0), (12, 8, 48, 48, 1)]
    i = 0
    while True:
        fd, fm, q, qm, soft = MODES[i]
        for old in glob.glob(os.path.join(out, 's*.webp')) + glob.glob(os.path.join(out, 'm', 's*.webp')):
            os.remove(old)
        subprocess.check_call(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', ';'.join(graph(fd, fm, soft)),
            '-map', '[d]', '-c:v', 'libwebp', '-quality', str(q), '-start_number', '1', os.path.join(out, 's%03d.webp'),
            '-map', '[m]', '-c:v', 'libwebp', '-quality', str(qm), '-start_number', '1', os.path.join(out, 'm', 's%03d.webp'),
            '-map', '[pd]', '-c:v', 'libwebp', '-quality', '84', '-frames:v', '1', os.path.join(out, 'f001.webp'),
            '-map', '[pm]', '-c:v', 'libwebp', '-quality', '82', '-frames:v', '1', os.path.join(out, 'm', 'f001.webp')])
        fr, mf = sorted(glob.glob(os.path.join(out, 's*.webp'))), sorted(glob.glob(os.path.join(out, 'm', 's*.webp')))
        over = max(mb(fr) / MAX_MB, mb(mf) / MAX_MB_M)
        if over <= 1 or i == len(MODES) - 1:
            break
        i = min(len(MODES) - 1, i + (3 if over > 3 and i == 0 else 2 if over > 1.8 and i < 2 else 1))
    n, nm = int(round(total * fd)), int(round(total * fm))
    print(f"dict(n={n}, nm={nm}, secs='{total:.1f}')   desktop {mb(fr):.1f} MB in {len(fr)} sheets, phone {mb(mf):.1f} MB in {len(mf)}   mode {MODES[i]}")
    print('scene starts (s):', ', '.join(f'{x:.1f}' for x in [0] + [sum(lengths[:i]) - FADE * i for i in range(1, len(lengths))]))


if __name__ == '__main__':
    main()
