// Demo builds for n8n.
// POST /api/demo/build   (Authorization: Bearer <DEMO_BUILD_KEY or STUDIO_KEY>)
//   body: { lead: { Business, Trade, Website? (their current site: see "From their website" below), Town, State (or county), Market? (AU, US or UK; worked out from state and phone if left out), Accreditations?, Phone, ABN?, 'ABN registered'?, 'Google rating'?, 'Google reviews'?, Licence?, Email? },
//   Called by n8n and by the Demo Studio page (flowxel.com/studio/), which sends the same key typed in by Evan.
//           google?: { n?, ph?, q?, rev?, tp?, logo? } }
//   From a Google Maps link: send { maps: "<link>" } and nothing else. The listing is looked up, their website is read, and
//   the industry, services, suburbs, photos and colour are worked out (worker/infer.js). Anything put on the lead wins over
//   what was worked out. A page that has already done the lookup sends its answer as google and place, with infer: true.
//   The answer's `worked_out` says what was decided and why, and `warnings` what a person should know.
//   From their website: when the lead has a Website, it is read once (worker/site-read.js). A business that is not one of
//   our trades then gets its wording, services, type, photos, logo and main colour from it, and Business, Phone, Town
//   and Email are filled from it when the lead left them out. A trade keeps its trade pack and only takes the logo and
//   missing contact details. Send site: false to skip the read. The answer's `website` says what was used.
//   Not one of our trades: the answer's `industry` says which group it was sorted into (worker/industry.js) and the
//   business joins the list at GET /api/demo/other. Send 'Lead id' on the lead to carry the CRM's id onto that list.
//   Builds the 10-page demo from the trade masters, stores it in KV (DEMOS) and returns its link.
// GET /demo/<slug>/...    serves a stored demo. Demos that are static files in this repo are
//   served by Cloudflare before this code runs, so those always win.
import { build, slugify, TRADE_NAMES, knownTrade, resolveTrade, generalLabel, GENERAL, marketOf } from './demo.js';
import { writeCopy } from './ai-copy.js';
import { readSite, siteBrief } from './site-read.js';
import { sortIndustry, voiceFor, noteOther } from './industry.js';
import { lookup } from './google-api.js';
import { readBusiness, guess } from './infer.js';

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
    Website: pick('Website', 'website', 'Website URL', 'website_url', 'url', 'site', 'domain'),
    Accreditations: pick('Accreditations', 'accreditations', 'badges', 'memberships'),
    'Lead id': pick('Lead id', 'lead_id', 'leadId', 'crm_id', 'opportunityId'),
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
  let google = Object.assign({}, body.google && typeof body.google === 'object' ? body.google : {});
  let place = body.place && typeof body.place === 'object' ? body.place : null;
  const link = typeof body.maps === 'string' ? body.maps.trim() : '';
  const warnings = [];
  if (link && !place) {
    const hit = await lookup(env, { business: lead.Business, town: lead.Town, state: lead.State, market: lead.Market, maps: link });
    if (hit.status !== 200) return json(hit.data, hit.status);
    if (!hit.data.place) return json({ error: hit.data.closest ? `Google's search did not bring back the business that link points to. The closest were: ${hit.data.closest.join('; ')}. Type its name and town instead.` : 'Google has no business at that link. Type its name and town instead.', closest: hit.data.closest }, 404);
    google = Object.assign({}, hit.data.google, google); place = hit.data.place;
    if (hit.data.matched === 'name') warnings.push('Matched on the name only. Check it is the right business.');
  }
  if (place) {
    const s = (v) => String(v == null ? '' : v).trim().slice(0, 300);
    for (const [k, v] of [['Business', place.name], ['Phone', place.phone], ['Website', place.website], ['Google rating', place.rating || ''], ['Google reviews', place.reviews || '']]) if (!lead[k] && s(v)) lead[k] = s(v);
    if (!lead.Town && s(place.town)) { lead.Town = s(place.town); lead.State = lead.State || s(place.state); }
    if (!lead.Market && s(place.market)) lead.Market = s(place.market);
    if (place.status === 'CLOSED_PERMANENTLY') warnings.push('Google says this business has closed for good.');
    if (place.status === 'CLOSED_TEMPORARILY') warnings.push('Google says this business is closed for now.');
    if (place.country && !place.market) warnings.push('This business is not in Australia, the UK or the US, so check the phone link and the spelling.');
  }
  // Their current website, read once. What it gives is used below; a site that will not open never stops a build.
  const web = { read: lead.Website ? 'skipped' : 'not given' };
  let site = null;
  if (lead.Website && body.site !== false) {
    site = await readSite(lead.Website);
    web.read = site.ok ? 'ok' : site.why;
    if (!site.ok) site = null;
  }
  if (site) {
    web.url = site.url; web.filled = [];
    for (const [k, v] of [['Business', site.name], ['Phone', site.phone], ['Town', site.town], ['State', lead.Town ? '' : site.state], ['Email', site.email]]) {
      if (!lead[k] && v) { lead[k] = v; web.filled.push(k); }
    }
    if (!google.logo && site.logo) { google.logo = site.logo; web.logo = true; }
  }
  const need = (keys) => {
    const missing = keys.filter((k) => !lead[k]);
    return missing.length ? json({ error: 'Missing: ' + missing.join(', ') + (site ? '. Their website does not state ' + (missing.length > 1 ? 'these' : 'it') + ' where we can read it, so type ' + (missing.length > 1 ? 'them' : 'it') + ' in.' : ''), website: web, found: link ? { lead, google, place } : undefined, worked_out: worked, warnings: warnings.length ? warnings : undefined }, 400) : null;
  };
  // What kind of business is it, really? One read of everything public about it.
  const infer = body.ai !== false && body.infer !== false && (body.infer === true || !!link);
  const opts = {};
  let worked;
  if (infer) { const early = need(['Business', 'Phone']); if (early) return early; }   // ask before paying for the read
  if (infer) {
    const typed = lead.Trade;
    const reviews = Array.isArray(google.rev) ? google.rev : [];
    const { read, why, shown } = await readBusiness(env, { name: lead.Business, town: lead.Town, state: lead.State, market: marketOf(lead), place, reviews, site, photos: google.ph,
      fixed: typed && generalLabel(typed) !== GENERAL ? (knownTrade(typed) && body.general !== true ? resolveTrade(typed) : typed) : '' });
    const g = read ? null : guess(place, lead.Business);
    const trade = read ? read.trade : g.trade, type = read ? read.type : g.type;
    if (!typed) { lead.Trade = trade || type || ''; if (!trade && type) opts.general = true; }
    else if (body.general === true) opts.general = true;
    if (read) {
      if (!lead.Town && read.town) lead.Town = read.town;
      if (shown.length) google.ph = read.photos.concat(google.ph.filter((p) => !shown.includes(p)));
      if (read.services.length) { if (read.trade) opts.services = read.services; else if (!lead.Services && read.services.length > 1) lead.Services = read.services.map((s) => s.name).join(', '); }
      opts.areas = read.areas;
    }
    worked = { by: typed ? 'typed' : read ? 'ai' : 'google', status: why, trade: typed ? (opts.general ? '' : resolveTrade(typed) || '') : trade, type: typed && !trade ? typed : type, sure: typed ? 'high' : read ? read.sure : 'low', why: read ? read.why : g.why, other: read && !typed ? read.other : '',
      services: read ? read.services.map((s) => ({ name: s.name, proof: s.proof })) : [], also: read ? read.also : [], areas: read ? read.areas : [], customers: read ? read.customers : '', urgent: read ? read.urgent : false, known_for: read ? read.known_for : [],
      photos_left_out: read ? read.photos_left_out : 0, colour: read ? read.colour : '' };
  }
  const stop = need(site ? ['Business', 'Phone'] : ['Business', 'Town', 'Phone']);   // with a website, the town can still come from its wording below
  if (stop) return stop;
  // A business that isn't one of our trades gets its wording written for it (worker/ai-copy.js). Send ai: false to skip.
  let ai = { copy: null, why: 'trade' };
  const isTrade = (t) => !opts.general && knownTrade(t) && generalLabel(t) !== GENERAL;   // "Local business" is a pack too, but it is the general layout, not a trade
  if (!isTrade(lead.Trade)) {
    const typed = lead.Trade ? (opts.general ? lead.Trade : generalLabel(lead.Trade)) : '';
    const reviews = Array.isArray(google.rev) ? google.rev : [];
    if (body.ai === false) ai = { copy: null, why: 'skipped' };
    else if (!site && (!typed || typed === GENERAL) && !lead.Services && !reviews.length) ai = { copy: null, why: 'nothing to go on' };
    else ai = await writeCopy(env, { name: lead.Business, type: typed === GENERAL ? '' : typed, town: lead.Town, state: lead.State, market: marketOf(lead), offers: lead.Services,
      listing: typeof google.n === 'string' ? google.n : '', reviews, site: siteBrief(site), voice: typed && typed !== GENERAL ? voiceFor(typed) : '' });
    // No type was given: the website says what they are. If that turns out to be one of our trades, the trade pack is used.
    if ((!typed || typed === GENERAL) && ai.copy && ai.copy.type) { lead.Trade = ai.copy.type; web.type = ai.copy.type; }
    if (!lead.Trade) lead.Trade = GENERAL;
    if (!lead.Town && ai.copy && ai.copy.town) { lead.Town = ai.copy.town; web.filled.push('Town'); }
    if (isTrade(lead.Trade)) ai = { copy: null, why: 'trade' };
    else if (site) {
      // Their own photos after any Google ones, and their main colour for the buttons.
      const have = Array.isArray(google.ph) ? google.ph.slice() : [];
      const add = site.photos.filter((p) => !have.includes(p)).slice(0, Math.max(0, 8 - have.length));
      if (add.length) { google.ph = have.concat(add); web.photos = add.length; if (!have.length) opts.from = 'site'; }
      if (site.colour) { opts.accent = site.colour; web.colour = site.colour; }
    }
    if (opts.general || !isTrade(lead.Trade)) { if (!opts.accent && worked && worked.colour) opts.accent = worked.colour; }
  }
  const stop2 = need(['Town']);
  if (stop2) return stop2;
  opts.seed = await md5Seed(slugify(lead.Business + ' ' + lead.Town)); opts.ai = ai.copy;
  const r = build(lead, google, opts);
  const meta = demoMeta(r, new Date().toISOString());
  await Promise.all(Object.entries(r.pages).map(([path, html]) =>
    env.DEMOS.put(`${r.slug}/${path}`, html, { metadata: meta })));
  const url = `https://flowxel.com/demo/${r.slug}/`;
  // Not one of our trades: sort it into a group and add it to the list of other industries.
  let industry;
  if (r.trade === GENERAL) {
    const type = opts.general ? lead.Trade : generalLabel(lead.Trade) === GENERAL ? '' : generalLabel(lead.Trade);
    industry = await noteOther(env, { slug: r.slug, name: r.name, type, town: lead.Town, state: lead.State, market: r.market, website: site ? site.url : lead.Website, ai: !!ai.copy, lead_id: lead['Lead id'], copy: ai.copy, check: ai.check }) || sortIndustry(type);
    industry.type = type || 'Not given';
  }
  const isStatic = await env.ASSETS.fetch(new Request(url)).then((res) => res.ok).catch(() => false);
  return json({ ok: true, url, slug: r.slug, name: r.name, town: lead.Town || '', trade: r.trade, market: r.market, trade_known: r.trade !== GENERAL,
    ai_wording: !!ai.copy, ai_status: ai.why, wording_check: ai.check ? { found: ai.check.found, rewritten: ai.check.rewritten, left_out: ai.check.left_out.length } : undefined, industry, website: web, worked_out: worked, warnings: warnings.length ? warnings : undefined, photos: r.photos, reviews: r.reviews, logo: r.logo, stock_photos: r.stock, pages: Object.keys(r.pages).length,
    note: isStatic ? 'A hand-built demo already exists at this link, so that version is the one shown.' : undefined,
    trades: r.knownTrade && !worked ? undefined : TRADE_NAMES });
}

// Kept with every page of a demo. The services are there for its AI call link (worker/demo-call.js), so the call offers what the site does.
export function demoMeta(r, built) {
  const meta = { name: r.name, trade: r.trade, market: r.market, built, services: (r.services || []).map((s) => String(s).slice(0, 60)) };
  while (meta.services.length && new TextEncoder().encode(JSON.stringify(meta)).length > 1000) meta.services.pop();   // KV takes 1024 bytes
  return meta;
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
