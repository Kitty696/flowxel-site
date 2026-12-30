// Checks the AI receptionist demo link with a made-up business. Nobody is rung and nothing is saved outside this script.
// Run: node tools/demo-call/test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import site from '../../worker/index.js';
import { AGREE, SAY, auPhone } from '../../worker/demo-call.js';
import { build } from '../../worker/demo.js';
import { demoMeta } from '../../worker/demo-api.js';

const kv = new Map(), meta = new Map();
const env = { STUDIO_KEY: 'k', DEMO_CALL_WEBHOOK: 'https://example.invalid/hook',
  ASSETS: { fetch: async (r) => (new URL(r.url).pathname === '/hear/' ? new Response('page', { headers: { 'Content-Type': 'text/html' } }) : new Response('no', { status: 404 })) },
  DEMOS: {
    get: async (k, type) => { const v = kv.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
    getWithMetadata: async (k) => ({ value: kv.get(k) ?? null, metadata: meta.get(k) || null }),
    put: async (k, v, o) => { kv.set(k, v); if (o && o.metadata) meta.set(k, o.metadata); }, delete: async (k) => { kv.delete(k); } } };
const demo = (slug, m) => { kv.set(slug + '/', 'x'); meta.set(slug + '/', m); };
demo('testy-plumbing-dubbo', { name: 'Testy Plumbing', trade: 'Plumber', market: 'AU' });
demo('old-sparky', { name: 'Old Sparky', trade: 'Electrician' });   // built before the market was kept
demo('uk-roofs', { name: 'UK Roofs', trade: 'Roofing', market: 'UK' });
demo('rug-shop', { name: 'Rug <b>Shop</b> {{x}}', trade: 'Local business', market: 'AU' }); meta.set('x-other/rug-shop', { type: 'Carpet shop', market: 'AU' });

let asked = [], answer = () => new Response(JSON.stringify({ status: 'ringing' }));
globalThis.fetch = async (u, o) => { asked.push([String(u), JSON.parse(o.body)]); return answer(); };
const call = async (path, body, head = {}) => { const r = await site.fetch(new Request('https://flowxel.com' + path, body === undefined ? { headers: head } : { method: 'POST', headers: head, body: typeof body === 'string' ? body : JSON.stringify(body) }), env, {}); return { status: r.status, headers: r.headers, j: await r.clone().json().catch(() => null) }; };
const K = { Authorization: 'Bearer k' };

// Making the link
assert.equal((await call('/api/demo-call/link', { slug: 'testy-plumbing-dubbo' })).status, 401);
assert.equal((await call('/api/demo-call/link', undefined, K)).status, 405);
assert.equal((await call('/api/demo-call/link', { slug: 'not-built' }, K)).status, 404);
assert.equal((await call('/api/demo-call/link', { slug: '../x' }, K)).status, 400);
assert.equal((await call('/api/demo-call/link', { slug: 'uk-roofs' }, K)).status, 400);
assert.equal((await call('/api/demo-call/link', { slug: 'old-sparky', market: 'US' }, K)).status, 400);
assert.equal((await call('/api/demo-call/link', { slug: 'old-sparky' }, K)).status, 200);
const link = (await call('/api/demo-call/link', { slug: 'https://flowxel.com/demo/testy-plumbing-dubbo/' }, K)).j;
assert.match(link.url, /^https:\/\/flowxel\.com\/hear\/[A-Za-z0-9_-]{22}\/$/);
assert.equal((await call('/api/demo-call/link', { slug: 'testy-plumbing-dubbo' }, K)).j.url, link.url);   // same business, same link
const token = link.url.split('/')[4], api = '/api/demo-call/' + token;

// The page
const page = await call(`/hear/${token}/`);
assert.equal(page.status, 200); assert.equal(page.headers.get('X-Robots-Tag'), 'noindex'); assert.equal(page.headers.get('Cache-Control'), 'no-store');
const info = (await call(api)).j;
assert.equal(info.business, 'Testy Plumbing'); assert.equal(info.trade, 'Plumber'); assert.equal(info.agree, AGREE); assert.ok(info.services.length > 2);
assert.equal((await call('/api/demo-call/' + 'x'.repeat(22))).status, 404);
assert.equal((await call('/api/demo-call/none')).status, 404);

// What it refuses, without asking n8n
const good = { name: 'Dana', phone: '0491 570 156', agree: true };
for (const [b, status] of [[{ ...good, agree: false }, 400], [{ ...good, agree: 'true' }, 400], [{ ...good, name: ' ' }, 400], [{ ...good, phone: '1300 975 707' }, 400],
  [{ ...good, phone: '+1 202 555 0123' }, 400], [{ ...good, phone: '000' }, 400], ['[', 400], [{ ...good, name: 'x'.repeat(5000) }, 400]]) assert.equal((await call(api, b)).status, status, JSON.stringify(b).slice(0, 80));
assert.equal((await call(api, { ...good, website: 'spam' })).status, 200);
assert.equal(asked.length, 0);
for (const [v, want] of [['0491 570 156', '+61491570156'], ['+61 491 570 156', '+61491570156'], ['+61 0491 570 156', '+61491570156'], ['61491570156', '+61491570156'], ['(02) 5550 1234', '+61255501234'],
  ['0591570156', ''], ['04915701', ''], ['+447700900123', ''], ['1800 123 456', ''], [null, '']]) assert.equal(auPhone(v), want, String(v));

// A call that goes out: n8n only gets the id, and can collect it once
const rang = await call(api, { ...good, name: 'Dana {{x}}<b>' });
assert.deepEqual([rang.status, rang.j.say], [200, SAY.ringing]);
assert.deepEqual(Object.keys(asked[0][1]), ['id']);
const got = await call('/api/demo-call/request/' + asked[0][1].id);
assert.equal(got.j.phone, '+61491570156'); assert.equal(got.j.agreed_to, AGREE); assert.equal(got.j.agreed, true); assert.equal(got.j.trade, 'Plumber');
assert.ok(got.j.services.length > 10); assert.ok(!/[<>{}]/.test(got.j.name)); assert.ok(!JSON.stringify(got.j).includes(token));
assert.equal((await call('/api/demo-call/request/' + asked[0][1].id)).status, 404);
assert.equal((await call('/api/demo-call/request/zzz')).status, 404);

// Every other answer is said in plain words, and never as "ringing"
for (const s of ['busy', 'hours', 'number', 'limit', 'stopped']) { answer = () => new Response(JSON.stringify({ status: s })); const r = await call(api, good); assert.deepEqual([r.status, r.j.error], [409, SAY[s]]); }
for (const [fn, s] of [[() => new Response('', { status: 404 }), 'off'], [() => new Response('{"status":"failed"}'), 'failed']]) {
  answer = fn; const r = await call(api, good); assert.deepEqual([r.status, r.j.error], [502, SAY[s]]); }

// No clear answer is never called a failure, and asking again straight away doesn't start another request
const waits = () => [...kv.keys()].filter((k) => k.startsWith('callwait:'));
assert.equal(waits().length, 0);   // a clear answer never makes them wait
for (const fn of [() => { throw new Error('timed out'); }, () => new Response('', { status: 500 }), () => new Response('hm'), () => new Response('{"status":"toString"}'), () => new Response('null')]) {
  answer = fn; asked = [];
  const r = await call(api, good); assert.deepEqual([r.status, r.j.status, r.j.error], [409, 'unsure', SAY.unsure]); assert.equal(asked.length, 1);
  answer = () => new Response('{"status":"ringing"}');
  assert.equal((await call(api, { ...good, phone: '+61 491 570 156' })).j.status, 'unsure'); assert.equal(asked.length, 1);   // the same number, typed another way
  assert.equal((await call(api, { ...good, phone: '0491 570 157' })).j.status, 'ringing');   // somebody else isn't held up
  assert.equal(waits().length, 1); kv.delete(waits()[0]);   // KV does this after a few minutes
  assert.equal((await call(api, good)).j.status, 'ringing'); assert.equal(waits().length, 0);
}

// KV refusing a write that comes too soon never loses the answer
{ const del = env.DEMOS.delete; let first = true; env.DEMOS.delete = async (k) => { if (first) { first = false; throw new Error('429'); } return del(k); };
  answer = () => new Response('{"status":"hours"}'); assert.equal((await call(api, good)).j.error, SAY.hours); assert.equal(waits().length, 0); env.DEMOS.delete = del; }

// Not one of the trades, and a trade that is corrected later
answer = () => new Response(JSON.stringify({ status: 'ringing' })); asked = [];
const rug = (await call('/api/demo-call/link', { slug: 'rug-shop' }, K)).j.url.split('/')[4];
assert.equal((await call('/api/demo-call/' + rug)).j.trade, 'Carpet shop');
await call('/api/demo-call/' + rug, good);
const r2 = (await call('/api/demo-call/request/' + asked[0][1].id)).j;
assert.deepEqual([r2.trade, r2.type, r2.services], ['Local business', 'Carpet shop', '']); assert.ok(!/[<>{}]/.test(r2.business));
demo('testy-plumbing-dubbo', { name: 'Testy Plumbing', trade: 'Roofing', market: 'AU' });
assert.equal((await call(api)).j.trade, 'Roofing');

// Services worked out for this one business: the page and the call use those, not the standard list
const asks = async (slug) => { asked = []; const t = (await call('/api/demo-call/link', { slug }, K)).j.url.split('/')[4]; const page = (await call('/api/demo-call/' + t)).j.services; await call('/api/demo-call/' + t, good); return [page, (await call('/api/demo-call/request/' + asked[0][1].id)).j.services]; };
const lead = (Business, Trade, more) => ({ Business, Trade, Town: 'Dubbo', State: 'NSW', Phone: '0491 570 156', ...more });
const builds = async (r) => { demo(r.slug, demoMeta(r, '2026-12-30T00:00:00.000Z')); return asks(r.slug); };
const std = build(lead('Standard Plumbing', 'Plumber'));
assert.deepEqual((await builds(std))[1].split(', '), std.services);
const own = build(lead('Pool Plumbing', 'Plumber'), {}, { services: [{ at: 0, name: 'Pool pump repairs', blurb: 'x', inc: ['a', 'b', 'c'] }] });
const [ownPage, ownCall] = await builds(own);
assert.equal(ownPage[0], 'Pool pump repairs'); assert.ok(ownCall.startsWith('Pool pump repairs, ')); assert.ok(own.pages['services/'].includes('Pool pump repairs'));
const [cakePage, cakeCall] = await builds(build(lead('Dana Cakes', 'Cake shop', { Services: 'Wedding cakes, Birthday cakes' })));
assert.deepEqual(cakePage, ['Wedding cakes', 'Birthday cakes']); assert.equal(cakeCall, 'Wedding cakes, Birthday cakes');
assert.deepEqual(await builds(build(lead('Dana Rugs', 'Carpet shop'), {}, { general: true })), [[], '']);   // nothing given, so nothing is made up
demo('odd', { name: 'Odd', trade: 'Plumber', market: 'AU', services: ['Pumps {{x}} <b>', '', 7] }); assert.ok(!/[<>{}]/.test((await asks('odd'))[1]));
const long = demoMeta({ name: 'é'.repeat(200), trade: 'Plumber', market: 'AU', services: Array(9).fill('水'.repeat(60)) }, 'x');
assert.ok(new TextEncoder().encode(JSON.stringify(long)).length <= 1024); assert.equal(long.name.length, 200);   // KV refuses more than 1024 bytes

// The page and both studio pages use what the worker offers
const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
assert.ok(read('hear/index.html').includes("'/api/demo-call/'"));
for (const p of ['studio/index.html', 'studio/any/index.html']) assert.ok(read(p).includes('/api/demo-call/link') && read(p).includes('Copy AI call link'), p);
console.log('All demo call checks passed.');
