// node --test tools/google-check/check.test.mjs
// Builds a made-up customer site with the real worker (storage kept in memory) and runs the Google check on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/index.js';
import { build } from '../../worker/demo.js';
import { check, checkAll, shutOut } from './check.mjs';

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
  assert.deepEqual(r.warns.filter((w) => /AI|facts/.test(w.name)), []);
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

test('the facts page says only what we were given', async () => {
  const s = await site();
  const h = await (await s.fetch(`https://${DOMAIN}/facts/`)).text();
  for (const want of ['The facts about Example Plumbing', 'Dubbo, NSW', '02 5550 1234', '123456C', 'Last updated']) assert.ok(h.includes(want), want);
  const main = h.match(/<main>[\s\S]*<\/main>/)[0];
  assert.doesNotMatch(main, /ABN|Email:|Accreditations|undefined|null|4\.9/);
  assert.match(await (await s.fetch(`https://${DOMAIN}/`)).text(), /href="\/facts\/"/);
});

test('a business outside the trades only lists services it gave us', () => {
  const facts = (more) => build({ Business: 'Corner Books', Trade: 'Bookshop', Town: 'Dubbo', Phone: '02 5550 1234', ...more }, {}, { live: {} }).pages['facts/'].match(/<main>[\s\S]*<\/main>/)[0];
  assert.doesNotMatch(facts({}), /Bookings|What Corner Books does/);
  assert.match(facts({ Services: 'New books, Book club, Gift wrapping' }), /Book club/);
});

test('robots.txt that turns AI away is caught', async () => {
  const managed = 'User-agent: *\nAllow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: AwarioBot\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n';
  assert.equal(shutOut(managed, 'GPTBot'), true);
  assert.equal(shutOut(managed, 'claudebot'), true);
  assert.equal(shutOut(managed, 'OAI-SearchBot'), false);
  assert.equal(shutOut('User-agent: *\nDisallow: /\n', 'OAI-SearchBot'), true);
  assert.equal(shutOut('User-agent: *\nDisallow: /admin\n', 'GPTBot'), false);
  const robots = (body) => (res, url) => (url.pathname === '/robots.txt' ? new Response(body) : res);
  const run = async (body) => check(`https://${DOMAIN}`, { fetch: (await site(robots(body))).fetch });
  const training = await run(managed), all = await run('User-agent: PerplexityBot\nDisallow: /\n');
  assert.ok(training.warns.some((w) => w.name.startsWith('AI training crawlers')));
  assert.ok(!names(training).some((n) => n.startsWith('AI')));
  assert.ok(names(all).includes('AI assistants may read the site (robots.txt)'));
});

test('many sites are checked in one go, and one bad address does not stop the rest', async () => {
  const s = await site();
  const get = async (url, init) => { if (!url.includes(DOMAIN)) throw new Error('not found'); return s.fetch(url, init); };
  const r = await checkAll([`https://${DOMAIN}`, 'https://missing.example'], { fetch: get });
  assert.deepEqual(r.map((x) => x.fails.length > 0), [false, true]);
});
