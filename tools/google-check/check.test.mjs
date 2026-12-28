// node --test tools/google-check/check.test.mjs
// Builds a made-up customer site with the real worker (storage kept in memory) and runs the Google check on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/index.js';
import { check } from './check.mjs';

const DOMAIN = 'example-plumbing.com.au';
function storage() {
  const m = new Map();
  const read = (v, t) => (v == null ? null : t === 'json' ? JSON.parse(v) : v);
  return { get: async (k, t) => read(m.get(k), t), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, getWithMetadata: async (k) => ({ value: m.get(k) ?? null, metadata: null }) };
}
async function site(change = (res) => res) {
  const env = { DEMOS: storage(), STUDIO_KEY: 'test', ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } };
  const lead = { Business: 'Example Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '02 5550 1234', Licence: '123456C', 'Google rating': '4.9', 'Google reviews': '31' };
  const res = await worker.fetch(new Request('https://flowxel.com/api/site/live', { method: 'POST', headers: { authorization: 'Bearer test', 'content-type': 'application/json' },
    body: JSON.stringify({ lead, live: { email: 'owner@example.com', domain: DOMAIN } }) }), env, {});
  assert.equal(res.status, 200, await res.clone().text());
  const slug = (await res.json()).slug;
  return { slug, fetch: async (url, init) => change(await worker.fetch(new Request(url, init), env, {}), new URL(url)) };
}
const names = (r) => r.fails.map((f) => f.name);
const edit = (fn) => async (res) => (/html/.test(res.headers.get('content-type') || '') ? new Response(fn(await res.text()), res) : res);

test('a site made live by the worker passes', async () => {
  const s = await site();
  const r = await check(`https://${DOMAIN}`, { preview: `https://flowxel.com/site/${s.slug}/`, fetch: s.fetch });
  assert.deepEqual(r.fails, []);
  assert.ok(r.pages >= 8, `${r.pages} pages`);
});

test('common faults are caught', async () => {
  const cases = [
    ['No page is hidden from Google (noindex)', edit((h) => h.replace('index,follow', 'noindex'))],
    ['Each page names its one address (canonical)', edit((h) => h.replace(/<link rel="canonical"[^>]*>/, ''))],
    ['Each page has its own title', edit((h) => h.replace(/<title>[^<]*/, '<title>Home'))],
    ['No copied star rating in the markup', edit((h) => h.replace('"telephone"', '"aggregateRating":{"ratingValue":4.9},"telephone"'))],
    ['sitemap.xml lists the pages', (res, url) => (url.pathname === '/sitemap.xml' ? new Response('', { status: 404 }) : res)],
    ['robots.txt lets Google in', (res, url) => (url.pathname === '/robots.txt' ? new Response('User-agent: *\nDisallow: /\n') : res)],
    ['Missing pages answer 404', (res) => (res.status === 404 ? new Response(res.body, { headers: res.headers }) : res)],
    ['Words are in the page itself, not added by scripts', edit((h) => h.replace(/<body[\s\S]*/, '<body><div id="root"></div></body></html>'))],
    ['Images have a description (alt)', edit((h) => h.replace('</main>', '<img src="/x.jpg"></main>'))],
  ];
  const found = await Promise.all(cases.map(async ([, change]) => names(await check(`https://${DOMAIN}`, { fetch: (await site(change)).fetch }))));
  cases.forEach(([name], i) => assert.ok(found[i].includes(name), `${name}: got ${found[i].join(' | ')}`));
});
