// Builds one sample demo per trade (demo/<made-up name>-<trade>-<town>/) and the trade list the Demo Studio reads
// (studio/trades.json). Run after export_packs.py:  node tools/demo-builder/samples.mjs
// Samples use made-up business names, no rating and stock photos, so they claim nothing about a real business.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build, TRADE_NAMES, pack } from '../../worker/demo.js';
import { PACKS } from '../../worker/demo-packs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOWNS = [['Dubbo', 'NSW'], ['Ballarat', 'VIC'], ['Toowoomba', 'QLD'], ['Bunbury', 'WA'], ['Mount Gambier', 'SA'], ['Tamworth', 'NSW'],
  ['Bendigo', 'VIC'], ['Mackay', 'QLD'], ['Geraldton', 'WA'], ['Wagga Wagga', 'NSW'], ['Launceston', 'TAS'], ['Port Macquarie', 'NSW']];
const NAMES = ['Ironbark', 'Redgum', 'Blue Gum', 'Coastline', 'Ridgeway', 'Southern Cross', 'Wattle', 'Banksia', 'Northline', 'Saltbush',
  'Riverbend', 'Granite', 'Bluestone', 'Kookaburra', 'Highfield', 'Westwind'];
const title = (s) => s.replace(/\b[a-z]/g, (m) => m.toUpperCase());
const aliases = {};
for (const [a, v] of Object.entries(PACKS.ALIASES)) (aliases[v] = aliases[v] || []).push(a);

const list = [];
TRADE_NAMES.forEach((trade, i) => {
  const pk = pack(trade);
  const [town, state] = TOWNS[i % TOWNS.length];
  const business = `${NAMES[i % NAMES.length]} ${title(pk.plural)}`;
  const r = build({ Business: business, Trade: trade, Town: town, State: state, Phone: '0400 000 000' }, {}, { seed: 0 });
  const base = path.join(ROOT, 'demo', r.slug);
  fs.rmSync(base, { recursive: true, force: true });
  for (const [p, html] of Object.entries(r.pages)) {
    fs.mkdirSync(path.join(base, p), { recursive: true });
    fs.writeFileSync(path.join(base, p, 'index.html'), html);
  }
  const ids = PACKS.STOCK[trade] || [];
  list.push({ trade, label: pk.noun[0].toUpperCase() + pk.noun.slice(1), group: pk.group, accent: pk.accent, ink: pk.ink,
    head: pk.head, sub: pk.sub, services: pk.services.map((s) => s.name), aliases: (aliases[trade] || []).sort(),
    sample: `/demo/${r.slug}/`, photo: ids[0] ? `https://images.unsplash.com/${ids[0]}?auto=format&fit=crop&w=640&h=420&q=60` : '' });
});
fs.mkdirSync(path.join(ROOT, 'studio'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'studio', 'trades.json'), JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} trades, samples written to demo/, list to studio/trades.json`);
