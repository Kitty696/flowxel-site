// Offline checks for worker/industry.js and the build API's "other industries" list.
// Run: node tools/demo-builder/industry_test.mjs
import { sortIndustry, voiceFor, noteOther, handleOtherList } from '../../worker/industry.js';
import { handleDemoBuild, serveDemo } from '../../worker/demo-api.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' -> ' + JSON.stringify(got) : '')); } };

// 1. Sorting
for (const [type, group, reg] of [
  ['Physiotherapist', 'care', 'health'], ['Dentist', 'care', 'health'], ['Yoga studio', 'care', ''], ['Hairdresser', 'care', ''], ['Barber shop', 'care', ''],
  ['Vet', 'care', ''], ['Childcare centre', 'care', 'care services'], ['NDIS provider', 'care', 'care services'],
  ['Cafe', 'shop', ''], ['Florist', 'shop', ''], ['Bakery', 'shop', ''], ['Bookshop', 'shop', ''], ['Bottle shop', 'shop', 'ask first'], ['Gift shop', 'shop', ''],
  ['Accountant', 'professional', 'finance'], ['Mortgage broker', 'professional', 'finance'], ['Solicitor', 'professional', 'legal'], ['Real estate agent', 'professional', ''],
  ['Photographer', 'professional', ''], ['Scaffolding', 'trade', ''], ['Damp proofing', 'trade', ''], ['Garage doors', 'trade', ''], ['Appliance repairs', 'trade', ''],
  ['Cosmetic injectables clinic', 'care', 'ask first'], ['Escape room', 'other', ''], ['', 'other', ''],
]) {
  const s = sortIndustry(type);
  ok(`sort ${type || '(empty)'}`, s.group === group && s.regulated === reg, s);
}
ok('sort survives odd input', sortIndustry({}).group === 'other' && sortIndustry(null).group === 'other' && sortIndustry('<script>alert(1)</script>').group === 'other');
ok('voice for health has the caution', /regulated health/.test(voiceFor('Physio')) && /calm and plain/i.test(voiceFor('Physio')));
ok('voice for unknown is empty', voiceFor('Escape room') === '');

// 2. The list, with pretend storage
function fakeKV() {
  const m = new Map();
  return { m,
    async put(k, v, o) { m.set(k, { v, metadata: o && o.metadata }); },
    async get(k) { return m.has(k) ? m.get(k).v : null; },
    async getWithMetadata(k) { return m.has(k) ? { value: m.get(k).v, metadata: m.get(k).metadata } : { value: null, metadata: null }; },
    async list({ prefix }) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, metadata: m.get(name).metadata })), list_complete: true }; } };
}
const env = { DEMOS: fakeKV(), STUDIO_KEY: 'k'.repeat(24), ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
const get = (path, key) => handleOtherList(new Request('https://flowxel.com' + path, { headers: key ? { Authorization: 'Bearer ' + key } : {} }), env, key === env.STUDIO_KEY);

ok('no key is refused', (await get('/api/demo/other')).status === 401);
ok('wrong key is refused', (await get('/api/demo/other', 'nope')).status === 401);
ok('empty list', (await (await get('/api/demo/other', env.STUDIO_KEY)).json()).total === 0);
ok('bad slug is not written', await noteOther(env, { slug: '../x', name: 'A', type: 'Cafe' }) === null && env.DEMOS.m.size === 0);
await noteOther(env, { slug: 'a-cafe-dubbo', name: '<b>A Cafe</b>', type: 'Cafe', town: 'Dubbo', state: 'NSW', market: 'AU', ai: true });
await noteOther(env, { slug: 'b-physio-dubbo', name: '=cmd()', type: 'Physiotherapist', town: 'Dubbo', market: 'ZZ', lead_id: 'opp-1' });
let j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('two listed', j.total === 2 && j.items.length === 2, j.total);
ok('markup is stripped from the name', !/[<>]/.test(JSON.stringify(j.items)), j.items.map((i) => i.name));
ok('unknown market falls back', j.items.find((i) => i.slug === 'b-physio-dubbo').market === 'AU');
ok('lead id kept', j.items.find((i) => i.slug === 'b-physio-dubbo').lead_id === 'opp-1');
ok('counts by type and group', j.by_type.length === 2 && j.by_group.some((g) => g.name === 'Health, beauty, fitness and care' && g.count === 1), j.by_group);
const csv = await (await get('/api/demo/other?format=csv', env.STUDIO_KEY)).text();
ok('csv has a header and two rows', csv.split('\n').length === 3 && csv.startsWith('built,name,type'));
ok('csv cell cannot run as a formula', csv.includes("'=cmd()"), csv);
ok('POST is refused', (await handleOtherList(new Request('https://flowxel.com/api/demo/other', { method: 'POST' }), env, true)).status === 405);
ok('a list entry is never served as a page', await serveDemo(new Request('https://flowxel.com/demo/x-other/a-cafe-dubbo/'), env, '/demo/x-other/a-cafe-dubbo/') === null
  && await serveDemo(new Request('https://flowxel.com/demo/x-other/a-cafe-dubbo'), env, '/demo/x-other/a-cafe-dubbo') === null);

// 3. Through the real build (no AI key, so standard wording)
const build = async (lead) => (await handleDemoBuild(new Request('https://flowxel.com/api/demo/build', { method: 'POST',
  headers: { Authorization: 'Bearer ' + env.STUDIO_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ lead, site: false }) }), env)).json();
let b = await build({ Business: 'Saltwater Physio', Trade: 'Physiotherapist', Town: 'Coffs Harbour', State: 'NSW', Phone: '0400 000 000', 'Lead id': 'opp-77' });
ok('non-trade build answers with its industry', b.ok && b.trade_known === false && b.industry && b.industry.group === 'care' && b.industry.regulated === 'health' && b.industry.type === 'Physiotherapist', b.industry || b);
b = await build({ Business: 'Banksia Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 001' });
ok('a trade has no industry and is not listed', b.ok && b.trade_known === true && b.industry === undefined, b.industry);
b = await build({ Business: 'Corner Place', Trade: '', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 002' });
ok('no type given is listed as not sorted', b.ok && b.industry && b.industry.group === 'other' && b.industry.type === 'Not given', b.industry);
j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('list now has four, plumber not among them', j.total === 4 && !j.items.some((i) => /plumb/i.test(i.name)), j.items.map((i) => i.name));
ok('build carried the lead id', j.items.some((i) => i.lead_id === 'opp-77'));
await build({ Business: 'Saltwater Physio', Trade: 'Physiotherapist', Town: 'Coffs Harbour', State: 'NSW', Phone: '0400 000 000' });
j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('building the same business again does not add a second row', j.total === 4, j.total);
ok('and it keeps the lead id from the first build', j.items.some((i) => i.lead_id === 'opp-77'));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
