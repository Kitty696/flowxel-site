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

### The customer's own answers (worker/details.js)
The details form asks for jobs (a photo, what was done, suburb, product, service), every service, areas, hours, insurance, start year, brands,
memberships, reviews and a team photo. Studio's **Load** fills them in and Go live puts them on the site. An empty answer is never mentioned.
- Three or more described jobs make `/our-work/` and its menu link. A job with a service also shows on that service's page.
- Reviews the customer pasted in are never called Google reviews.
- Only live sites use any of this, so demos and `parity.py` are unchanged.
- `worker/site-numbers.js`: quote requests by month, visit and phone-tap counting (Umami, off until switched on in Studio), and a zip copy of a site.
- `n8n-build-step.js` takes the same answers as `jobs`, `brands`, `memberships` and `team_photo`. The CRM relay and the live workflow don't send them yet.
- Checks: `node tools/real-jobs/test.mjs`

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
  so the logo is read from the business's own website (an image marked "logo", else its touch icon). No website, no logo: the initials mark stays.
- On build, a Google match whose name doesn't look like the typed business is left out; pressing Find on Google uses it anyway.
- **Google Maps link from the lead list**: put it in the Studio's "Google Maps link" box, or on the Studio link as `&maps=<link>` (also read as
  `google_url`, `google_maps_url` or `maps_url`). When the link can be read it decides which listing is used; short maps.app.goo.gl links are followed.
  A link that only carries a `cid` number can't be read, so the business name and suburb are used instead.

## From a Google Maps link alone
- `POST /api/demo/build {"maps": "<link>"}`, or paste the link at `/studio/any/`. Anything also put on `lead` wins over what is worked out.
- `worker/google-api.js` follows short links (Google's own addresses only), reads the listing number in the link and picks the search result
  with that number. If none has it, nothing is built. It also asks for businesses with no street address, which Google leaves out by default.
- `worker/infer.js` asks Claude once: which of the trades, or none; what customers call it; services; suburbs; homes or businesses; urgent or
  not; what customers mention; which photos to use; colour. A service needs words copied from the evidence and a suburb must be named in it.
- A trade keeps its film, headline and colour. Its real services take the place of the standard ones they match, so pictures still fit.
  A specialist (window cleaner, fence hire, carpet shop) gets the general layout with its own services, not a trade's five.
- Costs about 5 US cents a business for the read (measured on 32 listings, Dec 2026), on top of the Google lookup and the wording.
- No key, or the call fails: Google's category decides, and the answer says so (`worked_out.by: "google"`).
- `infer: true` with `google` and `place` skips the second lookup. `infer: false` turns it off. `general: true` with a Trade means "this is not one of our trades".
- Check: `node tools/demo-builder/maps_test.mjs` (no internet needed).

## From their current website (any business, not only the trades)
- Demo Studio has a **Their current website** box. For a business that isn't one of the trades, the demo takes its services,
  wording, type of business, photos, logo and main colour from that site; the name, phone, town and email are filled in from it
  when they were left out. So a website address on its own is enough to build from. `Read website` shows what was found first.
- A trade keeps its trade pack, film and photos. From the website it only takes the logo and any missing contact details.
- `worker/site-read.js` opens their home page and up to three more (services, about, contact) once, as any visitor would.
  Photos are measured and only used when at least 700 by 400; a colour is only used when white text reads on it.
- `worker/ai-copy.js` is given the site's words and writes new wording in our voice. It may not carry over numbers, prices,
  hours, years, staff names, reviews or guarantees, even when their site states them. Needs `ANTHROPIC_API_KEY`; without it
  the photos, logo, colour and contact details are still used and the wording is the standard general wording.
- API: put `Website` on the lead sent to `/api/demo/build` (also read as `website`, `url`, `domain`). The answer's `website`
  says what was read and used. `site: false` skips the read. `POST /api/site/read {website}` is the Studio's preview.
- Studio link: add `&website=<address>`. Find on Google fills the box from the listing when it is empty.
- Check: `node tools/demo-builder/site_read_test.mjs` (no internet needed).
