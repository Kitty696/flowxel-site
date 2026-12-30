// Live client sites ("Go live" in Demo Studio).
// POST /api/site/live   (Authorization: Bearer <STUDIO_KEY or DEMO_BUILD_KEY>)
//   body: { lead: {...same as demo build}, google?: {...}, live: { email, domain?, logo?, photos?: [], prices?: [],
//           jobs?: [what photos[i] shows], team?, services?: [], areas?, hours?, insured?, since?, brands?, memberships?, reviews? } }  (see details.js)
//   logo and photos are https URLs or data: URLs (the studio shrinks uploads before sending).
//   Builds the site without any preview wording, with a working quote form, a privacy page and
//   (with a domain) canonical links, sitemap.xml and robots.txt. Stored in KV (DEMOS) under "live:".
// GET  /site/<slug>/...           serves a live site on flowxel.com (also how to check it before the domain works).
// Any other host that was registered with a domain serves that site at its root.
// POST /api/site-lead             the live sites' quote form. Kept in KV; n8n is pinged and emails the tradie.
import { build, slugify } from './demo.js';
import { addChat } from './site-chat.js';
import { allow } from './domain-access.js';
import { cleanDetails, MAX_PHOTOS } from './details.js';
import { addCounting, countQuote } from './site-numbers.js';
export { handleNumbers, handleSiteCopy } from './site-numbers.js';

const LEAD_WEBHOOK = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-site-lead';
const OUR_HOSTS = /(^|\.)flowxel\.com$|\.workers\.dev$|^localhost$|^127\.0\.0\.1$/;

// Quote form limits, so nobody can flood a client's inbox. Both are brakes, not exact meters.
const LEADS_PER_VISITOR = 5;    // from one connection, in 10 minutes
const LEADS_PER_SITE = 30;      // for one site, in an hour
const MAX_LEAD_BYTES = 20000;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});

export function cleanDomain(d) {
  d = String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) ? d : '';
}
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());

async function saveImage(env, slug, name, src) {
  if (typeof src !== 'string' || !src) return '';
  if (/^https:\/\//.test(src)) return src;
  const m = src.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return '';
  const bin = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0));
  if (bin.length > 4 * 1024 * 1024) return '';
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[m[1]];
  const file = `${name}.${ext}`;
  await env.DEMOS.put(`liveimg:${slug}/${file}`, bin, { metadata: { type: m[1] } });
  return `/site/${slug}/img/${file}`;
}

export async function handleGoLive(request, env, authorised) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const lead = body.lead || {};
  const live = body.live || {};
  const missing = ['Business', 'Town', 'Phone'].filter((k) => !String(lead[k] || '').trim());
  if (!isEmail(live.email)) missing.push('email for quote requests');
  if (missing.length) return json({ error: 'Missing: ' + missing.join(', ') }, 400);
  if (!lead.Trade) lead.Trade = 'Local business';
  const domain = live.domain ? cleanDomain(live.domain) : '';
  if (live.domain && !domain) return json({ error: 'That domain doesn\'t look right. Type it like smithplumbing.com.au' }, 400);
  const slug = slugify(lead.Business + ' ' + lead.Town);
  const ver = Date.now().toString(36);   // new file names each time, so browsers never show an old photo
  const logo = await saveImage(env, slug, 'logo-' + ver, live.logo);
  const details = cleanDetails(live), photos = [], jobs = [];
  for (const [i, p] of (Array.isArray(live.photos) ? live.photos.slice(0, MAX_PHOTOS) : []).entries()) {
    const u = await saveImage(env, slug, `p${i + 1}-${ver}`, p);
    if (u) { photos.push(u); if (details.jobs[i]) jobs.push(Object.assign({ img: u }, details.jobs[i])); }   // the words stay with their own photo
  }
  const team = await saveImage(env, slug, 'team-' + ver, live.team);
  const prices = Array.isArray(live.prices) ? live.prices.map((p) => String(p || '').slice(0, 40)) : [];
  const r = build(lead, body.google || {}, { live: Object.assign(details, { domain, logo, photos, prices, jobs, team }) });
  const old = await env.DEMOS.get(`livecfg:${slug}`, 'json');
  await Promise.all(Object.entries(r.pages).map(([path, html]) => env.DEMOS.put(`live:${slug}/${path}`, html)));
  const cfg = { slug, name: r.name, trade: r.trade, email: String(live.email).trim(), phone: String(lead.Phone).trim(),
    domain, built: new Date().toISOString(), pages: Object.keys(r.pages), chat: (old && old.chat) || undefined, visits: (old && old.visits) || undefined };
  await env.DEMOS.put(`livecfg:${slug}`, JSON.stringify(cfg));
  if (old && old.domain && old.domain !== domain) { await env.DEMOS.delete(`host:${old.domain}`); await env.DEMOS.delete(`host:www.${old.domain}`); }
  if (domain) { await env.DEMOS.put(`host:${domain}`, slug); await env.DEMOS.put(`host:www.${domain}`, slug); }
  return json({ ok: true, slug, name: r.name, trade: r.trade, url: `https://flowxel.com/site/${slug}/`,
    domain: domain || undefined, live_url: domain ? `https://${domain}/` : undefined,
    photos: photos.length, jobs: jobs.filter((j) => j.what).length, logo: !!logo, pages: Object.keys(r.pages).filter((k) => k === '' || k.endsWith('/')).length });
}

function typeOf(path) {
  if (path.endsWith('.xml')) return 'application/xml; charset=utf-8';
  if (path.endsWith('.txt')) return 'text/plain; charset=utf-8';
  return 'text/html; charset=utf-8';
}

// Serve one live site. prefix is "/site/<slug>/" on flowxel.com, "/" on the client's own domain.
async function serveSite(request, env, slug, rest, prefix) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  if (rest.startsWith('img/')) {
    const { value, metadata } = await env.DEMOS.getWithMetadata(`liveimg:${slug}/${rest.slice(4)}`, 'arrayBuffer');
    if (!value) return null;
    return new Response(request.method === 'HEAD' ? null : value, { headers: { 'Content-Type': (metadata && metadata.type) || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  }
  rest = rest.replace(/index\.html$/, '');
  if (rest && !rest.endsWith('/') && !/\.(xml|txt)$/.test(rest)) {
    const hit = await env.DEMOS.get(`live:${slug}/${rest}/`);
    return hit == null ? null : Response.redirect(new URL(prefix + rest + '/', request.url).toString(), 301);
  }
  let body = await env.DEMOS.get(`live:${slug}/${rest}`);
  if (body == null) return null;
  if (prefix === '/') body = body.split(`/site/${slug}/`).join('/');   // links and photos at the domain's root
  const headers = { 'Content-Type': typeOf(rest), 'Cache-Control': 'public, max-age=300' };
  if (prefix !== '/' || !/\.(xml|txt)$/.test(rest)) {
    const cfg = await env.DEMOS.get(`livecfg:${slug}`, 'json').catch(() => null);
    body = addCounting(addChat(body, cfg, prefix, rest), cfg, prefix, rest);
    if (prefix !== '/' && cfg && cfg.domain) headers['X-Robots-Tag'] = 'noindex';   // the domain is the copy Google should list
  }
  return new Response(request.method === 'HEAD' ? null : body, { headers });
}

export async function serveLivePath(request, env, pathname) {
  const m = pathname.match(/^\/site\/([a-z0-9-]+)(\/.*)?$/);
  if (!m || !env.DEMOS) return null;
  if (!m[2]) return Response.redirect(new URL(`/site/${m[1]}/`, request.url).toString(), 301);
  return serveSite(request, env, m[1], m[2].slice(1), `/site/${m[1]}/`);
}

// For a request to a client's own domain: the site, or null when the host is ours or unknown.
export async function serveCustomHost(request, env, url) {
  const host = url.hostname.toLowerCase();
  if (OUR_HOSTS.test(host) || !env.DEMOS) return null;
  const slug = await env.DEMOS.get(`host:${host}`);
  if (!slug) return null;
  if (url.protocol === 'http:') { url.protocol = 'https:'; return Response.redirect(url.toString(), 301); }
  const res = await serveSite(request, env, slug, url.pathname.slice(1), '/');
  if (res) return res;
  const home = await serveSite(new Request(new URL('/', url)), env, slug, '', '/');
  return new Response(home ? await home.text() : 'Not found', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// Quote requests from live sites. The form reads the answer: if it wasn't taken, the visitor is asked to ring instead.
// The lead is kept in KV under a random id. n8n is only told the id, then fetches the lead (and the
// tradie's email) back from GET /api/site-lead/<id>, once. So the n8n webhook can't be used to send
// email anywhere else, even if someone finds its address.
export async function handleSiteLead(request, env, ctx) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (Number(request.headers.get('Content-Length')) > MAX_LEAD_BYTES) return json({ error: 'That is too long to send.' }, 413);
  let f;
  try { f = await request.formData(); } catch (e) { return json({ error: 'Send the form.' }, 400); }
  const v = (k, n = 500) => String(f.get(k) || '').trim().slice(0, n);
  if (v('website')) return json({ ok: true });   // filled by bots only
  const slug = v('site', 120);
  const cfg = env.DEMOS && /^[a-z0-9-]+$/.test(slug) ? await env.DEMOS.get(`livecfg:${slug}`, 'json') : null;
  if (!cfg) return json({ error: 'Unknown site.' }, 404);
  const lead = { job: v('j', 120), when: v('u', 60), suburb: v('s', 80), details: v('d', 1500), name: v('n', 80), phone: v('p', 40), page: v('page', 300) };
  if (!lead.name || lead.phone.replace(/\D/g, '').length < 8) return json({ error: 'Name and phone needed.' }, 400);
  if (await tooManyLeads(request, env, cfg.slug)) {
    console.log('[site-lead] limit reached for ' + cfg.slug);
    return json({ error: 'Too many requests. Please ring instead.' }, 429);
  }
  await saveLead(env, ctx, cfg, lead);
  return json({ ok: true });
}

// Checked after the form itself, so a typo never counts. If the counting fails, the request goes through.
async function tooManyLeads(request, env, slug) {
  const visitor = { cache: typeof caches !== 'undefined' && caches.default ? caches.default : null, now: () => Date.now(),
    origin: new URL(request.url).origin, ip: request.headers.get('CF-Connecting-IP') || '' };
  if (!(await allow(visitor, 'lead', LEADS_PER_VISITOR))) return true;
  const key = `leadcount:${slug}:${Math.floor(Date.now() / 3600000)}`;
  try {
    const n = Number(await env.DEMOS.get(key)) || 0;
    if (n >= LEADS_PER_SITE) return true;
    await env.DEMOS.put(key, String(n + 1), { expirationTtl: 7200 });
  } catch (e) { console.log('[site-lead] count ' + e); }
  return false;
}

// Also used by the website chatbot (site-chat.js).
export async function saveLead(env, ctx, cfg, answers) {
  const lead = Object.assign({ site: cfg.slug, business: cfg.name, to_email: cfg.email, to_phone: cfg.phone, domain: cfg.domain || '' }, answers, { at: new Date().toISOString() });
  const id = crypto.randomUUID();
  await env.DEMOS.put(`lead:${id}`, JSON.stringify(lead), { expirationTtl: 60 * 60 * 24 * 365 });
  await countQuote(env, cfg.slug);
  const send = fetch(env.LEAD_WEBHOOK || LEAD_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, site: cfg.slug }) })
    .then((r) => { if (!r.ok) console.log('[site-lead] webhook ' + r.status); }).catch((e) => console.log('[site-lead] webhook ' + e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(send); else await send;
}

// n8n picks up a lead to email it. Each lead can be picked up once.
export async function fetchSiteLead(request, env, id) {
  if (request.method !== 'GET' || !/^[0-9a-f-]{36}$/.test(id) || !env.DEMOS) return json({ error: 'Not found.' }, 404);
  const lead = await env.DEMOS.get(`lead:${id}`, 'json');
  if (!lead) return json({ error: 'Not found.' }, 404);
  if (lead.picked) return json({ error: 'Already sent.' }, 410);
  lead.picked = new Date().toISOString();
  await env.DEMOS.put(`lead:${id}`, JSON.stringify(lead), { expirationTtl: 60 * 60 * 24 * 365 });
  return json(lead);
}
