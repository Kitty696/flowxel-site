// Checks the live demo with a made-up business. Nothing is sent to anyone and nothing is saved outside this script.
// Run: node tools/live-demo/test.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import site, { LiveDemoRoom } from '../../worker/index.js';
import { PRICES, apply, newRoom } from '../../live-demo/logic.js';

const root = new URL('../../', import.meta.url);
const kv = new Map(), meta = new Map(), rooms = new Map();
const ROOMS = { idFromName: (n) => n, get: (n) => { if (!rooms.has(n)) { const m = new Map(); rooms.set(n, { m, alarm: 0, o: new LiveDemoRoom({ storage: {
  get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) m.set(a, structuredClone(b)); else m.set(k, structuredClone(v)); },
  setAlarm: async (t) => { rooms.get(n).alarm = t; }, deleteAll: async () => m.clear() } }) }); } return { fetch: (u, o) => rooms.get(n).o.fetch(new Request(u, o)) }; } };
const env = { STUDIO_KEY: 'k', ROOMS,
  ASSETS: { fetch: async (r) => { let p = new URL(r.url).pathname; if (p.endsWith('/')) p += 'index.html'; if (p === '/live-demo/phone') p += '.html'; const f = new URL('.' + p, root);
    return existsSync(f) ? new Response(readFileSync(f), { headers: { 'Content-Type': 'text/html', ETag: 'x' } }) : new Response('no', { status: 404 }); } },
  DEMOS: { get: async (k, t) => { const v = kv.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; }, getWithMetadata: async (k) => ({ value: kv.get(k) ?? null, metadata: meta.get(k) || null }), put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } };
const go = async (path, body, head = {}) => { const r = await site.fetch(new Request('https://flowxel.com' + path, body === undefined ? { headers: head } : { method: 'POST', headers: head, body: body instanceof URLSearchParams ? body : JSON.stringify(body) }), env, {}); const t = await r.clone().text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { status: r.status, h: r.headers, t, j }; };
const K = { Authorization: 'Bearer k' }, days = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'], demo = 'gumnut-ridge-plumbing-dubbo';
let n = 0; const step = (a) => ({ id: 'step-' + String(++n).padStart(6, '0'), at: Date.now(), ...a });

// Starting
assert.equal((await go('/api/live-demo', { demo, days })).status, 401);
assert.equal((await go('/api/live-demo', { demo: 'not-built', days }, K)).status, 404);
assert.equal((await go('/api/live-demo', { demo: '../x', days }, K)).status, 404);
assert.equal((await go('/api/live-demo', { demo, days: days.slice(1) }, K)).status, 400);
assert.equal((await site.fetch(new Request('https://flowxel.com/api/live-demo', { method: 'POST', body: JSON.stringify({ demo, days }) }), { ...env, LIVE_DEMO_OPEN: '1' }, {})).status, 200);   // branch previews
const a = (await go('/api/live-demo', { demo: `https://flowxel.com/demo/${demo}/contact/?x=1`, days }, K)).j;
assert.match(a.room, /^[A-Za-z0-9_-]{22}$/); assert.equal(a.name, 'Gumnut Ridge Plumbing'); assert.equal(a.call, '');
const api = '/api/live-demo/' + a.room, H = { 'X-Host': a.host };
meta.set(demo + '/', { name: 'Gumnut Ridge Plumbing', trade: 'Plumber', market: 'AU' });
assert.match((await go('/api/live-demo', { demo, days }, K)).j.call, /^https:\/\/flowxel\.com\/hear\//);   // built in the studio: gets the real AI call

// Only the laptop sees everything
assert.equal((await go(api)).status, 403); assert.equal((await go(api, undefined, { 'X-Host': 'x' })).status, 403);
assert.equal((await go('/api/live-demo/' + 'x'.repeat(22), undefined, H)).status, 404);
assert.equal((await go(api, step({ type: 'reset' }))).status, 403);
const s0 = (await go(api, undefined, H)).j.state; assert.ok(s0.biz.services.length > 2); assert.equal((await go(api + '?rev=' + s0.rev, undefined, H)).j.same, true);

// The phone joins, and only that business's pages change
const j = await go(`/live-demo/j/${a.room}/`); assert.equal(j.status, 302); assert.equal(j.h.get('Location'), `/demo/${demo}/`);
const C = { Cookie: j.h.get('Set-Cookie').split(';')[0], 'If-None-Match': 'x' };
const pg = await go(`/demo/${demo}/contact/`, undefined, C); assert.ok(pg.t.includes('/live-demo/on-site.js" data-room="' + a.room)); assert.ok(pg.t.includes('/chat.js')); assert.equal(pg.h.get('Cache-Control'), 'no-store'); assert.equal(pg.h.get('ETag'), null);
assert.ok(!(await go(`/demo/${demo}/contact/`)).t.includes('on-site.js'));
assert.ok(!(await go('/demo/2easy-plumbing-green-valley/contact/', undefined, C)).t.includes('on-site.js'));
kv.set('kv-only/', '<html><body>x</body></html>'); assert.ok((await go('/demo/kv-only/', undefined, { Cookie: `fxlive=${a.room}.kv-only` })).t.includes('on-site.js'));
assert.equal((await go(`/live-demo/p/${a.room}/`)).status, 200); assert.equal((await go('/live-demo/j/' + 'x'.repeat(22) + '/')).status, 404);

// An enquiry from the phone
assert.equal((await go(api + '/me', { type: 'lead.new', name: 'Dana' })).status, 409);
const L = (await go(api + '/me', { type: 'lead.new', name: 'Dana Whitlock', phone: '0491 570 157', job: 'Hot water', id: 'mine', sample: true })).j;
assert.notEqual(L.lead, 'mine'); assert.equal(L.state.lead.sample, false); assert.match(L.state.lead.texts[0].text, /^Hi Dana, thanks for contacting Gumnut Ridge Plumbing\. We've got your message about: Hot water\./);
const me = api + '/me?lead=' + L.lead;
const L2 = (await go(api + '/me', { type: 'lead.new', name: 'Other', phone: '0491 570 158' })).j;
assert.equal((await go(me)).j.state.leads, undefined); assert.ok(!JSON.stringify((await go(me)).j).includes('0491 570 158'));   // never someone else's details
for (const t of ['quote.send', 'job.done', 'reset', 'pack.show', 'text.biz']) assert.equal((await go(me, { type: t, items: [{ what: 'x', amount: 1 }], text: 'x' })).status, 403, t);

// Booking, quote, invoice, review
assert.equal((await go(me, { type: 'book', slot: '2027-01-04 10am' })).status, 200);
assert.equal((await go(api + '/me?lead=' + L2.lead, { type: 'book', slot: '2027-01-04 10am' })).status, 409);
assert.equal((await go(me, { type: 'book', slot: '2027-02-04 10am' })).status, 409);
assert.equal((await go(me, { type: 'quote.accept' })).status, 409);
assert.equal((await go(api, step({ type: 'invoice.send', lead: L.lead }), H)).status, 409);
assert.equal((await go(api, step({ type: 'quote.send', lead: L.lead, items: [{ what: 'Labour', amount: '-5' }] }), H)).status, 409);
const q = step({ type: 'quote.send', lead: L.lead, items: [{ what: 'Labour', amount: '280.50' }, { what: 'Parts', amount: 95 }] });
const q1 = (await go(api, q, H)).j.state, q2 = (await go(api, q, H)).j.state; assert.equal(q1.rev, q2.rev);   // sent twice, counted once
assert.match(q1.leads.find((x) => x.id === L.lead).texts.at(-1).text, /\$375\.50/);
assert.equal((await go(me, { type: 'quote.accept' })).j.state.lead.quote.accepted > 0, true);
assert.equal((await go(api, step({ type: 'invoice.send', lead: L.lead }), H)).j.state.leads.find((x) => x.id === L.lead).invoice.no, 'INV-1001');
assert.equal((await go(api, step({ type: 'job.done', lead: L.lead }), H)).status, 200);

// A text gets a reply, even with no AI key
const T = (await go(me, { type: 'text.cust', text: 'Do you do Saturdays?' })).j.state.lead.texts; assert.equal(T.at(-2).from, 'cust'); assert.equal(T.at(-1).from, 'biz'); assert.equal(T.at(-1).auto, true);
// The website chat: answers without a key by offering the form, and an enquiry reaches the laptop
const chat = (x) => go(api + '/chat', new URLSearchParams({ payload: JSON.stringify(x) }));
assert.equal((await chat({ type: 'chat', talk: [{ r: 'u', t: 'Prices?' }] })).j.form, true);
const ce = (await chat({ type: 'enquiry', name: 'Chat Person', phone: '0491 570 159', need: 'Leaking tap', talk: [{ r: 'u', t: 'My tap leaks' }] })).j; assert.ok(ce.lead);
assert.equal((await go(api, undefined, H)).j.state.leads[0].src, 'chat');

// The package
assert.equal((await go(me, { type: 'pack.ok', site: 'site', plan: 'hosting' })).status, 409);
await go(api, step({ type: 'pack.show' }), H); assert.equal((await go(me, { type: 'pack.ok', site: 'google', plan: 'hosting' })).status, 409);
assert.equal((await go(me, { type: 'pack.ok', site: 'site', plan: 'hosting' })).j.state.pack.ok.name, 'Dana Whitlock');
assert.equal((await go(api, step({ type: 'pack.set', site: 'google', plan: 'hosting' }), H)).j.state.pack.ok, null);   // a changed package needs a new yes
assert.equal((await go(api, step({ type: 'reset' }), H)).j.state.leads.length, 0);

// It cleans up after itself
const rm = rooms.get(a.room); assert.ok(rm.alarm - Date.now() > 23 * 3600e3 && rm.alarm - Date.now() <= 24 * 3600e3); await rm.o.alarm(); assert.equal((await go(api, undefined, H)).status, 404);

// Replaying steps gives the same answer, which is what makes working offline safe
const base = newRoom({ name: 'X', market: 'AU', services: [] }, days), st = step({ type: 'lead.new', name: 'A B', phone: '0491570157' });
assert.deepEqual(apply(base, st).state, apply(base, st).state); assert.equal(apply(apply(base, st).state, st).state.leads.length, 1);

// Prices match the pages people pay on
const words = (f) => readFileSync(new URL(f, root), 'utf8').replace(/<[^>]*>/g, ' ');
for (const [m, f, c] of [['AU', 'pricing.html', '$'], ['UK', 'pay/uk.html', '£'], ['US', 'pay/us.html', '$']]) for (const v of [...Object.values(PRICES[m].site), ...Object.values(PRICES[m].plan)]) assert.ok(new RegExp('\\' + c + v.toLocaleString('en-AU') + '\\b').test(words(f)), `${m}: ${v} is not on ${f}. Update PRICES in live-demo/logic.js`);
console.log('All live demo checks passed.');
