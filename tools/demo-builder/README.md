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
