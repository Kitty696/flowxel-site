// What each studio key may do. Run: node tools/test-studio-keys.mjs
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

const store = new Map();
const DEMOS = {
  get: async (k, t) => { const v = store.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; },
  getWithMetadata: async (k) => ({ value: store.get(k) ?? null, metadata: null }),
  put: async (k, v) => { store.set(k, v); }, delete: async (k) => { store.delete(k); },
  list: async () => ({ keys: [], list_complete: true }),
};
const base = { DEMOS, ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
const env = { ...base, DEMO_BUILD_KEY: 'n8n-key', STUDIO_KEY: 'owner-key', REP_KEY: 'rep-key' };
const call = (path, key, body, e = env) => worker.fetch(new Request('https://flowxel.com' + path, {
  method: body ? 'POST' : 'GET', headers: key ? { Authorization: 'Bearer ' + key } : {}, body: body && JSON.stringify(body) }), e, { waitUntil() {} });
const token = 'A'.repeat(22);
const lead = { Business: 'Test Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0412 345 678' };

// Demos and the Google lookup: every key. (400 and 503 are past the key check.)
for (const k of ['n8n-key', 'owner-key', 'rep-key']) {
  assert.equal((await call('/api/demo/build', k, { lead: {} })).status, 400, k);
  assert.equal((await call('/api/google/find', k, {})).status, 503, k);
}
const built = await call('/api/demo/build', 'rep-key', { lead });
assert.equal(built.status, 200); assert.equal((await built.json()).ok, true);

// Go live, form links and customers' answers: never the rep key.
const locked = [['/api/site/live', { lead, live: { email: 'a@b.co' } }], ['/api/onboard/link', { lead }], ['/api/onboard'], [`/api/onboard/${token}/answers`]];
for (const [path, body] of locked) {
  for (const k of ['rep-key', 'wrong', '']) assert.equal((await call(path, k, body)).status, 401, path + ' ' + k);
  for (const k of ['owner-key', 'n8n-key']) assert.notEqual((await call(path, k, body)).status, 401, path + ' ' + k);
}

const access = async (k, e) => { const r = await call('/api/studio/access', k, null, e); return r.ok ? (await r.json()).golive : r.status; };
assert.equal(await access('owner-key'), true);
assert.equal(await access('rep-key'), false);
assert.equal(await access('wrong'), 401);
assert.equal(await access(''), 401);
// Before REP_KEY is set, nothing changes and an empty or made-up key opens nothing.
const before = { ...env, REP_KEY: undefined };
assert.equal(await access('owner-key', before), true);
for (const k of ['rep-key', '', 'undefined']) assert.equal(await access(k, before), 401);
console.log('All studio key checks passed.');
