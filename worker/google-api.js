// Looks a business up on Google for the Demo Studio, so a demo can be built with their own photos, reviews and logo.
// POST /api/google/find   (Authorization: Bearer <DEMO_BUILD_KEY or STUDIO_KEY>)
//   body: { business, town?, state?, market?, maps? }   market = AU (default), US or UK: where Google looks first   maps = the lead's Google Maps link; when it can be read it decides the match
//   -> { ok, place: { name, address, phone, website, maps, rating, reviews, type },
//        google: { n, ph: [photo], rev: [[name, text]], logo? } }   `google` goes straight into POST /api/demo/build.
// Uses Google's Places API (New) with the GOOGLE_PLACES_KEY Worker secret. One Text Search per lookup, plus one
// Place Photos call per photo. Google has no logo for a business, so the logo is read from their own website.
import { authorised } from './demo-api.js';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});

const FIELDS = ['id', 'displayName', 'formattedAddress', 'nationalPhoneNumber', 'websiteUri', 'googleMapsUri', 'rating',
  'userRatingCount', 'primaryTypeDisplayName', 'photos', 'reviews'].map((f) => 'places.' + f).join(',');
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

// Their logo, from the home page of their own website. Returns an https address or ''.
export function findLogo(html, base) {
  const abs = (u) => { try { const x = new URL(u.replace(/&amp;/g, '&'), base); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };
  const attr = (tag, k) => { const m = new RegExp('\\s' + k + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(tag); return m ? (m[2] ?? m[3] ?? m[4] ?? '') : ''; };
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgs) {
    const src = attr(tag, 'src') || attr(tag, 'data-src') || (attr(tag, 'srcset') || attr(tag, 'data-srcset')).split(/[\s,]+/)[0];
    if (!src || /^data:/i.test(src)) continue;
    const hay = [attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'alt'), src].join(' ');
    if (/logo/i.test(hay) && !/(facebook|instagram|google|payment|visa|mastercard|afterpay|hipages|badge|award|partner|member)/i.test(hay)) { const u = abs(src); if (u) return u; }
  }
  const links = html.match(/<link\b[^>]*>/gi) || [];
  const touch = links.find((t) => /apple-touch-icon/i.test(attr(t, 'rel')));
  return touch ? abs(attr(touch, 'href')) : '';
}

// What a Google Maps link from the lead list says about the business: its place id, its name and where it is.
export function parseMaps(link) {
  let u; try { u = new URL(String(link || '').trim()); } catch (e) { return null; }
  if (u.protocol !== 'https:' || !/(^|\.)google\.[a-z.]+$/.test(u.hostname)) return null;
  const out = {};
  const full = decodeURIComponent(u.pathname + u.search).replace(/\+/g, ' ');
  const id = u.searchParams.get('query_place_id') || u.searchParams.get('place_id') || (/place_id:([\w-]{20,})/.exec(full) || [])[1] || (/!1s(ChIJ[\w-]{15,})/.exec(full) || [])[1];
  if (id && /^[\w-]{20,}$/.test(id)) out.placeId = id;
  const nm = /\/maps\/place\/([^/@]+)/.exec(full);
  const q = u.searchParams.get('q') || u.searchParams.get('query') || '';
  if (nm) out.name = nm[1].trim(); else if (q && !/^place_id:/.test(q) && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(q)) out.name = q.trim();
  const pin = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(full) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(full);
  if (pin) { out.lat = +pin[1]; out.lng = +pin[2]; }
  return out.placeId || out.name || out.lat != null ? out : null;
}

// Short share links (maps.app.goo.gl/...) only say where they point once followed.
async function openShort(link) {
  let u; try { u = new URL(String(link || '').trim()); } catch (e) { return link; }
  if (u.protocol !== 'https:' || !/^(maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google)$/.test(u.hostname)) return link;
  try {
    const res = await fetch(u.href, { redirect: 'manual', signal: AbortSignal.timeout(4000) });
    return res.headers.get('Location') || link;
  } catch (e) { return link; }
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

// Is the listing Google found the business we asked about? Used when nobody is there to look at the match.
const FILLER = new Set(['the', 'and', 'pty', 'ltd', 'limited', 'inc', 'llc', 'co', 'company', 'services', 'service', 'group']);
export function sameBusiness(asked, found) {
  const words = (s) => norm(s).split(' ').filter((w) => w.length > 1 && !FILLER.has(w));
  const a = words(asked), b = new Set(words(found));
  if (!a.length || !b.size) return false;
  const hit = a.filter((w) => b.has(w)).length;
  return hit >= Math.ceil(a.length / 2) && hit >= Math.min(2, a.length, b.size);
}

// The lookup itself. q: { business, town?, state?, market?, maps? }
// -> { status, error? } when it could not be done, or { status: 200, via?, google?, place } (place null = not on Google).
export async function lookup(env, q) {
  if (!env.GOOGLE_PLACES_KEY) return { status: 503, error: 'Google lookup is not switched on yet: the GOOGLE_PLACES_KEY secret is missing on the worker.', setup: true };
  const business = String(q.business || '').trim().slice(0, 120);
  const link = String(q.maps || '').trim().slice(0, 2000);
  const m = link ? parseMaps(await openShort(link)) : null;
  if (!business && !m) return { status: 400, error: link ? 'That Google Maps link could not be read. Type the business name instead.' : 'Type the business name first.' };
  const head = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY };
  let res, via = 'name';
  if (m && m.placeId) {
    via = 'link';
    res = await fetch('https://places.googleapis.com/v1/places/' + m.placeId + '?languageCode=en', { signal: AbortSignal.timeout(8000), headers: Object.assign({ 'X-Goog-FieldMask': FIELDS.replace(/places\./g, '') }, head) });
  } else {
    const search = { regionCode: { US: 'US', UK: 'GB' }[String(q.market || '').toUpperCase()] || 'AU', languageCode: 'en', pageSize: 1 };
    if (m && (m.name || m.lat != null)) {
      via = 'link';
      search.textQuery = (m.name || business).slice(0, 200);
      if (m.lat != null) search.locationBias = { circle: { center: { latitude: m.lat, longitude: m.lng }, radius: 500 } };
    } else search.textQuery = [business, String(q.town || '').trim(), String(q.state || '').trim()].filter(Boolean).join(' ').slice(0, 200);
    res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST', signal: AbortSignal.timeout(8000), headers: Object.assign({ 'X-Goog-FieldMask': FIELDS }, head), body: JSON.stringify(search) });
  }
  let data = await res.json().catch(() => ({}));
  if (res.ok && m && m.placeId) data = { places: [data] };
  if (!res.ok) {
    const why = (data.error && data.error.message) || 'Google refused the lookup.';
    console.log('[google-find] ' + res.status + ' ' + why);
    return { status: 502, error: 'Google said: ' + why };
  }
  const p = (data.places || [])[0];
  if (!p || !p.displayName) return { status: 200, place: null };
  const name = (p.displayName && p.displayName.text) || business;
  const [ph, logo] = await Promise.all([
    Promise.all(orderPhotos(p.photos, name).slice(0, MAX_PHOTOS).map((x) => photoUri(x.name, env.GOOGLE_PLACES_KEY))).then((a) => a.filter(Boolean)),
    p.websiteUri ? logoFrom(p.websiteUri) : '',
  ]);
  const google = { n: name, ph, rev: pickReviews(p.reviews) };
  if (logo) google.logo = logo;
  return { status: 200, via, google, place: {
    name, address: p.formattedAddress || '', phone: p.nationalPhoneNumber || '', website: p.websiteUri || '', maps: p.googleMapsUri || '',
    rating: p.rating || 0, reviews: p.userRatingCount || 0, type: (p.primaryTypeDisplayName && p.primaryTypeDisplayName.text) || '' } };
}

export async function handleGoogleFind(request, env) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised(request, env)) return json({ error: 'Not allowed.' }, 401);
  if (!env.GOOGLE_PLACES_KEY) return json({ error: 'Google lookup is not switched on yet: the GOOGLE_PLACES_KEY secret is missing on the worker.', setup: true }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const r = await lookup(env, body || {});
  if (r.status !== 200) return json(r.setup ? { error: r.error, setup: true } : { error: r.error }, r.status);
  return r.place ? json({ ok: true, via: r.via, google: r.google, place: r.place }) : json({ ok: true, place: null });
}
