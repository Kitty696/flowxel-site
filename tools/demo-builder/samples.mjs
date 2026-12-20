// Builds one sample demo per trade and market (demo/<made-up name>-<trade>-<town>/) and the trade list the Demo Studio reads
// (studio/trades.json). Run after export_packs.py:  node tools/demo-builder/samples.mjs
// Samples use made-up business names, no rating and stock photos, so they claim nothing about a real business.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build, TRADE_NAMES, pack, mpack, resolveTrade, photoUrl, GENERAL } from '../../worker/demo.js';
import { PACKS } from '../../worker/demo-packs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOWNS = [['Dubbo', 'NSW'], ['Ballarat', 'VIC'], ['Toowoomba', 'QLD'], ['Bunbury', 'WA'], ['Mount Gambier', 'SA'], ['Tamworth', 'NSW'],
  ['Bendigo', 'VIC'], ['Mackay', 'QLD'], ['Geraldton', 'WA'], ['Wagga Wagga', 'NSW'], ['Launceston', 'TAS'], ['Port Macquarie', 'NSW']];
const NAMES = ['Ironbark', 'Redgum', 'Blue Gum', 'Coastline', 'Ridgeway', 'Southern Cross', 'Wattle', 'Banksia', 'Northline', 'Saltbush',
  'Riverbend', 'Granite', 'Bluestone', 'Kookaburra', 'Highfield', 'Westwind'];
// US and UK samples: made-up names, real towns, and numbers kept for drama and examples (555-01xx in the US, 07700 900xxx in the UK).
const MARKET_SAMPLES = {
  US: { towns: [['Boise', 'ID', '208'], ['Knoxville', 'TN', '865'], ['Spokane', 'WA', '509'], ['Fort Collins', 'CO', '970'], ['Asheville', 'NC', '828'],
    ['Tulsa', 'OK', '918'], ['Greenville', 'SC', '864'], ['Sarasota', 'FL', '941'], ['Lancaster', 'PA', '717'], ['Madison', 'WI', '608'], ['Reno', 'NV', '775'], ['Chattanooga', 'TN', '423']],
    names: ['Ironwood', 'Lone Pine', 'Red Rock', 'Blue Ridge', 'Cedar Creek', 'Summit', 'Keystone', 'Prairie', 'Liberty', 'Harbor', 'Timberline', 'Copper Canyon',
      'Northstar', 'Big Sky', 'Golden Gate', 'Bluebonnet'], phone: (t, i) => `(${t[2]}) 555-01${String(10 + i).slice(-2)}` },
  UK: { towns: [['Harrogate', 'North Yorkshire'], ['Exeter', 'Devon'], ['Chester', 'Cheshire'], ['Bath', 'Somerset'], ['Norwich', 'Norfolk'], ['Guildford', 'Surrey'],
    ['Shrewsbury', 'Shropshire'], ['Lincoln', 'Lincolnshire'], ['Cheltenham', 'Gloucestershire'], ['Durham', 'County Durham'], ['Perth', 'Perthshire'], ['Swansea', 'Glamorgan']],
    names: ['Oakfield', 'Ashdown', 'Hawthorn', 'Millbrook', 'Kingsway', 'Pennine', 'Thistle', 'Westgate', 'Briar', 'Riverside', 'Holloway', 'Ivy Lane',
      'Fernhill', 'Stonebridge', 'Larkspur', 'Wessex'], phone: (t, i) => `07700 900${String(100 + i).slice(-3)}` },
};
const title = (s) => s.replace(/\b[a-z]/g, (m) => m.toUpperCase());
const aliases = {};
for (const [a, v] of Object.entries(PACKS.ALIASES)) (aliases[v] = aliases[v] || []).push(a);

const write = (r) => {
  const base = path.join(ROOT, 'demo', r.slug);
  fs.rmSync(base, { recursive: true, force: true });
  for (const [p, html] of Object.entries(r.pages)) {
    fs.mkdirSync(path.join(base, p), { recursive: true });
    fs.writeFileSync(path.join(base, p, 'index.html'), html);
  }
};
const list = [];
// The general layout goes last, so adding it left every trade's sample name and address as it was.
TRADE_NAMES.filter((t) => t !== GENERAL).concat(GENERAL).forEach((trade, i) => {
  const pk = pack(trade);
  const [town, state] = TOWNS[i % TOWNS.length];
  const gen = trade === GENERAL;   // the general layout's sample is a bookshop, to show a business that isn't a trade
  const business = `${NAMES[i % NAMES.length]} ${gen ? 'Books' : title(pk.plural)}`;
  const r = build({ Business: business, Trade: gen ? 'Bookshop' : trade, Town: town, State: state, Phone: '0400 000 000' }, {}, { seed: 0 });
  write(r);
  const samples = { AU: `/demo/${r.slug}/` }, labels = { AU: pk.noun[0].toUpperCase() + pk.noun.slice(1) }, subs = { AU: pk.sub };
  const servicesBy = { AU: pk.services.map((x) => x.name) }, photos = {};
  for (const [m, S] of Object.entries(MARKET_SAMPLES)) {
    const mp = mpack(resolveTrade(trade), m), t = S.towns[i % S.towns.length];
    const rm = build({ Business: `${S.names[i % S.names.length]} ${gen ? 'Books' : title(/company|service|shop/.test(mp.noun) ? mp.noun : mp.plural)}`, Trade: gen ? (m === 'US' ? 'Bookstore' : 'Bookshop') : trade, Town: t[0], State: t[1], Phone: S.phone(t, i), Market: m }, {}, { seed: 0 });
    write(rm);
    samples[m] = `/demo/${rm.slug}/`; labels[m] = mp.noun[0].toUpperCase() + mp.noun.slice(1); subs[m] = mp.sub;
    servicesBy[m] = mp.services.map((x) => x.name);
    const mid = ((PACKS.MSTOCK[m] || {})[trade] || [])[0];
    if (mid) photos[m] = photoUrl(mid, 640, 420);
  }
  const ids = PACKS.STOCK[trade] || [];
  list.push({ trade, label: pk.noun[0].toUpperCase() + pk.noun.slice(1), group: pk.group, accent: pk.accent, ink: pk.ink,
    head: pk.head, sub: pk.sub, services: pk.services.map((s) => s.name), aliases: (aliases[trade] || []).sort(),
    sample: `/demo/${r.slug}/`, samples, labels, subs, servicesBy, photos, photo: ids[0] ? (ids[0].startsWith('/') ? ids[0] : `https://images.unsplash.com/${ids[0]}?auto=format&fit=crop&w=640&h=420&q=60`) : '' });
});
fs.mkdirSync(path.join(ROOT, 'studio'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'studio', 'trades.json'), JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} trades x 3 markets, samples written to demo/, list to studio/trades.json`);
