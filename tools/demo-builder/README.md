# Demo builder (not part of the public site)
Builds /demo/<slug>/ preview sites for the Call First list.
- leads.json: rows from the "Ranked leads - Call first" sheet
- google.json: Google profile data per lead (photos, review quotes), collected into the "Untitled form (Responses)" sheet
- Run: python3 load.py <sheet export json>; python3 gen.py leads.json google.json ../..

## Built on demand (n8n)
worker/demo.js is a JavaScript copy of gen.py that runs on flowxel.com.
POST https://flowxel.com/api/demo/build with `Authorization: Bearer <DEMO_BUILD_KEY>` and
`{"lead": {"Business","Trade","Town","State","Phone","ABN","Google rating","Google reviews"}, "google": {...optional}}`
builds the 10 pages into the DEMOS KV namespace and returns the link (https://flowxel.com/demo/<slug>/).
After changing trades.py or stock.py, run `python3 export_packs.py` so the worker uses the same wording.

## Design kit (v4)
- Icons: Lucide (lucide.dev), inlined as SVG. Which icon goes where is in icons.py (per trade, per service, per step);
  the shapes are in icons_svg.py. New icon: add the name in icons.py, then `npm i lucide-static && python3 make_icons.py node_modules/lucide-static/icons`.
- Components: shadcn/ui-style buttons, badges, radio cards, inputs and accordion in site.css (the "v4" block at the end).
- Motion: motion.js is a small Motion (motion.dev) build (motion-entry.js). site.js loads it beside itself and uses it for
  staggered reveals, the FAQ accordion and quote-form steps. Without it, or with reduced motion, the CSS versions run.
- After changing icons.py, run export_packs.py too. parity.py must still show 0 differences.
- migrate_v4.py upgraded the pages built before v4 in place (no lead data needed).

## Going live (worker/live-api.js)
Demo Studio's "Go live" panel posts to `/api/site/live` (same studio key). It builds the site with `build(lead, g, { live })`
in worker/demo.js: no preview banner or "Make it yours" link, `index,follow`, a privacy page, their logo, photos and prices,
and a quote form that posts to `/api/site-lead`. Live sites are kept in KV under `live:<slug>/` and served at
`flowxel.com/site/<slug>/`; with a domain, also at that domain's root (KV `host:<domain>` -> slug), with canonical links,
sitemap.xml and robots.txt. The domain must be added as a Custom Domain on the flowxel-site worker in Cloudflare.
Quote requests are stored in KV (`lead:<id>`); n8n "Flowxel - Live site quote requests" is pinged with the id,
fetches the lead from `/api/site-lead/<id>` (once) and emails the tradie. Live mode only exists in the JS builder;
gen.py makes demos only, and parity.py checks demo output.

## After they pay: the details form

1. In Demo Studio, fill in the business details, then Go live → **Make form link**, and text or email it to them.
   The "Flowxel - After payment" n8n workflow also puts this link in its welcome email.
2. They open `flowxel.com/start/<code>` on their phone and add their logo, photos, prices, areas, hours and domain,
   plus their Google listing, permission for Flowxel to manage it, and brand details for the review and brand kit.
   You get an email ("Flowxel - Details form answers" in n8n).
3. In the studio, Go live → **Load** next to their name fills everything in. Check it and press **Make it live**.
   It also lists what is still missing and gives you a kick-off brief to copy. Areas, hours, service changes, Google and brand answers are handled by hand.
   The CRM keeps the website details only; its note points here for the rest.

Code: `worker/onboard-api.js` and `start/index.html`. Answers are kept in KV for a year (`obreq:`, `obans:`).
Test: `node tools/kickoff-form/test.mjs`.

## Plug and play from a lead's details (Demo Studio)
- **Paste their details** at the top of flowxel.com/studio/ reads business, trade, phone, email, suburb, state, licence, ABN and Google rating out of whatever you paste: their text or email, an email signature, a Google listing, or a row copied from the leads sheet. The parser is `studio/lead-parse.js`; test it with node (`require('./studio/lead-parse.js').parseLead(text, trades)`).
- **Paste & build** reads the clipboard and builds straight away when business, trade, phone and suburb are all there. Tick "Build as soon as everything needed is there" to build on any paste.
- **Links from the sheet or CRM**: `/studio/?business=…&trade=…&phone=…&email=…&suburb=…&state=…` opens the studio filled in; add `&go=1` to build at once. Google Sheets example:
  `=HYPERLINK("https://flowxel.com/studio/?business="&ENCODEURL(A2)&"&trade="&ENCODEURL(B2)&"&phone="&ENCODEURL(C2)&"&suburb="&ENCODEURL(D2)&"&state="&E2&"&go=1","Build demo")`
- If you have their email, it shows on their demo's contact page, "Email it" sends the demo link, and it fills the Go live quote email.

## Cinematic layer (v6)

Every home page now has a hero video loop and a scroll film for "How it works": the section pins and plays as you scroll, one chapter at a time.

- `films.py` maps a trade to its clip folder in `demo/_/film/<slug>/` (`hero.mp4` plus 48 `.webp` frames). 13 trades have a clip; every other trade, and every live site with its own photos, gets a "photo film" that drifts through its photos instead. Stock video is only used on sites that use stock photos.
- `make_films.py` downloads the clips and cuts the video and frames with ffmpeg. Only use clips licensed for client websites: Coverr, or Mixkit clips under the "Stock Video Free License" (never "Restricted").
- To add a trade or swap a clip: edit `films.py`, run `python3 make_films.py`, then the usual export / samples / parity steps.
- Reduced motion and data saver get a still frame and no video.
## Their Google photos, reviews and logo (Demo Studio)
- The Studio's **Find on Google** (and every build with the box ticked) calls `POST /api/google/find` (worker/google-api.js), which looks the
  business up with Google's Places API and returns `google: { n, ph, rev, logo }` for `/api/demo/build`.
- Needs the Worker secret `GOOGLE_PLACES_KEY`: a Google Cloud API key with "Places API (New)" switched on. Without it the Studio says so and builds with sample photos.
- Google gives at most 5 reviews and 10 photos per business; only 4 and 5 star reviews with real wording are used. Google has no logo,
  so the logo is read from the business's own website by `worker/logo.js`: a picture marked "logo" in the header, the picture that links back to the home page, the logo named in the site's structured data, then its touch icon. Each one is opened and the first that really is a picture is used. No website, no logo: the name mark stays. Checks: `node tools/demo-builder/logo_test.mjs`.
- On build, a Google match whose name doesn't look like the typed business is left out; pressing Find on Google uses it anyway.
- **Google Maps link from the lead list**: put it in the Studio's "Google Maps link" box, or on the Studio link as `&maps=<link>` (also read as
  `google_url`, `google_maps_url` or `maps_url`). When the link can be read it decides which listing is used; short maps.app.goo.gl links are followed.
  A link that only carries a `cid` number can't be read, so the business name and suburb are used instead.

## Contact form: taps, not typing
- `demo/_/v9/v9.js` turns the contact page's form into one question a step: what they need, when, then name and phone.
  Tapping an answer moves on by itself; the note box stays closed until asked for. It is built from the plain form in
  `v9_inner.html`, so demos and live sites built earlier get it too, and the form still works with JS off.
- Field names are unchanged (`j`, `u`, `n`, `p`, `d`), so live sites send the same request to `/api/site-lead`.
