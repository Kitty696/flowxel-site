// Looks a business up on Google for the Demo Studio, so a demo can be built with their own photos, reviews and logo.
// POST /api/google/find   (Authorization: Bearer <DEMO_BUILD_KEY or STUDIO_KEY>)
//   body: { business, town?, state?, market?, maps? }   market = AU (default), US or UK: where Google looks first   maps = the lead's Google Maps link; when it can be read it decides the match
//   -> { ok, via, matched, place: { name, address, phone, website, maps, rating, reviews, type, types, about, town, state, market, country, status, service_area },
//        google: { n, ph: [photo], rev: [[name, text]], logo? } }   `google` goes straight into POST /api/demo/build.
//   A link that points at one business but can't be matched to it answers place: null with `closest`, never a guess.
// lookup() is the same thing for other code in the worker: POST /api/demo/build uses it when it is given only a Maps link.
// Uses Google's Places API (New) with the GOOGLE_PLACES_KEY Worker secret. One Text Search per lookup, plus one
// Place Photos call per photo. Google has no logo for a business, so the logo is read from their own website.
import { authorised } from './demo-api.js';
import { findLogo } from './site-read.js';
export { findLogo };   // lives with the rest of the website reading now

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});

const FIELDS = ['id', 'displayName', 'formattedAddress', 'nationalPhoneNumber', 'websiteUri', 'googleMapsUri', 'rating',
  'userRatingCount', 'primaryTypeDisplayName', 'photos', 'reviews',
  // Priced at or below `reviews`, so asking for them does not change what a lookup costs.
  'types', 'editorialSummary', 'addressComponents', 'businessStatus', 'pureServiceAreaBusiness'].map((f) => 'places.' + f).join(',');
const MAX_PHOTOS = 8;
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();

// A photo address from Google, cut down to the id the demo builder sizes itself (see photo() in demo.js).
export function photoId(uri) {
  const m = /^https:\/\/lh\d\.googleusercontent\.com\/([^=?#]+)/.exec(String(uri || ''));
  if (m) return m[1];
  return /^https:\/\//.test(String(uri || '')) ? String(uri) : '';
}

// The business's own photos first, then customers' photos.
export function orderPhotos(photos, name) {
  const mine = (p) => (p.authorAttributions || []).some((a) => norm(a.displayName) === norm(name));
  const list = (photos || []).filter((p) => p && p.name && (p.widthPx || 0) >= (p.heightPx || 0) * 0.6);
  return list.filter(mine).concat(list.filter((p) => !mine(p)));
}

// Four and five star reviews that say something, newest first as Google gives them.
export function pickReviews(reviews) {
  const out = [];
  for (const r of reviews || []) {
    const text = String((r.text && r.text.text) || (r.originalText && r.originalText.text) || '').replace(/\s+/g, ' ').trim();
    const who = String((r.authorAttribution && r.authorAttribution.displayName) || '').trim();
    if ((r.rating || 0) >= 4 && text.length >= 20) out.push([who, text]);
  }
  return out;
}

const googleHost = (h) => /(^|\.)google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(h);   // google.com, google.fr, google.com.au, google.co.uk; not google.com.example.net
const SHORT = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google)$/;

// What a Google Maps link says about the business: its place id, its listing number (cid), its name and where it is.
export function parseMaps(link) {
  let u; try { u = new URL(String(link || '').trim()); } catch (e) { return null; }
  if (u.protocol !== 'https:' || !googleHost(u.hostname) || u.pathname === '/share.google') return null;
  const out = {};
  let full; try { full = decodeURIComponent(u.pathname + u.search).replace(/\+/g, ' '); } catch (e) { full = u.pathname + u.search; }
  const id = u.searchParams.get('query_place_id') || u.searchParams.get('place_id') || (/place_id:([\w-]{20,})/.exec(full) || [])[1] || (/!1s(ChIJ[\w-]{15,})/.exec(full) || [])[1];
  if (id && /^[\w-]{20,}$/.test(id)) out.placeId = id;
  // Every listing has one number. A link carries it as cid=<number>, or as the second half of 0x...:0x... in hex.
  const hex = /0x[0-9a-f]{1,16}:0x([0-9a-f]{1,16})\b/i.exec(full), dec = u.searchParams.get('cid') || u.searchParams.get('ludocid') || '';
  if (/^\d{5,20}$/.test(dec)) out.cid = dec; else if (hex) out.cid = BigInt('0x' + hex[1]).toString();
  const nm = /\/maps\/place\/([^/@]+)/.exec(full);
  const q = u.searchParams.get('q') || u.searchParams.get('query') || '';
  if (nm) out.name = nm[1].trim(); else if (q && !/^place_id:/.test(q) && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(q)) out.name = q.trim();
  const pin = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(full) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(full);
  if (pin) { out.lat = +pin[1]; out.lng = +pin[2]; }
  return out.placeId || out.cid || out.name || out.lat != null ? out : null;
}

// Short share links (maps.app.goo.gl/...) and links with only a listing number say who they mean once followed.
// Only ever opens Google's own addresses, five steps at most.
export async function openMaps(link, fetcher = fetch) {
  let at = String(link || '').trim(), best = parseMaps(at);
  for (let i = 0; i < 5; i++) {
    let u; try { u = new URL(at); } catch (e) { break; }
    if (u.hostname.startsWith('consent.google.')) { at = u.searchParams.get('continue') || ''; const c = parseMaps(at); if (c) best = Object.assign({}, best, c); if (c && (c.placeId || c.name)) break; if (!at) break; continue; }
    if (best && (best.placeId || best.name)) break;
    if (u.protocol !== 'https:' || !(SHORT.test(u.hostname) || googleHost(u.hostname))) break;
    let to = '';
    try { to = (await fetcher(u.href, { redirect: 'manual', signal: AbortSignal.timeout(4000) })).headers.get('Location') || ''; } catch (e) { break; }
    if (!to) break;
    try { at = new URL(to, u.href).href.replace(/^http:/, 'https:'); } catch (e) { break; }
    const next = parseMaps(at);
    if (next) best = Object.assign({}, best, next);
  }
  return best;
}
const cidOf = (p) => (/[?&]cid=(\d+)/.exec(String((p && p.googleMapsUri) || '')) || [])[1] || '';

// Of what Google's search gave back, the business the link points at. -> { place, matched: 'listing' | 'name' | 'first' } or { closest }
export function pickPlace(places, m) {
  const list = (places || []).filter((p) => p && p.displayName);
  if (!list.length) return { place: null };
  if (!m || !m.cid) return { place: list[0], matched: 'first' };
  const hit = list.find((p) => cidOf(p) === m.cid);
  if (hit) return { place: hit, matched: 'listing' };
  const same = list.filter((p) => m.name && norm(p.displayName.text) === norm(m.name));
  if (same.length === 1 && !cidOf(same[0])) return { place: same[0], matched: 'name' };   // Google gave no listing number to compare
  return { place: null, closest: list.slice(0, 3).map((p) => p.displayName.text) };
}

// Town, state and country from the parts of the address Google gives. Works for a mobile business with no street address.
const MARKET = { AU: 'AU', US: 'US', GB: 'UK' };
export function townOf(parts) {
  const get = (...types) => { for (const t of types) { const c = (parts || []).find((x) => x && (x.types || []).includes(t)); if (c) return c; } return null; };
  const c = get('country'), country = (c && c.shortText) || '', market = MARKET[country] || '';
  const t = market === 'UK' ? get('postal_town', 'locality') : get('locality', 'sublocality_level_1', 'sublocality', 'neighborhood', 'postal_town');
  const s = market === 'UK' ? get('administrative_area_level_2') : get('administrative_area_level_1');
  return { town: (t && t.longText) || '', state: (s && (market === 'UK' ? s.longText : s.shortText)) || '', market, country };
}

async function logoFrom(site) {
  let u; try { u = new URL(site); } catch (e) { return ''; }
  if (!/^https?:$/.test(u.protocol) || /(facebook|instagram|linkedin|google|yellowpages|hipages|oneflare|linktr)\./i.test(u.hostname)) return '';
  try {
    const res = await fetch(u.origin + '/', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; site-preview)', Accept: 'text/html' }, signal: AbortSignal.timeout(4000), redirect: 'follow' });
    if (!res.ok || !/html/i.test(res.headers.get('Content-Type') || '')) return '';
    const html = (await res.text()).slice(0, 400000);
    return findLogo(html, res.url || u.origin + '/');
  } catch (e) { return ''; }
}

async function photoUri(name, key) {
  try {
    const res = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=1600&skipHttpRedirect=true`, { headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return '';
    return photoId((await res.json()).photoUri);
  } catch (e) { return ''; }
}

// -> { status, data }: data is what /api/google/find answers.
export async function lookup(env, { business, town, state, market, maps }) {
  const say = (data, status = 200) => ({ status, data });
  if (!env.GOOGLE_PLACES_KEY) return say({ error: 'Google lookup is not switched on yet: the GOOGLE_PLACES_KEY secret is missing on the worker.', setup: true }, 503);
  business = String(business || '').trim().slice(0, 120);
  const link = String(maps || '').trim().slice(0, 2000);
  const m = link ? await openMaps(link) : null;
  const words = (m && m.name) || business;
  if (!words && !(m && m.placeId)) return say({ error: link ? 'That Google Maps link could not be read. Type the business name instead.' : 'Type the business name first.' }, 400);
  const head = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY };
  const byId = () => fetch('https://places.googleapis.com/v1/places/' + m.placeId + '?languageCode=en', { signal: AbortSignal.timeout(8000), headers: Object.assign({ 'X-Goog-FieldMask': FIELDS.replace(/places\./g, '') }, head) });
  const search = () => {
    // A tradie with no street address is only found when we ask for service-area businesses too.
    const q = { regionCode: { US: 'US', UK: 'GB' }[String(market || '').toUpperCase()] || 'AU', languageCode: 'en', pageSize: m && m.cid ? 5 : 1, includePureServiceAreaBusinesses: true };
    if (m) {
      q.textQuery = words.slice(0, 200);
      if (m.lat != null) q.locationBias = { circle: { center: { latitude: m.lat, longitude: m.lng }, radius: 500 } };
    } else q.textQuery = [business, String(town || '').trim(), String(state || '').trim()].filter(Boolean).join(' ').slice(0, 200);
    return fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', signal: AbortSignal.timeout(8000), headers: Object.assign({ 'X-Goog-FieldMask': FIELDS }, head), body: JSON.stringify(q) });
  };
  let one = !!(m && m.placeId), res = await (one ? byId() : search());
  if (one && !res.ok && words && (res.status === 404 || res.status === 400)) { one = false; res = await search(); }   // place ids go out of date
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const why = (data.error && data.error.message) || 'Google refused the lookup.';
    console.log('[google-find] ' + res.status + ' ' + why);
    return say({ error: 'Google said: ' + why }, 502);
  }
  const via = m ? 'link' : 'name';
  const pick = one ? { place: data.displayName ? data : null, matched: 'listing' } : pickPlace(data.places, m);
  const p = pick.place;
  if (!p) return say(Object.assign({ ok: true, via, place: null }, pick.closest ? { closest: pick.closest } : {}));
  const name = p.displayName.text || words;
  const [ph, logo] = await Promise.all([
    Promise.all(orderPhotos(p.photos, name).slice(0, MAX_PHOTOS).map((x) => photoUri(x.name, env.GOOGLE_PLACES_KEY))).then((a) => a.filter(Boolean)),
    p.websiteUri ? logoFrom(p.websiteUri) : '',
  ]);
  const google = { n: name, ph, rev: pickReviews(p.reviews) };
  if (logo) google.logo = logo;
  return say({ ok: true, via, matched: pick.matched, google, place: Object.assign({
    name, address: p.formattedAddress || '', phone: p.nationalPhoneNumber || '', website: p.websiteUri || '', maps: p.googleMapsUri || '',
    rating: p.rating || 0, reviews: p.userRatingCount || 0, type: (p.primaryTypeDisplayName && p.primaryTypeDisplayName.text) || '',
    types: (p.types || []).slice(0, 12), about: (p.editorialSummary && p.editorialSummary.text) || '', status: p.businessStatus || '', service_area: !!p.pureServiceAreaBusiness }, townOf(p.addressComponents)) });
}

export async function handleGoogleFind(request, env) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised(request, env)) return json({ error: 'Not allowed.' }, 401);
  let body; try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const { status, data } = await lookup(env, body || {});
  return json(data, status);
}
