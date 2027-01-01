// Builds the made-up business used for practising the live demo, in the design new demos get. Run: node tools/live-demo/practice.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from '../../worker/demo.js';
const r = build({ Business: 'Gumnut Ridge Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0491 570 156' }, {}, { seed: 1 });
for (const [path, html] of Object.entries(r.pages)) {
  const dir = new URL(`../../demo/${r.slug}/${path}`, import.meta.url);
  if (path && !path.endsWith('/')) { writeFileSync(dir, html); continue; }
  mkdirSync(dir, { recursive: true }); writeFileSync(new URL('index.html', dir), html);
}
console.log(r.slug, Object.keys(r.pages).length, 'pages');
