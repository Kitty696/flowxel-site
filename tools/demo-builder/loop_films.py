#!/usr/bin/env python3
"""Make the service hover films (demo/_/img/<slug>/s1..s3.mp4) loop with no jump.

  python3 tools/demo-builder/loop_films.py [slug ...]

A Kling clip ends somewhere else than it starts, so a plain loop jumps every five seconds. The last XF seconds are
cross-faded into the first frames (same trick as the hero loop in make_films.py). A film already under 4.8 s has been done.
"""
import glob, os, subprocess, sys

XF = 0.6
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))


def main():
    slugs = sys.argv[1:] or ['*']
    for s in slugs:
        for f in sorted(glob.glob(os.path.join(ROOT, 'demo', '_', 'img', s, 's[0-9].mp4'))):
            n = dur(f)
            if n < 4.8:
                continue
            tmp = f + '.tmp.mp4'
            fc = (f'[0:v]fps=24,format=yuv420p,split[a][b];[a]trim={XF}:{n:.3f},setpts=PTS-STARTPTS[body];'
                  f'[b]trim=0:{XF},setpts=PTS-STARTPTS[head];[body][head]xfade=transition=fade:duration={XF}:offset={n - 2 * XF:.3f}[v]')
            subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', f, '-filter_complex', fc, '-map', '[v]', '-an', '-c:v', 'libx264',
                                   '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp])
            os.replace(tmp, f)
            print(os.path.relpath(f, ROOT), f'{dur(f):.2f}s', os.path.getsize(f) // 1024, 'KB', flush=True)


if __name__ == '__main__':
    main()
