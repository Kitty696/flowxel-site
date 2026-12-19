# Premium one-off sites

A one-off is a hand-finished site for one paying client. The page opens with a scroll film made for
that business (their job being built, the inside, then the reveal from the air), followed by a short
story page. The sample is `one-off/tallowwood-ridge-homes/` (a made-up builder in Orange NSW).

Shared files: `one-off/_/one.css` and `one-off/_/one.js` (film player, job panels, count-ups, form).
Per client: `one-off/<slug>/index.html`, `img/`, `film/`.

## The recipe

1. **Brief.** Business name, town, phone, 3 or 4 kinds of job, one job to feature, brand colours, logo,
   and any real photos. Real photos always beat generated ones: use them for the job panels and gallery.
2. **Keyframes** (Higgsfield, `nano_banana_3`, 16:9, 2k). Make the finished job first. Then make the
   earlier stages by editing that same picture (pass it as `image_references`) and telling it to keep
   the camera, horizon and trees where they are. Three keyframes is enough: before, halfway, finished.
   Add one interior and one aerial of the same job (aerial also from the finished picture).
3. **Clips** (`kling_4_5_preview`, 5 s, 1080p, 16:9). Before to halfway and halfway to finished, each with
   `start_image` and `end_image` set to the keyframes, prompted as a locked-off time-lapse. Because they
   share a keyframe they join with no cut. Then a slow push-in on the interior and a slow pull-back on
   the aerial, each from its `start_image`. Never slice a scroll film out of a clip that has cuts in it.
4. **Photos** (`nano_banana_3`, 4:5, 2k). Only for what the client cannot supply. Candid, documentary,
   nobody looking at the camera.
5. **Frames.** Put the clips in `tools/one-off/hf/` (not in git) and run
   `python3 tools/one-off/make_film.py <slug> build-a.mp4+build-b.mp4 interior.mp4 aerial.mp4`.
   It prints the `data-n` and `data-secs` for the page and where each scene starts.
6. **Page.** Copy the sample folder, set the four colours in the `<style>` at the top, rewrite the copy
   in the client's voice, and set each chapter's `data-at` / `data-to` and each stage's `data-t` to the
   second in the film where it happens.
7. **Check** at 1440 wide and on a phone, then push. Preview: `https://<branch>-flowxel-site.evanmisra0.workers.dev/one-off/<slug>/`.

## What the sample cost

58 Higgsfield credits: 11 photos and keyframes (0.75 each) plus 4 five-second clips (12.5 each).
`tallowwood.json` has the prompts worth reusing. Allow about 100 per client for a retake or two.

## Rules that carry over from the demos

No invented reviews, prices or years in business on a real client's site. The sample's figures are
labelled as made up in its footer. Hook the quote form to `/api/site-lead` when a real one goes live.
