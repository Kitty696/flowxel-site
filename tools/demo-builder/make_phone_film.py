#!/usr/bin/env python3
"""Re-cut a trade's phone scroll film from its sharp desktop film file.

  python3 tools/demo-builder/make_phone_film.py [film-slug ...]      (no slug: every trade that has s/film.mp4)

The phone frames in demo/_/film/<slug>/s/m/ were first cut from the 1080p masters, so a phone's centre crop was only
608 pixels wide before being stretched to 720. s/film.mp4 is the 2560x1440 upscale, whose centre crop is 810 wide, so
the same 720x1280 frames cut from it are truly sharp. Same number of frames and sheets as before (v9.py SCROLL 'nm'),
so no page is rebuilt. A film that would come out much heavier than the old one is stepped down in quality, and left
as it was if it still cannot fit: a sharp film that loads late is worse than a soft one that is there.
"""
import glob, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
from v9 import SCROLL  # noqa: E402

MW, MH, PER = 720, 1280, 12
MAX_MB, GROW = 6.5, 1.5   # a film may be this big, or this many times its old size, whichever is larger


def mb(files):
    return sum(os.path.getsize(f) for f in files) / 1e6


def one(slug):
    out = os.path.join(ROOT, 'demo', '_', 'film', slug, 's')
    src, m = os.path.join(out, 'film.mp4'), os.path.join(out, 'm')
    cfg = SCROLL.get(f'/demo/_/film/{slug}/')
    if not cfg or not os.path.exists(src):
        return print(f'{slug}: no film file or not in SCROLL, left alone')
    nm, old = cfg['nm'], sorted(glob.glob(os.path.join(m, 's*.webp')))
    frames = int(subprocess.check_output(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', src]).split()[0])
    was = mb(old)
    limit, tmp = max(MAX_MB, was * GROW), tempfile.mkdtemp()
    try:
        for q in (70, 62, 54, 46):
            for f in glob.glob(os.path.join(tmp, '*')):
                os.remove(f)
            # pick nm frames spread evenly over the whole film, first frame to last, whatever the two frame rates are
            pick = f"select='eq(n,0)+gt(floor((n)*{nm - 1}/{frames - 1}+0.5),floor((n-1)*{nm - 1}/{frames - 1}+0.5))'"
            subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex',
                f'[0:v]{pick},crop=ih*9/16:ih,scale={MW}:{MH}:flags=lanczos,split[a][b];[a]tile=6x2[t];[b]trim=end_frame=1[p]',
                '-map', '[t]', '-fps_mode', 'passthrough', '-c:v', 'libwebp', '-quality', str(q), '-start_number', '1', os.path.join(tmp, 's%03d.webp'),
                '-map', '[p]', '-c:v', 'libwebp', '-quality', '82', '-frames:v', '1', os.path.join(tmp, 'f001.webp')])
            new = sorted(glob.glob(os.path.join(tmp, 's*.webp')))
            if len(new) != -(-nm // PER):
                return print(f'{slug}: got {len(new)} sheets, wanted {-(-nm // PER)}: left alone')
            if mb(new) <= limit:
                break
        else:
            return print(f'{slug}: {mb(new):.1f} MB even at quality 46 (old {was:.1f}): left alone')
        for f in old:
            os.remove(f)
        for f in new + [os.path.join(tmp, 'f001.webp')]:
            shutil.copy(f, os.path.join(m, os.path.basename(f)))
        print(f'{slug}: {was:.1f} -> {mb(new):.1f} MB, quality {q}, {nm} frames in {len(new)} sheets')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    for s in sys.argv[1:] or sorted(os.path.basename(os.path.dirname(os.path.dirname(p))) for p in glob.glob(os.path.join(ROOT, 'demo', '_', 'film', '*', 's', 'film.mp4'))):
        one(s)
