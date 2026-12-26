// Onboarding form: what a tradie fills in after paying, so Evan can put their site live without retyping.
// POST /api/onboard/link        (Bearer key)  body { slug } or { lead: { Business, Trade, Town, State, Phone } }
//                               -> { url: https://flowxel.com/start/<token> }. The same business always gets the same link.
// GET  /start/<token>           the form page (start/index.html), for the tradie. No sign-in: the token is the secret.
// GET  /api/onboard/<token>     what the form needs to show (business, trade, services) and whether it was sent.
// POST /api/onboard/<token>     the tradie's answers (logo and photos already shrunk in their browser).
// GET  /api/onboard             (Bearer key)  forms sent back, newest first, for Demo Studio.
// GET  /api/onboard/<token>/answers (Bearer key)  everything they sent, for the studio's Go live panel.
import { slugify, pack, resolveTrade, cleanName } from './demo.js';
import { isPhotoData } from './limits.js';

const HOOK = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-onboarded';
const KEEP = { expirationTtl: 60 * 60 * 24 * 365 };
const TOKEN = /^[A-Za-z0-9_-]{22}$/;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());
const newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

async function readJson(request, max) {
  const text = await request.text();
  if (text.length > max) throw Object.assign(new Error('Too big.'), { status: 413 });
  return JSON.parse(text || '{}');
}

export async function makeLink(request, env, authorised) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  let body;
  try { body = await readJson(request, 20000); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const lead = body.lead && typeof body.lead === 'object' ? body.lead : {};
  const s = (k) => String(lead[k] || '').trim().slice(0, 120);
  let info;
  if (s('Business')) {
    info = { slug: slugify(s('Business') + ' ' + s('Town')), business: cleanName(s('Business')), trade: resolveTrade(s('Trade')) || 'Handyman and maintenance',
      town: s('Town'), state: s('State'), phone: s('Phone'), licence: s('Licence') };
  } else {
    const slug = String(body.slug || '').trim().toLowerCase().replace(/^.*\/demo\//, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) return json({ error: 'Send the demo slug or the business details.' }, 400);
    const { metadata } = await env.DEMOS.getWithMetadata(`${slug}/`);
    if (!metadata) return json({ error: 'No demo with that name.' }, 404);
    info = { slug, business: metadata.name, trade: metadata.trade, town: '', state: '', phone: '', licence: '' };
  }
  let token = await env.DEMOS.get(`obslug:${info.slug}`);
  const old = token ? await env.DEMOS.get(`obreq:${token}`, 'json') : null;
  if (!old) token = newToken();
  // The newest details win, but a blank never wipes one given earlier.
  const merged = Object.assign({}, old || {});
  for (const [k, v] of Object.entries(info)) if (v || !merged[k]) merged[k] = v;
  merged.created = (old && old.created) || new Date().toISOString();
  await env.DEMOS.put(`obreq:${token}`, JSON.stringify(merged), KEEP);
  await env.DEMOS.put(`obslug:${info.slug}`, token, KEEP);
  const sent = await env.DEMOS.get(`obans:${token}`, 'json');
  return json({ ok: true, url: `https://flowxel.com/start/${token}`, token, business: merged.business, sent: sent ? sent.sent : undefined });
}

function publicInfo(req, sent) {
  const p = pack(req.trade);
  return { business: req.business, trade: req.trade, town: req.town, state: req.state, phone: req.phone, licence: req.licence,
    services: p.services.map((x) => x.name), sent: sent ? sent.sent : null };
}

export async function handleForm(request, env, ctx, token) {
  if (!TOKEN.test(token)) return json({ error: 'This link is not right. Check it, or ask Evan for a new one.' }, 404);
  const req = await env.DEMOS.get(`obreq:${token}`, 'json');
  if (!req) return json({ error: 'This link is not right. Check it, or ask Evan for a new one.' }, 404);
  if (request.method === 'GET') return json(publicInfo(req, await env.DEMOS.get(`obans:${token}`, 'json')));
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  let b;
  try { b = await readJson(request, 12 * 1024 * 1024); } catch (e) { return json({ error: e.status === 413 ? 'The photos are too big. Send fewer at once.' : 'Could not read the form.' }, e.status || 400); }
  const t = (k, n = 200) => String(b[k] == null ? '' : b[k]).trim().slice(0, n);
  const a = {
    business: t('business', 120) || req.business, phone: t('phone', 40), email: t('email', 120), quote_email: t('quote_email', 120),
    abn: t('abn', 20), licence: t('licence', 60), areas: t('areas', 500), domain: t('domain', 120), domain_help: !!b.domain_help,
    hours: t('hours', 200), extra_services: t('extra_services', 800), notes: t('notes', 1500),
    prices: (Array.isArray(b.prices) ? b.prices : []).slice(0, 12).map((x) => String(x || '').trim().slice(0, 40)),
    logo: IMG.test(String(b.logo || '')) && isPhotoData(b.logo) ? String(b.logo) : '',
    photos: (Array.isArray(b.photos) ? b.photos : []).filter((x) => IMG.test(String(x)) && isPhotoData(x)).slice(0, 8),
  };
  const missing = [];
  if (a.phone.replace(/\D/g, '').length < 8) missing.push('phone number');
  if (!isEmail(a.email)) missing.push('email address');
  if (a.quote_email && !isEmail(a.quote_email)) missing.push('a working email for quote requests');
  if (missing.length) return json({ error: 'Please check: ' + missing.join(', ') + '.' }, 400);
  a.sent = new Date().toISOString();
  a.slug = req.slug;
  await env.DEMOS.put(`obans:${token}`, JSON.stringify(a), { ...KEEP, metadata: { business: a.business, trade: req.trade, slug: req.slug, sent: a.sent, photos: a.photos.length, logo: !!a.logo } });
  const ping = fetch(env.ONBOARD_WEBHOOK || HOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ business: a.business, trade: req.trade, photos: a.photos.length, logo: !!a.logo, domain: a.domain, domain_help: a.domain_help }) })
    .then((r) => { if (!r.ok) console.log('[onboard] webhook ' + r.status); }).catch((e) => console.log('[onboard] webhook ' + e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(ping); else await ping;
  return json({ ok: true });
}

export async function listAnswers(request, env, authorised) {
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  const out = [];
  let cursor;
  do {
    const page = await env.DEMOS.list({ prefix: 'obans:', cursor });
    for (const k of page.keys) out.push(Object.assign({ token: k.name.slice(6) }, k.metadata || {}));
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && out.length < 500);
  out.sort((x, y) => String(y.sent || '').localeCompare(String(x.sent || '')));
  return json({ ok: true, forms: out.slice(0, 50) });
}

export async function getAnswers(request, env, authorised, token) {
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  if (!TOKEN.test(token)) return json({ error: 'Not found.' }, 404);
  const [req, a] = await Promise.all([env.DEMOS.get(`obreq:${token}`, 'json'), env.DEMOS.get(`obans:${token}`, 'json')]);
  if (!req || !a) return json({ error: 'Not sent yet.' }, 404);
  return json({ ok: true, request: req, answers: a });
}
