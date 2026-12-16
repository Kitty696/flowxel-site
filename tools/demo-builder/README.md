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
