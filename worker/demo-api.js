// Demo builds for n8n.
// POST /api/demo/build   (Authorization: Bearer <DEMO_BUILD_KEY or STUDIO_KEY>)
//   body: { lead: { Business, Trade, Town, State (or county), Market? (AU, US or UK; worked out from state and phone if left out), Accreditations?, Phone, ABN?, 'ABN registered'?, 'Google rating'?, 'Google reviews'?, Licence?, Email? },
//   Called by n8n and by the Demo Studio page (flowxel.com/studio/), which sends the same key typed in by Evan.
//           google?: { n?, ph?, q?, rev?, tp?, logo? } }
//   When `google` is left out or empty the business is looked up on Google here (worker/google-api.js), so a lead
//   sent with only its name still gets its own photos, reviews and logo. Send lookup: false to skip. A Google Maps
//   link on the lead ('Google Maps', maps, google_maps, maps_link) decides the match when it can be read.
//   Builds the 10-page demo from the trade masters, stores it in KV (DEMOS) and returns its link.
// GET /demo/<slug>/...    serves a stored demo. Demos that are static files in this repo are
//   served by Cloudflare before this code runs, so those always win.
import { build, slugify, TRADE_NAMES, knownTrade, generalLabel, GENERAL, marketOf } from './demo.js';
import { writeCopy } from './ai-copy.js';
import { lookup, sameBusiness } from './google-api.js';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});

async function md5Seed(s) {
  try {
    const d = await crypto.subtle.digest('MD5', new TextEncoder().encode(s));
    const hex = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return Number(BigInt('0x' + hex) % 3n);
  } catch (e) { return undefined; }
}

function sameKey(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

// Accept the lead's fields under the sheet's names or simple lowercase ones.
function readLead(body) {
  const src = Object.assign({}, body.lead || body);
  const pick = (...ks) => { for (const k of ks) if (src[k] != null && String(src[k]).trim() !== '') return String(src[k]).trim(); return ''; };
  return {
    Business: pick('Business', 'business', 'business_name', 'name'),
    Trade: pick('Trade', 'trade', 'category'),
    Services: pick('Services', 'services'),   // "Coffee, Breakfast, Catering": only used on the general layout (a business that isn't a trade)
    Town: pick('Town', 'town', 'suburb', 'city'),
    State: pick('State', 'state', 'County', 'county', 'region'),
    Market: pick('Market', 'market', 'Country', 'country'),
    Phone: pick('Phone', 'phone', 'mobile', 'phone_number'),
    ABN: pick('ABN', 'abn'),
    'ABN registered': pick('ABN registered', 'abn_registered'),
    'Google rating': pick('Google rating', 'google_rating', 'rating'),
    'Google reviews': pick('Google reviews', 'google_reviews', 'review_count', 'reviews'),
    Licence: pick('Licence', 'licence', 'license', 'licence_number'),
    Email: pick('Email', 'email', 'email_address'),
    Accreditations: pick('Accreditations', 'accreditations', 'badges', 'memberships'),
  };
}

// n8n uses DEMO_BUILD_KEY; Demo Studio can use its own STUDIO_KEY so either can be changed alone.
export function authorised(request, env) {
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  return [env.DEMO_BUILD_KEY, env.STUDIO_KEY].filter(Boolean).some((k) => sameKey(given, k));
}

export async function handleDemoBuild(request, env) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (![env.DEMO_BUILD_KEY, env.STUDIO_KEY].some(Boolean)) return json({ error: 'No build key is set on the worker (DEMO_BUILD_KEY or STUDIO_KEY).' }, 503);
  if (!authorised(request, env)) return json({ error: 'Not allowed.' }, 401);
  if (!env.DEMOS) return json({ error: 'The DEMOS storage is not connected to the worker.' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const lead = readLead(body || {});
  const missing = ['Business', 'Town', 'Phone'].filter((k) => !lead[k]);
  if (missing.length) return json({ error: 'Missing: ' + missing.join(', ') }, 400);
  if (!lead.Trade) lead.Trade = 'Local business';
  let google = body.google && typeof body.google === 'object' ? body.google : {};
  // No Google data came with the lead: look the business up here. Found by name, it is only used when the name matches.
  let looked = 'sent';
  const has = (k) => Array.isArray(google[k]) && google[k].length > 0;
  if (!has('ph') && !has('rev') && !has('q') && !google.logo) {
    looked = body.lookup === false ? 'skipped' : !env.GOOGLE_PLACES_KEY ? 'no key' : '';
    if (!looked) {
      const src = Object.assign({}, body.lead || body);
      const maps = ['Google Maps', 'Google maps', 'google_maps', 'maps_link', 'maps', 'Maps'].map((k) => src[k]).find((v) => typeof v === 'string' && /^https:\/\//.test(v.trim())) || '';
      const f = await lookup(env, { business: lead.Business, town: lead.Town, state: lead.State, market: marketOf(lead), maps }).catch(() => ({ status: 500 }));
      if (f.status !== 200) looked = 'failed';
      else if (!f.place) looked = 'not on Google';
      else if (f.via !== 'link' && !sameBusiness(lead.Business, f.place.name)) looked = 'no clear match';
      else {
        looked = 'found';
        google = Object.assign({}, google, f.google);
        // a logo that will not load is dropped, so the demo falls back to the trade emblem and the name
        if (google.logo && !(await fetch(google.logo, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; site-preview)', Accept: 'image/*' }, signal: AbortSignal.timeout(4000) })
          .then((x) => { const ok = x.ok && /^image\//i.test(x.headers.get('Content-Type') || ''); if (x.body) x.body.cancel(); return ok; }).catch(() => false))) delete google.logo;
        if (!lead['Google rating'] && f.place.rating) lead['Google rating'] = String(f.place.rating);
        if (!lead['Google reviews'] && f.place.reviews) lead['Google reviews'] = String(f.place.reviews);
      }
    }
  }
  // A business that isn't one of our trades gets its wording written for it (worker/ai-copy.js). Send ai: false to skip.
  let ai = { copy: null, why: 'trade' };
  if (!knownTrade(lead.Trade) && body.ai !== false) {
    const type = generalLabel(lead.Trade);
    const reviews = Array.isArray(google.rev) ? google.rev : [];
    ai = type === GENERAL && !lead.Services && !reviews.length ? { copy: null, why: 'nothing to go on' }
      : await writeCopy(env, { name: lead.Business, type, town: lead.Town, state: lead.State, market: marketOf(lead), offers: lead.Services, listing: typeof google.n === 'string' ? google.n : '', reviews });
  }
  const r = build(lead, google, { seed: await md5Seed(slugify(lead.Business + ' ' + lead.Town)), ai: ai.copy });
  const meta = { name: r.name, trade: r.trade, built: new Date().toISOString() };
  await Promise.all(Object.entries(r.pages).map(([path, html]) =>
    env.DEMOS.put(`${r.slug}/${path}`, html, { metadata: meta })));
  const url = `https://flowxel.com/demo/${r.slug}/`;
  const isStatic = await env.ASSETS.fetch(new Request(url)).then((res) => res.ok).catch(() => false);
  return json({ ok: true, url, slug: r.slug, name: r.name, trade: r.trade, market: r.market, trade_known: r.knownTrade,
    google_lookup: looked, ai_wording: !!ai.copy, ai_status: ai.why, photos: r.photos, reviews: r.reviews, logo: r.logo, stock_photos: r.stock, pages: Object.keys(r.pages).length,
    note: isStatic ? 'A hand-built demo already exists at this link, so that version is the one shown.' : undefined,
    trades: r.knownTrade ? undefined : TRADE_NAMES });
}

export async function serveDemo(request, env, pathname) {
  if (!env.DEMOS || request.method !== 'GET' && request.method !== 'HEAD') return null;
  const m = pathname.match(/^\/demo\/([a-z0-9-]+)\/(.*)$/) || pathname.match(/^\/demo\/([a-z0-9-]+)$/);
  if (!m) return null;
  let rest = m[2] == null ? null : m[2].replace(/index\.html$/, '');
  if (rest == null || (rest && !rest.endsWith('/'))) {
    const to = `/demo/${m[1]}/${rest ? rest + '/' : ''}`;
    const hit = await env.DEMOS.get(`${m[1]}/${rest ? rest + '/' : ''}`);
    return hit == null ? null : Response.redirect(new URL(to, request.url).toString(), 301);
  }
  const html = await env.DEMOS.get(`${m[1]}/${rest}`);
  if (html == null) return null;
  return new Response(request.method === 'HEAD' ? null : html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}
