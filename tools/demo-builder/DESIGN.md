# Demo design rules (v9)

Read this before changing `demo/_/v9/v9.css`. The values live in the `:root` block at the top of that file.
Source: Evan's "Expensive Look" blueprint (Dec 2026), applied where it agrees with the Flowxel rules.

## Tokens
- Colour: `--paper` canvas and card surface, `--linen` / `--stone` blocks, `--ink` text and dark sections, `--deep` second dark, `--mute` grey, `--line` hairline, `--a` the trade's one accent. `--ink`, `--deep` and `--a` are set per trade.
- Corners: `--r` 8px controls and tags, `--r2` 12px cards and photos, `--r3` 16px large media. Circles use 50%.
- Shadows: `--s1` rest, `--s2` raised, `--s3` floating. Ink tinted, never above 16%.
- Motion: `--ease` on every transition. GSAP uses expo.out / expo.inOut.
- Type: two families (`--d` headlines, `--f` text). Fixed text sizes 13, 15, 17, 20, 22, 28. Headlines are fluid clamps.
- Spacing: padding, margin and gap are multiples of 8 (4 and 12 only inside small controls).

## Always
- One accent, on things you can click or small markers.
- A scrim under any words that sit on a photo or film (`rgba(8,12,16,…)`).
- Add a token before using a new value.

## Never
- Pure #fff or #000, a second accent, accent as a section background.
- Pill buttons, glass blur, decorative gradients, serif italics, bounce or spring motion.
- Invented reviews, prices, years in business, insurance or guarantees.

## Before it ships
Two scripts check most of this for you. Both must pass before a design or worker change goes live.
- `node tools/checks/design.mjs` reads the stylesheet, templates and wording.
- `node tools/checks/security.mjs` tries the 14 things a stranger tries first (in the security pull request).

By eye, on a computer and a phone, for anything the scripts can't see:

Does it look made by AI? (reel: "How to sell websites worth $30K with AI")
1. A real photo up top, of the trade, with the subject in the middle so phones still see it.
2. No colour-wash gradients, no gradient text, no glow, no emoji cards, no "AI" badge.
3. The headline says what they sell and where. No hype line.
4. The accent colour sits comfortably with the top photo.
5. No word alone on the last line of a headline.
6. Any number shown is real (from Google or the owner). No made-up "spots left".
7. One main button, and it says what happens: "Get a free quote".
8. The business name is the logo, with small corner details (trade and town line, stage counter).

Does it look expensive? (reel: "$500 vs $20,000 website")
1. Section transitions: sections arrive, they don't just stop and start (film stages, the dark sheet, the footer underneath).
2. Page transitions: clicking a menu link fades to the next page with the header staying put.
3. Parallax: photos glide inside their frames. Keep it subtle.
4. Scroll animations: words and photos come in as you reach them, once.
5. Cursor: the trade pointer follows exactly, no lag.
6. Media showcase: service panels play their films where you look.
7. Micro interactions: every button and link answers a hover and a press.
All of it must switch off under "reduce motion", and none of it may flicker on a phone.
