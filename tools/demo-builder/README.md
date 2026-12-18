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
2. They open `flowxel.com/start/<code>` on their phone and add their logo, photos, prices, areas, hours and domain.
   You get an email ("Flowxel - Details form answers" in n8n).
3. In the studio, Go live → **Load** next to their name fills everything in. Check it and press **Make it live**.
   Areas, hours, service changes and notes are listed for you to handle by hand.

Code: `worker/onboard-api.js` and `start/index.html`. Answers are kept in KV for a year (`obreq:`, `obans:`).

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

## Markets: Australia, USA and UK

Every demo is built for one market. `markets.py` holds what changes per market, and both builders use it (gen.py directly, worker/demo.js through demo-packs.js):

- **Words**: US spelling and terms (color, license, free estimate, ZIP code, move-out cleaning, junk removal, HVAC, drywall), UK terms (end-of-tenancy, consumer unit, sockets, tree surgeon, groundworks, painter and decorator). AU is the master and never changes.
- **Trades that work differently**: per-market services, FAQs and "what's wrong?" problems (UK plumber = Gas Safe boilers and central heating, US roofer = shingles and hail damage, UK mechanic = MOTs, US HVAC = furnaces and heat pumps, and so on).
- **Phone and address**: tel links in +1 / +44 / +61, "City or ZIP" / "Town or postcode" on forms, no state needed in the UK (county optional), schema.org country, html lang.
- **Trust**: the licence line uses the market's scheme (US `License #`, with state boards like CSLB; UK `Gas Safe reg.`, `NICEIC reg.`, `F-Gas cert.`, `MCS cert.`). A licence typed with its scheme ("Gas Safe 123456") is shown as given. `Accreditations` (comma separated, e.g. "Gas Safe registered, Checkatrade" or "BBB A+, Angi") show as chips under the hero buttons and in the footer. Nothing is claimed unless it is typed in.
- **Photos**: `stock.py` MSTOCK gives US and UK houses, roofs, gardens, fences and boilers where the AU photo would look wrong. `px:<id>` entries are Pexels photos (free for commercial use, no attribution).
- **Privacy page** (live sites): OAIC in AU, ICO in the UK, a general line in the US.

Which market: the lead's `Market` (AU, US or UK) if given, otherwise worked out from the state or county and the phone number (`market_of`), defaulting to AU. Demo Studio has a Market switch (Auto, Australia, USA, UK); Paste reads US and UK phones, states, counties and postcodes. Studio links take `&market=US`.

`samples.mjs` builds a sample per trade for each market; `studio/trades.json` lists them under `samples`, with local trade names (`labels`) and services (`servicesBy`). `parity.py` checks US and UK leads too.
