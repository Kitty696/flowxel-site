// Security check for the worker: the things a stranger tries first on a site built with AI.
// Run: node tools/checks/security.mjs   (from the repo root, after npm install). Exits 1 if anything fails.
// It runs the worker's own code against a pretend Cloudflare (storage and cache held in memory), so nothing live is touched.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import worker from '../../worker/index.js';
import { build } from '../../worker/demo.js';
import { tidy } from '../../worker/ai-copy.js';

let failed = 0;
const check = (name, ok, more) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !more ? '' : '\n        ' + more)); if (!ok) failed++; };

// ---- a pretend Cloudflare
const store = new Map(), cached = new Map();
const KV = {
  get: async (k, type) => { const v = store.get(k); if (v == null) return null; return type === 'json' ? JSON.parse(v.value) : v.value; },
  getWithMetadata: async (k) => { const v = store.get(k); return v ? { value: v.value, metadata: v.metadata || null } : { value: null, metadata: null }; },
  put: async (k, value, o) => { store.set(k, { value, metadata: o && o.metadata }); },
  delete: async (k) => { store.delete(k); },
  list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, metadata: store.get(name).metadata })), list_complete: true }),
};
globalThis.caches = { default: { match: async (k) => (cached.has(k) ? new Response(cached.get(k)) : undefined), put: async (k, r) => { cached.set(k, await r.text()); } } };
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response('{}', { status: 200 });   // webhooks go nowhere
const KEY = 'test-key-' + 'x'.repeat(24);
const env = { DEMOS: KV, DEMO_BUILD_KEY: KEY, ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } };
const ctx = { waitUntil: () => {} };
const call = (path, { method = 'GET', key, body, form, ip = '203.0.113.9' } = {}) => {
  const headers = { 'CF-Connecting-IP': ip };
  if (key) headers.Authorization = 'Bearer ' + key;
  let b;
  if (form) { b = new FormData(); for (const [k, v] of Object.entries(form)) b.set(k, v); }
  else if (body) { b = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  return worker.fetch(new Request('https://flowxel.com' + path, { method, headers, body: b }), env, ctx);
};
const lead = { Business: 'Test Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 000' };

// 1. Type /admin: pages that should not exist, and the files that must never be public
for (const p of ['/admin', '/admin/', '/wp-admin/', '/.env', '/.git/config', '/api/admin']) {
  const r = await call(p); check(`1  ${p} is not a page`, r.status === 404);
}
const ignore = readFileSync('.assetsignore', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const PUBLIC_OK = /\.(html|js|css|svg|xml|txt|png|jpg|jpeg|webp|ico|json)$/;
const topLevel = readdirSync('.').filter((f) => !ignore.includes(f));
const stray = topLevel.filter((f) => statSync(f).isFile() && !PUBLIC_OK.test(f));
check('1  only website files are public at the top of the repo', stray.length === 0, 'Add to .assetsignore: ' + stray.join(', '));
for (const need of ['worker', 'tools', '.git', 'wrangler.jsonc', 'node_modules', 'package.json']) check(`1  ${need} is hidden from the public site`, ignore.includes(need));

// 2. Change the ID in the URL: nothing private is reachable by guessing a name
check('2  form answers need the key', (await call('/api/onboard')).status === 401);
check('2  one tradie\'s answers need the key', (await call('/api/onboard/' + 'a'.repeat(22) + '/answers')).status === 401);
check('2  a guessed form link is refused', (await call('/api/onboard/' + 'a'.repeat(22))).status === 404);
check('2  a guessed quote request is refused', (await call('/api/site-lead/00000000-0000-4000-8000-000000000000')).status === 404);

// 3 and 13. Keys in the browser or in Git
const SECRET = /sk-ant-[A-Za-z0-9_-]{20,}|sk_(live|test)_[A-Za-z0-9]{16,}|rk_live_[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,}|xox[bap]-[A-Za-z0-9-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const tracked = execSync('git ls-files', { maxBuffer: 1 << 28 }).toString().split('\n').filter(Boolean);
const texty = tracked.filter((f) => /\.(js|mjs|html|json|jsonc|py|md|css|txt|toml|ya?ml)$/.test(f) && !/^demo\/[a-z0-9]/.test(f));
const leaks = texty.filter((f) => { try { return SECRET.test(readFileSync(f, 'utf8')); } catch (e) { return false; } });
check('3  no API keys written in any file', leaks.length === 0, leaks.join(', '));
const envFiles = tracked.filter((f) => /(^|\/)\.env(\.|$)|\.dev\.vars$|\.pem$|credentials\.json$/.test(f));
check('13 no .env or key files in Git', envFiles.length === 0, envFiles.join(', '));
check('13 .gitignore keeps .env and .dev.vars out', /^\.env/m.test(readFileSync('.gitignore', 'utf8')) && /\.dev\.vars/.test(readFileSync('.gitignore', 'utf8')));

// 4 to 6. Prices and payments: card payments are Stripe's own pages, so there is no price or "paid" flag of ours to edit
const payPages = tracked.filter((f) => /^pay(\.html|\/)/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
check('4  payments go to Stripe\'s own checkout pages', /https:\/\/buy\.stripe\.com\//.test(payPages) && !/amount=|price=\d/.test(payPages));

// 8 and 9. Getting in without the key, and guessing it
check('8  building a demo needs the key', (await call('/api/demo/build', { method: 'POST', body: { lead } })).status === 401);
check('8  going live needs the key', (await call('/api/site/live', { method: 'POST', body: { lead, live: { email: 'a@b.co' } } })).status === 401);
let last;
for (let i = 0; i < 12; i++) last = await call('/api/demo/build', { method: 'POST', key: 'wrong-' + i, body: { lead }, ip: '198.51.100.7' });
check('9  wrong keys are cut off after a few tries', last.status === 429, 'got ' + last.status);
check('9  and the lock holds even with the right key', (await call('/api/demo/build', { method: 'POST', key: KEY, body: { lead }, ip: '198.51.100.7' })).status === 429);
check('9  other people are not locked out', (await call('/api/demo/build', { method: 'POST', key: KEY, body: { lead } })).status === 200);

// 11. Script in a name: everything typed in is shown as text
const evil = '<script>alert(1)</script><img src=x onerror=alert(1)>"\'';
const r = build({ ...lead, Business: 'Bob ' + evil, Town: 'Dubbo ' + evil, Licence: evil, Email: evil, Services: evil, Accreditations: evil },
  { n: evil, rev: [[evil, 'Great work and very tidy, would recommend. ' + evil]], q: [evil], tp: [evil], logo: 'https://x.test/a.png" onerror="alert(1)' }, {});
const html = Object.values(r.pages).join('\n');
check('11 script typed into a name is not run', !/<script>alert\(1\)|<img src=x onerror|onerror="alert/.test(html));
const ai = tidy({ h1: 'Hello <script>alert(1)</script>', services: [{ name: '<b>x</b>', blurb: 'ok', inc: ['a', 'b', 'c'] }] });
check('10 AI wording with code in it is thrown away', !ai || !/[<>]/.test(JSON.stringify(ai)));

// 12. Upload a non-photo
const b64 = (s) => Buffer.from(s).toString('base64');
const fake = 'data:image/png;base64,' + b64('<html><script>alert(1)</script></html> padding padding');
const png = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]).toString('base64');
let live = await (await call('/api/site/live', { method: 'POST', key: KEY, body: { lead, live: { email: 'a@b.co', logo: fake, photos: [fake, 'data:image/svg+xml;base64,' + b64('<svg onload="alert(1)"/>'), png] } } })).json();
check('12 a file that only calls itself a photo is dropped', live.ok && live.logo === false && live.photos === 1, JSON.stringify(live));
const img = await call('/site/test-plumbing-dubbo/' + [...store.keys()].find((k) => k.startsWith('liveimg:')).split('/').slice(1).join('/').replace(/^/, 'img/'));
check('12 photos are served as photos, never as pages', img.headers.get('Content-Type') === 'image/png' && img.headers.get('X-Content-Type-Options') === 'nosniff');

// 7. Send it 100 times
let ok = 0, stopped = 0;
for (let i = 0; i < 100; i++) {
  const s = (await call('/api/site-lead', { method: 'POST', form: { site: 'test-plumbing-dubbo', n: 'Sam', p: '0400 111 222' }, ip: '192.0.2.' + (i % 50) })).status;
  if (s === 200) ok++; else if (s === 429) stopped++;
}
check('7  100 quote requests in a row: most are stopped', ok <= 30 && stopped >= 70, `${ok} got through, ${stopped} stopped`);
let one = 0;
for (let i = 0; i < 20; i++) if ((await call('/api/site-lead', { method: 'POST', form: { site: 'nope', n: 'Sam', p: '0400 111 222' }, ip: '192.0.2.200' })).status === 429) one++;
check('7  one address is slowed after a handful', one >= 10, one + ' of 20 stopped');

// 14. Query the database: storage names are only ever letters, numbers and dashes
check('14 odd characters in a site name are refused', (await call('/api/site-lead', { method: 'POST', form: { site: "x' OR 1=1--", n: 'Sam', p: '0400 111 222' }, ip: '192.0.2.201' })).status === 404);
check('14 a path that climbs out of a site is refused', [404].includes((await call('/site/test-plumbing-dubbo/../../livecfg:test-plumbing-dubbo')).status));

// headers on everything
const page = await call('/site/test-plumbing-dubbo/');
check('   pages carry the safety headers', page.status === 200 && page.headers.get('X-Content-Type-Options') === 'nosniff' && !!page.headers.get('Strict-Transport-Security'));

globalThis.fetch = realFetch;
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll security checks passed.');
process.exit(failed ? 1 : 0);
