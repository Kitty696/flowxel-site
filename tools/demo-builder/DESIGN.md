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

## Contact form (two steps)

Modelled on Luxe Cleaning's quote form. Step 1: three equal rows, the trade's first three jobs, with "Something else?" opening the rest. A tap moves on. Step 2: name and phone, with an optional note folded away.
`v9.js` and `site.js` build it from the plain form in the page, so templates don't change and the full form still works without JS. "When?" is no longer asked, and nothing is sent for it unless the visitor picked a time earlier.
