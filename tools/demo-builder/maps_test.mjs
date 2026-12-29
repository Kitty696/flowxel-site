// Checks a demo built from a Google Maps link alone: node tools/demo-builder/maps_test.mjs   (no internet, no keys: Google and Claude are pretend)
import { parseMaps, openMaps, pickPlace, townOf } from '../../worker/google-api.js';
import { settle, guess, SCHEMA, request } from '../../worker/infer.js';
import { handleDemoBuild } from '../../worker/demo-api.js';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) pass++; else { fail++; console.log('FAIL  ' + n, got === undefined ? '' : JSON.stringify(got)); } };
const eq = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), a);

// ---- reading a link
const CID = BigInt('0x7f3a2b1c4d5e6f70').toString();
eq('long link: name, listing number and pin', parseMaps('https://www.google.com/maps/place/Banksia+Plumbing/@-32.24,148.6,17z/data=!3m1!4b1!4m6!3m5!1s0x6b0f:0x7f3a2b1c4d5e6f70!8m2!3d-32.241!4d148.601'), { cid: CID, name: 'Banksia Plumbing', lat: -32.241, lng: 148.601 });
eq('phone share link', parseMaps('https://maps.google.com?q=Banksia+Plumbing,+Dubbo+NSW&ftid=0x6b0f:0x7f3a2b1c4d5e6f70&entry=gps'), { cid: CID, name: 'Banksia Plumbing, Dubbo NSW' });
eq('number-only link', parseMaps('https://maps.google.com/?cid=' + CID), { cid: CID });
eq('place id link', parseMaps('https://www.google.com/maps/place/?q=place_id:ChIJN1t_tDeuEmsRUsoyG83frY4').placeId, 'ChIJN1t_tDeuEmsRUsoyG83frY4');
eq('another site is refused', parseMaps('https://google.com.evil.example/maps/place/X'), null);
eq('a broken % does not throw', parseMaps('https://www.google.com/maps/place/100%/@-1.5,2.5,3z').lat, -1.5);
const hop = (map) => { const asked = []; const f = async (u) => { asked.push(String(u)); return new Response(null, { status: map[u] ? 302 : 200, headers: map[u] ? { Location: map[u] } : {} }); }; f.asked = asked; return f; };
let f = hop({ 'https://maps.app.goo.gl/AbC': 'https://www.google.com/maps/place/Banksia+Plumbing/data=!1s0x6b0f:0x7f3a2b1c4d5e6f70' });
eq('short link followed', await openMaps('https://maps.app.goo.gl/AbC', f), { cid: CID, name: 'Banksia Plumbing' });
f = hop({ 'https://share.google/XyZ': 'https://www.google.com/share.google?q=XyZ', 'https://www.google.com/share.google?q=XyZ': 'https://www.google.com/search?q=Banksia+Plumbing&kgmid=/g/1' });
eq('two-step share link: the code in the middle is not taken for a name', (await openMaps('https://share.google/XyZ', f)).name, 'Banksia Plumbing');
f = hop({ 'https://maps.app.goo.gl/AbC': 'https://consent.google.com/m?continue=' + encodeURIComponent('https://www.google.com/maps/place/Banksia+Plumbing/') });
eq('cookie page in the way', (await openMaps('https://maps.app.goo.gl/AbC', f)).name, 'Banksia Plumbing');
f = hop({ 'https://maps.app.goo.gl/AbC': 'https://internal.example/secret' });
eq('never follows a link off Google', [await openMaps('https://maps.app.goo.gl/AbC', f), f.asked.length], [null, 1]);

// ---- the right business
const P = (name, cid) => ({ displayName: { text: name }, googleMapsUri: cid ? 'https://maps.google.com/?cid=' + cid : undefined });
eq('picked by listing number, not by order', pickPlace([P('Banksia Plumbing Orange', '111111'), P('Banksia Plumbing', CID)], { cid: CID, name: 'Banksia Plumbing' }).matched, 'listing');
eq('no match is never a guess', pickPlace([P('Banksia Plumbing', '111111')], { cid: CID, name: 'Banksia Plumbing' }), { place: null, closest: ['Banksia Plumbing'] });
eq('name search takes the first', pickPlace([P('A', '1'), P('B', '2')], null).matched, 'first');
const part = (long, short, type) => ({ longText: long, shortText: short, types: [type, 'political'] });
eq('AU town with no street address', townOf([part('Marrickville', 'Marrickville', 'locality'), part('New South Wales', 'NSW', 'administrative_area_level_1'), part('Australia', 'AU', 'country')]), { town: 'Marrickville', state: 'NSW', market: 'AU', country: 'AU' });
eq('UK town and county', townOf([part('Twerton', 'Twerton', 'locality'), part('Bath', 'Bath', 'postal_town'), part('Somerset', 'Somerset', 'administrative_area_level_2'), part('England', 'England', 'administrative_area_level_1'), part('United Kingdom', 'GB', 'country')]), { town: 'Bath', state: 'Somerset', market: 'UK', country: 'GB' });
eq('no address', townOf(undefined), { town: '', state: '', market: '', country: '' });

// ---- what the answer has to stand up to
const seen = 'Reviews: Fixed our hot water in Newtown the same week. Cleared a blocked drain in Enmore too.';
const S = (name, like, proof, over) => Object.assign({ name, blurb: 'We come out and sort it.', inc: ['Gas and electric', 'Old unit taken away', 'Repairs too'], like, proof }, over);
const ans = (over) => Object.assign({ trade: 'Plumber', type: 'plumber', sure: 'medium', why: 'Reviews talk about hot water.', other: 'Handyman', town: 'Newtown', services: [S('Hot water repairs', 'Hot water systems', 'hot water')], areas: ['Newtown', 'Enmore', 'Bondi'], customers: 'homes', urgent: true, known_for: ['Turns up on time'], photos: [], colour: '#1F5FD1' }, over);
let r = settle(ans(), { seen, name: 'X', town: 'Marrickville' });
eq('kept', [r.trade, r.type, r.services.map((s) => [s.name, s.at]), r.areas, r.other], ['Plumber', 'Plumber', [['Hot water repairs', 1]], ['Newtown', 'Enmore'], 'Handyman']);
eq('a suburb nobody mentioned is dropped', r.areas.includes('Bondi'), false);
eq('its own town is not listed as somewhere else', settle(ans(), { seen, name: 'X', town: 'Newtown' }).areas, ['Enmore']);
eq('a service with made-up proof is dropped', settle(ans({ services: [S('Gas fitting', 'Gas fitting', 'gas heater installed')] }), { seen, name: 'X' }).services, []);
eq('a service with no matching picture is dropped', settle(ans({ services: [S('Hot water', 'Spaceships', 'hot water')] }), { seen, name: 'X' }).services, []);
eq('two services for one picture: the first stays', settle(ans({ services: [S('Hot water', 'Hot water systems', 'hot water'), S('Heat pumps', 'Hot water systems', 'hot water')] }), { seen, name: 'X' }).services.map((s) => s.name), ['Hot water']);
eq('advert wording is dropped', settle(ans({ services: [S('Hot water', 'Hot water systems', 'hot water', { blurb: 'Premium hot water, guaranteed.' })] }), { seen, name: 'X' }).services, []);
eq('markup is dropped', settle(ans({ type: '<b>x</b>', areas: ['<i>Newtown'] }), { seen, name: 'X' }).areas, []);
eq('an unknown trade is not used', settle(ans({ trade: 'Wizard', type: '' }), { seen, name: 'X' }), null);
eq('a trade typed by a person wins', settle(ans(), { seen, name: 'X', fixed: 'Electrician' }).trade, 'Electrician');
r = settle(ans({ photos: [{ n: 1, use: 'no', why: 'flyer' }, { n: 2, use: 'yes', why: '' }, { n: 3, use: 'first', why: '' }, { n: 9, use: 'first', why: '' }] }), { seen, name: 'X', shown: ['a', 'b', 'c', 'd'] });
eq('photos: best first, flyer out, unjudged kept', [r.photos, r.photos_left_out], [['c', 'b', 'd'], 1]);
eq('its colour is used, a yellow that would turn olive is not', [settle(ans({ colour: '#E8622A' }), { seen, name: 'X' }).colour, settle(ans({ colour: '#D3E020' }), { seen, name: 'X' }).colour, settle(ans({ colour: 'blue' }), { seen, name: 'X' }).colour], ['#BC4F22', '', '']);
eq('a real service with no picture is told to the designer', settle(ans({ services: [S('Gutters', '', 'blocked drain')] }), { seen, name: 'X' }).also, ['Gutters']);
eq('nothing back', settle(null, { seen }), null);
ok('every field is asked for', SCHEMA.required.length === Object.keys(SCHEMA.properties).length);

// ---- with no AI: Google's category, and it knows a shop from a trade
eq('by Google tag', guess({ type: 'Plumber', types: ['plumber'] }, 'X').trade, 'Plumber');
eq('by category words', guess({ type: 'Landscaper', types: [] }, 'X').trade, 'Landscaping');
eq('carpet shop is not a trade', [guess({ type: 'Carpet store' }, 'X').trade, guess({ type: 'Carpet store' }, 'X').type], ['', 'Carpet store']);
eq('pet shop is not a groomer', guess({ type: 'Pet store' }, 'X').trade, '');
eq('vague category falls back to the name', guess({ type: 'General contractor' }, 'Banksia Fencing').trade, 'Fencing');
eq('a pub called The Painters Arms', guess({ type: '' }, 'Painters Arms Hotel').trade, '');
eq('web photos are never sent, Google ones are', request({ name: 'X', photos: ['places/abc', 'https://x.example/a.jpg'] }).shown, ['places/abc']);

// ---- the whole way: a link in, a website out
const store = new Map(), real = globalThis.fetch; let calls = [], ai = ans({ photos: [{ n: 1, use: 'no', why: 'flyer' }, { n: 2, use: 'first', why: 'van' }] }), aiStatus = 200;
const listing = (over) => Object.assign({ id: 'p1', displayName: { text: 'Banksia Plumbing' }, formattedAddress: 'Marrickville NSW, Australia', nationalPhoneNumber: '0400 000 111', googleMapsUri: 'https://maps.google.com/?cid=' + CID, rating: 4.9, userRatingCount: 31,
  primaryTypeDisplayName: { text: 'General contractor' }, types: ['general_contractor'], pureServiceAreaBusiness: true, businessStatus: 'OPERATIONAL',
  addressComponents: [part('Marrickville', 'Marrickville', 'locality'), part('New South Wales', 'NSW', 'administrative_area_level_1'), part('Australia', 'AU', 'country')],
  photos: [1, 2, 3].map((n) => ({ name: 'places/p1/photos/' + n, widthPx: 1600, heightPx: 1000 })),
  reviews: [{ rating: 5, text: { text: 'Fixed our hot water in Newtown the same week, really happy with it.' }, authorAttribution: { displayName: 'Jo Smith' } }, { rating: 5, text: { text: 'Cleared a blocked drain in Enmore and left it clean.' }, authorAttribution: { displayName: 'Al Jones' } }] }, over);
let place = listing();
globalThis.fetch = async (url, init) => {
  const u = String(url && url.url ? url.url : url); calls.push([u, init && init.body ? JSON.parse(init.body) : null]);
  const j = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  if (u === 'https://maps.app.goo.gl/AbC') return new Response(null, { status: 302, headers: { Location: 'https://www.google.com/maps/place/Banksia+Plumbing/data=!1s0x6b0f:0x7f3a2b1c4d5e6f70' } });
  if (u.includes('places:searchText')) return j({ places: [listing({ displayName: { text: 'Banksia Plumbing Orange' }, googleMapsUri: 'https://maps.google.com/?cid=1234567' }), place] });
  if (u.includes('/media?')) return j({ photoUri: 'https://lh3.googleusercontent.com/places/photo' + /photos\/(\d)/.exec(u)[1] + '=s4800-w1600' });
  if (u.includes('api.anthropic.com')) return aiStatus !== 200 ? j({ type: 'error', error: { type: 'invalid_request_error', message: 'no' } }, aiStatus)
    : j({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(ai) }] });
  return new Response('', { status: 404 });
};
const env = { STUDIO_KEY: 'k', GOOGLE_PLACES_KEY: 'g', ANTHROPIC_API_KEY: 'a', DEMOS: { put: async (k, v) => store.set(k, v) }, ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
const post = async (body) => { calls = []; store.clear(); const res = await handleDemoBuild(new Request('https://flowxel.com/api/demo/build', { method: 'POST', headers: { Authorization: 'Bearer k' }, body: JSON.stringify(body) }), env); return [res.status, await res.json()]; };
let [st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC' });
eq('built from the link alone', [st, j.name, j.town, j.trade, j.slug], [200, 'Banksia Plumbing', 'Marrickville', 'Plumber', 'banksia-plumbing-marrickville']);
eq('what was worked out', [j.worked_out.by, j.worked_out.sure, j.worked_out.other, j.worked_out.services.map((s) => s.name), j.worked_out.areas, j.worked_out.photos_left_out], ['ai', 'medium', 'Handyman', ['Hot water repairs'], ['Newtown', 'Enmore'], 1]);
const search = calls.find((c) => c[0].includes('searchText'))[1];
eq('asks Google for mobile businesses too', search.includePureServiceAreaBusinesses, true);
const home = store.get(j.slug + '/');
ok('their service is on the page, the standard ones it did not replace stay', home.includes('Hot water repairs') && !home.includes('Hot water systems') && home.includes('Blocked drains'));
ok('the suburbs are on the page', home.includes('get around to Newtown and Enmore too'));
ok('their best photo is used and the flyer is not', home.includes('places/photo2') && ![...store.values()].some((h) => h.includes('places/photo1')));
ok('the photos were looked at', calls.find((c) => c[0].includes('anthropic'))[1].messages[0].content.filter((b) => b.type === 'image').length === 3);
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC', lead: { Trade: 'Electrician' } });
eq('a typed trade wins', [j.trade, j.worked_out.by], ['Electrician', 'typed']);
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC', lead: { Trade: 'Carpet shop' }, general: true });
eq('"something else" is built as that, not as the nearest trade', [st, j.trade_known, j.industry.type], [200, false, 'Carpet shop']);
ai = ans({ trade: 'None of these', type: 'Carpet shop', services: [S('Carpet', '', 'hot water'), S('Rugs', '', 'blocked drain')] });
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC' });
eq('not a trade: general layout, its own name', [st, j.trade_known, j.industry.type, j.worked_out.type], [200, false, 'Carpet shop', 'Carpet shop']);
aiStatus = 400;
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC' });
eq('AI refuses: still built, from Google and the name', [st, j.trade, j.worked_out.by, j.photos], [200, 'Plumber', 'google', 3]);
eq('three ways were tried', calls.filter((c) => c[0].includes('anthropic')).length, 3);
aiStatus = 200; place = listing({ nationalPhoneNumber: undefined });
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC' });
eq('no phone on the listing: asks for it, keeps the rest, spends nothing on AI', [st, j.error, j.found.lead.Town, calls.some((c) => c[0].includes('anthropic'))], [400, 'Missing: Phone', 'Marrickville', false]);
place = listing({ googleMapsUri: 'https://maps.google.com/?cid=7654321' });
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC' });
eq('wrong business is never built', [st, store.size, /did not bring back/.test(j.error)], [404, 0, true]);
place = listing({ businessStatus: 'CLOSED_PERMANENTLY' });
[st, j] = await post({ maps: 'https://maps.app.goo.gl/AbC' });
eq('closed for good is said', [st, j.warnings], [200, ['Google says this business has closed for good.']]);
[st, j] = await post({ lead: { Business: 'Banksia Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 111' } });
eq('a normal lead is built as before, with no lookup and no AI', [st, j.trade, j.worked_out, calls.length], [200, 'Plumber', undefined, 0]);
globalThis.fetch = real;

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
