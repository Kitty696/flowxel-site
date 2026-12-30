// Checks the parts that turn a customer's own answers into their live site: real jobs, every service, suburbs, hours,
// the Our work page, counting and the site copy. Made-up customer; nothing is sent or saved outside this script.
// Run: node tools/real-jobs/test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../../worker/demo.js';
import { cleanDetails, areaNames } from '../../worker/details.js';
import { handleGoLive, handleSiteLead, serveCustomHost, serveLivePath, handleNumbers, handleSiteCopy } from '../../worker/live-api.js';
import { makeLink, handleForm, getAnswers } from '../../worker/onboard-api.js';
import { PACKS } from '../../worker/demo-packs.js';

let bad = 0, n = 0;
const test = async (name, fn) => { n++; try { await fn(); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     ')); } };
const has = (h, s) => assert.ok(h.includes(s), 'missing: ' + s);
const hasNot = (h, s) => assert.ok(!h.includes(s), 'should not have: ' + s);

function kvEnv() {
  const kv = new Map(), meta = new Map();
  return { kv, LEAD_WEBHOOK: 'https://example.invalid/', ONBOARD_WEBHOOK: 'https://example.invalid/', DEMOS: {
    get: async (k, t) => { const v = kv.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; },
    getWithMetadata: async (k) => ({ value: kv.has(k) ? kv.get(k) : null, metadata: meta.get(k) || null }),
    put: async (k, v, o) => { kv.set(k, v); if (o && o.metadata) meta.set(k, o.metadata); }, delete: async (k) => { kv.delete(k); },
    list: async ({ prefix }) => ({ keys: [...kv.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, metadata: meta.get(name) })), list_complete: true }) } };
}
globalThis.fetch = async () => new Response('ok');
const post = (path, body) => new Request('https://flowxel.com' + path, { method: 'POST', body: JSON.stringify(body) });
const img = 'data:image/jpeg;base64,/9j/AAAA';
const lead = { Business: 'Testy Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 000' };
const std = PACKS.TRADES.Plumber.services.map((s) => s.name);
const jobs = [
  { img: 'https://x.example/1.jpg', what: 'Replaced a burst <pipe>', suburb: 'Wellington', product: 'Rheem', service: std[1] },
  { img: 'https://x.example/2.jpg', what: 'New bathroom rough-in', suburb: 'Dubbo', product: '', service: '' },
  { img: 'https://x.example/3.jpg', what: 'Cleared a blocked drain', suburb: '', product: '', service: 'Solar hot water' }];
const L = { photos: jobs.map((j) => j.img), jobs, areas: 'Dubbo, Wellington and Narromine', hours: 'Mon to Fri, 7am to 5pm', insured: true, since: '2015',
  services: [...std, 'Solar hot water', 'Backflow testing'], prices: ['', 'From $99', '', '', '', 'From $500'], brands: 'Rheem, Caroma', memberships: 'Master Plumbers NSW',
  reviews: [{ name: 'Kim', text: 'Turned up on time and fixed it.' }], team: 'https://x.example/team.jpg' };
const page = (live, g) => build(lead, g || {}, { live }).pages;
const P = page(L), ALL = Object.entries(P).filter(([k]) => k === '' || k.endsWith('/'));

// ---- reading and tidying the answers
await test('area names are pulled out of a list', () => assert.deepEqual(areaNames('Dubbo, Wellington and Narromine'), ['Dubbo', 'Wellington', 'Narromine']));
await test('distances and "surrounds" are not place names', () => assert.deepEqual(areaNames('Dubbo, Orange and 50km around, surrounding areas'), ['Dubbo', 'Orange']));
await test('answers are limited and tidied', () => {
  const d = cleanDetails({ since: '1066', insured: 'no', services: [...Array(30)].map((_, i) => 'S' + i).concat('s1'), hours: 'x'.repeat(900),
    reviews: [{ name: 'A', text: '' }, null, { text: 'Good' }], jobs: 'nope' });
  assert.equal(d.since, ''); assert.equal(d.insured, false); assert.equal(d.services.length, 12); assert.equal(d.hours.length, 200);
  assert.deepEqual(d.reviews, [{ name: '', text: 'Good' }]); assert.deepEqual(d.jobs, []);
});

// ---- the site
await test('all seven services get a page and a place on the services page', () => {
  has(P['services/'], 'Solar hot water'); has(P['services/'], 'Backflow testing');
  assert.ok(P['services/solar-hot-water/'] && P['services/backflow-testing/']); has(P['contact/'], 'value="Backflow testing"');
});
await test('a price follows its own service', () => { has(P['services/solar-hot-water/'], 'From $500'); hasNot(P['services/backflow-testing/'], 'From $'); });
await test('a service they do not offer is gone, and prices and problems still work', () => {
  const p = page({ ...L, services: std.slice(1, 3) });
  hasNot(p[''], std[0]); assert.equal(Object.keys(p).filter((k) => /^services\/./.test(k)).length, 2);
});
await test('suburbs, hours, insurance and start year are on the site', () => {
  has(P[''], 'Dubbo, Wellington and Narromine'); has(P[''], 'get around to Wellington and Narromine too'); has(P['contact/'], 'Mon to Fri, 7am to 5pm');
  has(P['about/'], '2015'); has(P['about/'], 'Public liability insurance'); has(P['about/'], 'Rheem, Caroma'); has(P['about/'], 'Master Plumbers NSW'); has(P['about/'], 'team.jpg');
});
await test('Google is told the suburbs, start year and all services', () => {
  const d = JSON.parse(P[''].match(/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(d.areaServed, ['Dubbo', 'Wellington', 'Narromine']); assert.equal(d.foundingDate, '2015'); assert.equal(d.makesOffer.length, 7);
});
await test('nothing is claimed when they did not say', () => {
  const p = page({ photos: L.photos });
  for (const k of ['about/', '', 'contact/']) for (const s of ['insurance', 'In business since', 'Hours', 'Brands']) hasNot(p[k].replace(/<script[\s\S]*?<\/script>/g, ''), s);
  assert.ok(!p['our-work/']); hasNot(p[''], 'our-work/');
});
await test('Our work page shows each job, safely', () => {
  const w = P['our-work/']; has(w, 'Replaced a burst &lt;pipe&gt;'); hasNot(w, '<pipe>'); has(w, 'Wellington'); has(w, 'Rheem'); has(w, `href="/site/testy-plumbing-dubbo/services/`);
  assert.equal((w.match(/<figure class="job"/g) || []).length, 3);
});
await test('Our work is in the menu and footer of every page, and the sitemap', () => {
  for (const [k, h] of ALL) assert.equal((h.match(/href="\/site\/testy-plumbing-dubbo\/our-work\/"/g) || []).length >= 2, true, 'page ' + (k || 'home'));
  has(page({ ...L, domain: 'testy.example' })['sitemap.xml'], 'https://testy.example/our-work/');
});
await test('a job shows on its own service page only', () => {
  const a = P[`services/${std[1].toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-')}/`]; assert.ok(a); has(a, 'Replaced a burst'); hasNot(a, 'Cleared a blocked');
  has(P['services/solar-hot-water/'], 'Cleared a blocked drain'); hasNot(P['services/backflow-testing/'], 'class="job"');
});
await test('fewer than three described jobs means no Our work page', () => assert.ok(!page({ ...L, jobs: jobs.slice(0, 2) })['our-work/']));
await test('reviews they gave us are shown but not called Google reviews', () => {
  has(P['reviews/'], 'Turned up on time'); hasNot(P['reviews/'], 'Straight from their Google reviews'); hasNot(P[''], 'From their Google reviews'); hasNot(P['reviews/'], 'Read them all on Google');
});
await test('no preview wording is left', () => { for (const [, h] of ALL) { hasNot(h, 'noindex'); hasNot(h, 'Preview by'); hasNot(h, '{{'); hasNot(h, 'undefined'); } });

// ---- making it live
const env = kvEnv();
const go = (live, l = lead) => handleGoLive(post('/api/site/live', { lead: l, live: { email: 'a@example.com', domain: 'testy.example', ...live } }), env, true);
const own = async (path) => (await serveCustomHost(new Request('https://testy.example' + path), env, new URL('https://testy.example' + path))).text();
await test('Studio jobs are saved with their photos', async () => {
  const r = await (await go({ photos: [img, img, img], jobs: jobs.map(({ img: _, ...j }) => j), services: L.services, team: img })).json();
  assert.equal(r.ok, true, r.error); assert.equal(r.jobs, 3); const w = await own('/our-work/'); has(w, 'New bathroom rough-in'); has(w, 'src="/img/p1-');
  has(await own('/about/'), 'src="/img/team-');
});
await test('a photo that cannot be read does not shift the other captions', async () => {
  await go({ photos: [img, 'data:rubbish', img, img], jobs: [{ what: 'One' }, { what: 'Two' }, { what: 'Three' }, { what: 'Four' }] });
  const w = await own('/our-work/'); hasNot(w, 'Two'); assert.match(w, /p3-[a-z0-9]+\.jpg"[^>]*alt="Three"/);
});

// ---- counting
const ID = '11111111-2222-3333-4444-555555555555';
const num = (b) => handleNumbers(post('/api/site/numbers', b), env, true);
await test('counting is off until it is switched on, and says so on the privacy page', async () => {
  hasNot(await own('/'), 'analytics.flowxel.com'); hasNot(await own('/privacy/'), 'We count visits');
  assert.equal((await num({ slug: 'testy-plumbing-dubbo', id: 'nope' })).status, 400);
  assert.equal((await num({ slug: 'testy-plumbing-dubbo', id: ID })).status, 200);
  const h = await own('/'); has(h, `data-website-id="${ID}"`); has(h, '/count.js'); has(await own('/privacy/'), 'We count visits');
});
await test('our own preview address is not counted', async () => {
  const u = '/site/testy-plumbing-dubbo/'; hasNot(await (await serveLivePath(new Request('https://flowxel.com' + u), env, u)).text(), 'data-website-id');
});
await test('counting survives a rebuild', async () => { await go({ photos: [] }); has(await own('/'), ID); });
await test('quote requests are counted by month', async () => {
  const f = new FormData(); for (const [k, v] of Object.entries({ site: 'testy-plumbing-dubbo', n: 'Sam', p: '0400 000 000' })) f.set(k, v);
  await handleSiteLead(new Request('https://testy.example/api/site-lead', { method: 'POST', body: f }), env);
  const j = await (await num({ slug: 'testy-plumbing-dubbo' })).json(); assert.equal(j.months[0].quotes, 1); assert.equal(j.months[1].quotes, 0); assert.equal(j.id, ID);
});
await test('numbers and copies need the key', async () => {
  assert.equal((await handleNumbers(post('/x', { slug: 'testy-plumbing-dubbo' }), env, false)).status, 401);
  assert.equal((await handleSiteCopy(new Request('https://flowxel.com/x'), env, false, 'testy-plumbing-dubbo')).status, 401);
});
await test('a copy of the site is a zip with its pages', async () => {
  const r = await handleSiteCopy(new Request('https://flowxel.com/x'), env, true, 'testy-plumbing-dubbo'); const b = Buffer.from(await r.arrayBuffer());
  assert.equal(b.readUInt32LE(0), 0x04034b50); assert.ok(b.includes('contact/index.html') && b.includes('site.json')); assert.equal(b.readUInt32LE(b.length - 22), 0x06054b50);
});

// ---- the form
const link = await (await makeLink(post('/x', { lead }), env, true)).json();
const send = (b) => handleForm(post('/x', { phone: '0400 000 000', email: 'a@example.com', ...b }), env, null, link.token);
const read = async () => (await getAnswers(new Request('https://flowxel.com/x'), env, true, link.token)).json();
const form = { photos: Array(12).fill(img), photos_ok: true, jobs: jobs.map(({ img: _, ...j }) => j), brands: 'Rheem', memberships: 'Master Plumbers', team: img, services: std.slice(1), extra_services: 'Solar hot water',
  reviews: [{ name: 'Kim', text: 'Great' }], reviews_ok: true };
await test('the form keeps ten photos, what each job was, and the new answers', async () => {
  assert.equal((await send(form)).status, 200); const { answers: a, brief } = await read();
  assert.equal(a.photos.length, 10); assert.equal(a.jobs[0].suburb, 'Wellington'); assert.equal(a.team, img); assert.deepEqual(a.services, [...std.slice(1), 'Solar hot water']);
  has(brief, 'Replaced a burst'); has(brief, 'Rheem'); has(brief, 'Master Plumbers'); has(brief, 'Kim'); has(brief, 'Not offered: ' + std[0]);
});
await test('reviews without their yes are flagged, not lost', async () => {
  await send({ ...form, reviews_ok: false }); const { gaps, brief } = await read(); assert.ok(gaps.some((g) => /reviews/i.test(g) && /yes/i.test(g))); has(brief, 'NOT GIVEN');
});
await test('sending again without photos keeps the photos and their words', async () => {
  await send({ ...form, photos: [], jobs: [], team: '' }); const { answers: a } = await read(); assert.equal(a.photos.length, 10); assert.equal(a.jobs[0].suburb, 'Wellington'); assert.equal(a.team, img);
});
await test('an older open form still works', async () => {
  const l2 = await (await makeLink(post('/x', { lead: { ...lead, Business: 'Old Form' } }), env, true)).json();
  await handleForm(post('/x', { phone: '0400 000 000', email: 'a@example.com', photos: [img], extra_services: "We don't do gas." }), env, null, l2.token);
  const { answers: a } = await (await getAnswers(new Request('https://flowxel.com/x'), env, true, l2.token)).json(); assert.deepEqual(a.services, []); assert.deepEqual(a.jobs, []);
});

// ---- the CRM's builder (n8n)
const src = readFileSync(new URL('../demo-builder/n8n-build-step.js', import.meta.url), 'utf8');
const buildV3 = new Function(src.slice(0, src.indexOf('// Builds the customer')) + src.slice(src.indexOf('function buildV3')) + '\nreturn buildV3;')();
const row = { business_name: 'Testy Plumbing', trade: 'Plumber', trade_key: 'Plumber', town: 'Dubbo', state: 'NSW', phone: '0400 000 000', slug: 'testy', licence: '1' };
await test('the CRM builder makes an Our work page and shows jobs on service pages', () => {
  const r = buildV3({ ...row, jobs: jobs.map((j) => [j.img, j.what, j.suburb, j.product, j.service].join(' | ')).join('\n'), brands: 'Rheem', memberships: 'Master Plumbers', team_photo: 'https://x.example/team.jpg' }, PACKS);
  assert.ok(r.pageNames.includes('our-work')); has(r.html, 'Replaced a burst &lt;pipe&gt;'); has(r.html, 'team.jpg'); has(r.html, 'Master Plumbers');
});
await test('without jobs the CRM builder has no Our work page', () => { const r = buildV3(row, PACKS); assert.ok(!r.pageNames.includes('our-work')); hasNot(r.html, 'our-work/'); });

console.log(`${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
