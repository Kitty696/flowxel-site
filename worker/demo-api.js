// Demo builds for n8n.
// POST /api/demo/build   (Authorization: Bearer <DEMO_BUILD_KEY, STUDIO_KEY or REP_KEY>)
//   body: { lead: { Business, Trade, Town, State (or county), Market? (AU, US or UK; worked out from state and phone if left out), Accreditations?, Phone, ABN?, 'ABN registered'?, 'Google rating'?, 'Google reviews'?, Licence?, Email? },
//   Called by n8n and by the Demo Studio page (flowxel.com/studio/), which sends the same key typed in by Evan.
//           google?: { n?, ph?, q?, rev?, tp?, logo? } }
//   Builds the 10-page demo from the trade masters, stores it in KV (DEMOS) and returns its link.
// GET /demo/<slug>/...    serves a stored demo. Demos that are static files in this repo are
//   served by Cloudflare before this code runs, so those always win.
import { build, slugify, TRADE_NAMES, knownTrade, generalLabel, GENERAL, marketOf } from './demo.js';
import { writeCopy } from './ai-copy.js';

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

// Full access: go live, details form links and customers' answers.
// n8n uses DEMO_BUILD_KEY; Demo Studio can use its own STUDIO_KEY so either can be changed alone.
const hasKey = (request, keys) => {
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  return keys.filter(Boolean).some((k) => sameKey(given, k));
};
export function authorised(request, env) {
  return hasKey(request, [env.DEMO_BUILD_KEY, env.STUDIO_KEY]);
}
// Building demos and the Google lookup. Sales reps use REP_KEY, which opens nothing else.
export function canBuildDemos(request, env) {
  return authorised(request, env) || hasKey(request, [env.REP_KEY]);
}

// GET /api/studio/access   what the key typed into Demo Studio may do, so the page hides Go live from reps.
export function studioAccess(request, env) {
  if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405);
  if (!canBuildDemos(request, env)) return json({ error: 'Not allowed.' }, 401);
  return json({ ok: true, golive: authorised(request, env) });
}

export async function handleDemoBuild(request, env) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (![env.DEMO_BUILD_KEY, env.STUDIO_KEY, env.REP_KEY].some(Boolean)) return json({ error: 'No build key is set on the worker (DEMO_BUILD_KEY, STUDIO_KEY or REP_KEY).' }, 503);
  if (!canBuildDemos(request, env)) return json({ error: 'Not allowed.' }, 401);
  if (!env.DEMOS) return json({ error: 'The DEMOS storage is not connected to the worker.' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const lead = readLead(body || {});
  const missing = ['Business', 'Town', 'Phone'].filter((k) => !lead[k]);
  if (missing.length) return json({ error: 'Missing: ' + missing.join(', ') }, 400);
  if (!lead.Trade) lead.Trade = 'Local business';
  const google = body.google && typeof body.google === 'object' ? body.google : {};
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
    ai_wording: !!ai.copy, ai_status: ai.why, photos: r.photos, reviews: r.reviews, logo: r.logo, stock_photos: r.stock, pages: Object.keys(r.pages).length,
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
