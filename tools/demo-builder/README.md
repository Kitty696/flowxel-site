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
