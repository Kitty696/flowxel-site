// Checks the details form's API with a made-up customer. Nothing is sent or saved outside this script.
// Run: node tools/kickoff-form/test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLink, handleForm, getAnswers, GOOGLE_OK, PHOTOS_OK, REVIEWS_OK } from '../../worker/onboard-api.js';

const kv = new Map();
const env = { ONBOARD_WEBHOOK: 'https://example.invalid/', DEMOS: {
  get: async (k, type) => { const v = kv.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
  put: async (k, v) => { kv.set(k, v); } } };
globalThis.fetch = async () => new Response('ok');
const post = (body) => new Request('https://flowxel.com/api', { method: 'POST', body: JSON.stringify(body) });
const img = 'data:image/jpeg;base64,/9j/AAAA';

const link = await (await makeLink(post({ lead: { Business: 'Testy Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 000' } }), env, true)).json();
const send = async (body) => { const r = await handleForm(post(body), env, null, link.token); return [r.status, await r.json()]; };
const read = async () => (await getAnswers(new Request('https://flowxel.com/api'), env, true, link.token)).json();
const old = { business: 'Testy Plumbing', phone: '0400 000 000', email: 'a@example.com', notes: 'Hi', prices: ['From $150'], photos: [img] };

// A form left open from before the new questions still sends, and nothing is taken as a yes.
assert.equal((await send(old))[0], 200);
let j = await read();
assert.match(j.brief, /Permission: NOT GIVEN/); assert.match(j.brief, /Photo permission: NOT GIVEN/);
assert.ok(j.gaps.some((g) => g.startsWith('Written yes')) && j.gaps.some((g) => g.startsWith('Permission to use')));
assert.match(j.answers.notes, /^Hi\n\nGoogle and branding answers/);

// A full form leaves nothing to ask for.
const full = { ...old, name: 'Sam', logo: img, photos: Array(8).fill(img), jobs: Array(8).fill({ what: 'Fixed a tap', suburb: 'Dubbo' }), photos_ok: true, licence: '123C', areas: 'Dubbo', hours: 'Mon-Fri', want: 'Hot water',
  domain: 'testyplumbing.example', registrar: 'VentraIP', base: 'Dubbo', visits: 'no', gbp: 'manage', gbp_link: 'https://g.page/r/abc123/review', google_email: 'sam@example.com', google_ok: true,
  colours: 'Navy #112233 and orange #FF8800', brand_on: ['Shirts', 'Spaceship'], logo_file: 'yes', insured: 'yes', notes: 'n'.repeat(5000) };
assert.equal((await send(full))[0], 200);
j = await read();
assert.deepEqual(j.gaps.map((g) => g.slice(0, 11)), ['More photos']);
assert.ok(j.brief.includes(GOOGLE_OK) && j.brief.includes(PHOTOS_OK) && !j.brief.includes('Spaceship'));
assert.ok(j.answers.notes.length <= 1500 && j.answers.notes.endsWith('then Load.'), 'the CRM keeps 1,500 characters of notes');
assert.deepEqual(j.kit, { businessName: 'Testy Plumbing', trade: 'Plumber', phone: '0400 000 000', website: 'testyplumbing.example', licence: '123C',
  reviewLink: 'https://g.page/r/abc123/review', country: 'AU', colourMain: '#112233', colourAccent: '#FF8800' });

// Sent again with no pictures: they stay. A yes to Google can be taken back.
await send({ ...full, logo: '', photos: [], photos_ok: false, google_ok: false, gbp_link: 'https://maps.app.goo.gl/x' });
j = await read();
assert.equal(j.answers.photos.length, 8); assert.equal(j.answers.logo, img); assert.equal(j.answers.photos_ok, true);
assert.match(j.brief, /Permission: NOT GIVEN/); assert.equal(j.kit.reviewLink, '', 'a map link must not become a review QR code');

// Bad input.
assert.equal((await send({ ...full, google_email: 'nope' }))[0], 400);
await send({ ...full, gbp: 'constructor', google_ok: 'false' });
j = await read(); assert.equal(j.answers.gbp, ''); assert.equal(j.answers.google_ok, false);

// The words they tick are the words the brief quotes.
const page = readFileSync(new URL('../../start/index.html', import.meta.url), 'utf8');
assert.ok(page.includes(`<span>${GOOGLE_OK}</span>`) && page.includes(`<span>${PHOTOS_OK}</span>`) && page.includes(`<span>${REVIEWS_OK}</span>`), 'the tick box wording differs from the brief');
console.log('All checks passed.');
