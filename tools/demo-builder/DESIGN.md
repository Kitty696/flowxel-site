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

## The seven details (Dec 2026)
Every demo is checked against these. They live in the shared `v9.css` and `v9.js`, so all v9 demos and live v9 sites get them.
1. Section transitions: `.lift`, a curved top that flattens with the scroll. The opening film stays put while the first section covers it.
2. Page transitions: `@view-transition` in v9.css. A tapped service photo grows into the next page's photo.
3. Parallax: `.dive-m`, `.aerial`, `.st-v`, gallery columns. Keep it subtle, 7% at most.
4. Scroll animations: the film, headings, steps and rows arrive as you reach them.
5. Cursor interactions: trade cursor, photo tilt, buttons that lean. Mouse only.
6. Media showcase: service panels, before and after, and gallery photos each uncover. Never just drop a photo in.
7. Micro interactions: rolling button words, pressed state, menu underline.

All of it is off with reduced motion, and the page still works without JS or without browser support.
