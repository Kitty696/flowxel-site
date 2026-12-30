// Onboarding form: what a tradie fills in after paying, so Evan can put their site live without retyping.
// POST /api/onboard/link        (Bearer key)  body { slug } or { lead: { Business, Trade, Town, State, Phone } }
//                               -> { url: https://flowxel.com/start/<token> }. The same business always gets the same link.
// GET  /start/<token>           the form page (start/index.html), for the tradie. No sign-in: the token is the secret.
// GET  /api/onboard/<token>     what the form needs to show (business, trade, services) and whether it was sent.
// POST /api/onboard/<token>     the tradie's answers (logo and photos already shrunk in their browser).
// GET  /api/onboard             (Bearer key)  forms sent back, newest first, for Demo Studio.
// GET  /api/onboard/<token>/answers (Bearer key)  everything they sent, plus a kick-off brief to copy and a list of what is still missing.
import { slugify, pack, resolveTrade, cleanName, marketOf } from './demo.js';
import { MAX_PHOTOS, cleanJobs, cleanReviews, serviceNames } from './details.js';

const HOOK = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-onboarded';
const KEEP = { expirationTtl: 60 * 60 * 24 * 365 };
const TOKEN = /^[A-Za-z0-9_-]{22}$/;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());
const newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

// Choices on the form, and how the brief words them.
const LISTING = { manage: 'Has one and can get into it', locked: "Has one but can't get into it", none: "Doesn't have one", unsure: 'Not sure' };
const YESNO = { yes: 'Yes', no: 'No' };
const LOGO_FILE = { yes: 'Yes, ask them to email it', no: 'No', unsure: 'Not sure' };
const BRAND_ON = ['Van or ute', 'Shirts', 'Business cards', 'Signs', 'Invoices'];
// What they tick on the form. Keep these the same as start/index.html, because the brief quotes them as the customer's written yes.
export const GOOGLE_OK = "Flowxel can be a manager of my Google listing and connect my website to Google Search Console. I stay the owner and can remove Flowxel at any time. Google doesn't charge for this, I pay Flowxel for its work, and nobody has promised me a position on Google.";
export const PHOTOS_OK = 'These photos are mine to use, and Flowxel can put them on my website, Google listing and printed cards.';
export const REVIEWS_OK = 'These are real reviews from my customers, word for word, and Flowxel can show them on my website.';
const pick = (map, v) => (Object.hasOwn(map, String(v)) ? String(v) : '');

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
  try { b = await readJson(request, 16 * 1024 * 1024); } catch (e) { return json({ error: e.status === 413 ? 'The photos are too big. Send fewer at once.' : 'Could not read the form.' }, e.status || 400); }
  const t = (k, n = 200) => String(b[k] == null ? '' : b[k]).trim().slice(0, n);
  const a = {
    business: t('business', 120) || req.business, phone: t('phone', 40), email: t('email', 120), quote_email: t('quote_email', 120),
    abn: t('abn', 20), licence: t('licence', 60), areas: t('areas', 500), domain: t('domain', 120), domain_help: !!b.domain_help,
    hours: t('hours', 200), extra_services: t('extra_services', 800), notes: t('notes', 1350),
    name: t('name', 80), base: t('base', 160), visits: pick(YESNO, b.visits), started: t('started', 20), insured: pick(YESNO, b.insured),
    want: t('want', 300), gbp: pick(LISTING, b.gbp), gbp_link: t('gbp_link', 300), google_email: t('google_email', 120),
    google_ok: b.google_ok === true, photos_ok: b.photos_ok === true, colours: t('colours', 200), slogan: t('slogan', 160),
    brand_on: BRAND_ON.filter((x) => Array.isArray(b.brand_on) && b.brand_on.includes(x)), logo_file: pick(LOGO_FILE, b.logo_file),
    links: t('links', 500), registrar: t('registrar', 80), enquiries: t('enquiries', 60),
    prices: (Array.isArray(b.prices) ? b.prices : []).slice(0, 12).map((x) => String(x || '').trim().slice(0, 40)),
    logo: IMG.test(String(b.logo || '')) ? String(b.logo) : '',
    photos: (Array.isArray(b.photos) ? b.photos : []).filter((x) => IMG.test(String(x))).slice(0, MAX_PHOTOS),
    jobs: cleanJobs(b.jobs), team: IMG.test(String(b.team || '')) ? String(b.team) : '',   // jobs[i] says what photos[i] shows
    brands: t('brands', 300), memberships: t('memberships', 300), reviews: cleanReviews(b.reviews), reviews_ok: b.reviews_ok === true,
  };
  // The newer form sends the standard services they ticked. The ones they typed go after those. An older open form sends neither.
  const std = pack(req.trade).services.map((x) => x.name), ticked = Array.isArray(b.services) ? std.filter((x) => b.services.includes(x)) : null;
  a.services = ticked ? serviceNames([...ticked, ...a.extra_services.split('\n')]) : [];
  a.not_offered = ticked ? std.filter((x) => !ticked.includes(x)) : [];
  const missing = [];
  if (a.phone.replace(/\D/g, '').length < 8) missing.push('phone number');
  if (!isEmail(a.email)) missing.push('email address');
  if (a.quote_email && !isEmail(a.quote_email)) missing.push('a working email for quote requests');
  if (a.google_email && !isEmail(a.google_email)) missing.push('your Google account email');
  if (missing.length) return json({ error: 'Please check: ' + missing.join(', ') + '.' }, 400);
  // Sent again without pictures: the earlier ones stay, with the yes that came with them. The CRM does the same.
  const was = await env.DEMOS.get(`obans:${token}`, 'json');
  if (was && !a.logo) a.logo = was.logo || '';
  if (was && !a.team) a.team = was.team || '';
  if (was && !a.photos.length && (was.photos || []).length) { a.photos = was.photos; a.jobs = was.jobs || []; a.photos_ok = a.photos_ok || !!was.photos_ok; }
  a.sent = new Date().toISOString();
  a.slug = req.slug;
  await env.DEMOS.put(`obans:${token}`, JSON.stringify(a), { ...KEEP, metadata: { business: a.business, trade: req.trade, slug: req.slug, sent: a.sent, photos: a.photos.length, logo: !!a.logo } });
  const ping = fetch(env.ONBOARD_WEBHOOK || HOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ business: a.business, trade: req.trade, photos: a.photos.length, logo: !!a.logo, domain: a.domain, domain_help: a.domain_help }) })
    .then((r) => { if (!r.ok) console.log('[onboard] webhook ' + r.status); }).catch((e) => console.log('[onboard] webhook ' + e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(ping); else await ping;
  return json({ ok: true });
}

// Everything they told us as plain text, to paste into a prompt or a customer record.
export function brief(req, a) {
  const prices = pack(req.trade).services.map((x, i) => [x.name, (a.prices || [])[i]]).filter(([, v]) => v).map(([n, v]) => `${n}: ${v}`).join('; ');
  const day = new Date(a.sent).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' });
  const jobs = a.jobs || [], reviews = a.reviews || [];
  const parts = [
    ['Business', [['Name', a.business], ['Contact', a.name], ['Trade', req.trade], ['Phone', a.phone], ['Email', a.email], ['Quote requests go to', a.quote_email || a.email],
      ['ABN', a.abn], ['Licence', a.licence], ['Public liability insurance', YESNO[a.insured]], ['Year started', a.started],
      ['Based at', a.base], ['Customers visit that address', YESNO[a.visits]]]],
    ['Work', [['Jobs they want more of', a.want], ['Starting prices', prices], ['Service changes', a.extra_services], ['All services', (a.services || []).join(', ')], ['Not offered', (a.not_offered || []).join(', ')],
      ['Brands they use', a.brands], ['Memberships', a.memberships], ['Areas', a.areas], ['Hours', a.hours], ['Enquiries a week now', a.enquiries]]],
    ['Google', [['Listing', LISTING[a.gbp]], ['Listing or review link', a.gbp_link], ['Google account email', a.google_email],
      ['Permission', a.google_ok ? `Ticked on ${day}: "${GOOGLE_OK}"` : 'NOT GIVEN. Get a written yes before touching their Google accounts.']]],
    ['Brand', [['Logo sent', a.logo ? 'Yes' : 'No'], ['Has the original logo file', LOGO_FILE[a.logo_file]], ['Colours', a.colours], ['Slogan', a.slogan], ['Brand appears on', (a.brand_on || []).join(', ')],
      ['Website and social pages', a.links], ['Photos sent', String((a.photos || []).length)],
      ['Photo permission', !(a.photos || []).length && !a.team ? '' : a.photos_ok ? `Ticked on ${day}: "${PHOTOS_OK}"` : 'NOT GIVEN. Ask before using them.']]],
    ['Jobs', [...jobs.map((j, i) => [`Photo ${i + 1}`, j.what && [j.what, j.suburb, j.product && 'used ' + j.product, j.service].filter(Boolean).join(', ')]), ['Photo of them or their team', a.team ? 'Yes' : '']]],
    ['Reviews', [...reviews.map((v) => [v.name || 'No name given', `"${v.text}"`]),
      ['Review permission', !reviews.length ? '' : a.reviews_ok ? `Ticked on ${day}: "${REVIEWS_OK}"` : 'NOT GIVEN. Ask before using them.']]],
    ['Web address', [['Domain', a.domain], ['Bought from', a.registrar], ['Needs help registering one', a.domain_help ? 'Yes' : '']]],
    ['Notes', [['They also said', a.notes]]],
  ];
  return `KICK-OFF BRIEF: ${a.business}\nForm sent ${day}. These are the customer's own answers. Don't add facts that aren't here.\n` +
    parts.map(([h, rows]) => [h, rows.filter(([, v]) => v)]).filter(([, rows]) => rows.length)
      .map(([h, rows]) => `\n${h.toUpperCase()}\n` + rows.map(([k, v]) => `- ${k}: ${v}`).join('\n') + '\n').join('');
}

// What to ask for before the work can start.
export function gaps(a) {
  const n = (a.photos || []).length, told = (a.jobs || []).filter((j) => j.what).length;
  return [
    [!a.logo, 'Logo, or a yes to using their name in plain lettering'],
    [n < 10, `More photos of their own work: ${n} sent. The website needs 6 and the Google listing needs 10`],
    [n > 0 && told < Math.min(n, 6), `What the jobs in their photos were: ${told} of ${n} described. The Our work page needs at least 3, and 6 or more is best`],
    [(n > 0 || !!a.team) && !a.photos_ok, 'Permission to use their photos'],
    [(a.reviews || []).length > 0 && !a.reviews_ok, 'A yes to showing the reviews they sent'],
    [!a.licence, 'Licence number, or a yes that their trade doesn\'t need one'],
    [!a.areas, 'Suburbs or towns they cover'],
    [!a.hours, 'Opening hours'],
    [!a.want, 'The jobs they want more of'],
    [!a.domain, a.domain_help ? 'A web address: they want help registering one' : 'Their web address'],
    [a.domain && !a.registrar, 'Where they bought their web address, and whether they can log in there'],
    [!a.gbp || a.gbp === 'unsure', 'Whether they have a Google listing: search their name and suburb in Google Maps'],
    [a.gbp === 'locked', "Access to their Google listing: they can't get into it"],
    [!a.google_ok, 'Written yes for Flowxel to manage their Google listing and connect Search Console'],
    [!a.google_email, 'The Google account email they want to use'],
    [!a.base || !a.visits, 'Where they are based, and whether customers visit'],
    [!a.colours, 'Brand colours, or a yes to taking them from the logo'],
  ].filter(([m]) => m).map(([, x]) => x);
}

// The same answers under the names the review and brand kit reads. Only a real review link goes in, because it becomes a QR code.
export function kit(req, a) {
  const hex = String(a.colours || '').match(/#[0-9a-f]{6}\b/gi) || [];
  return { businessName: a.business, trade: req.trade, phone: a.phone, website: a.domain || '', licence: a.licence || '',
    reviewLink: /^https:\/\/(g\.page\/r\/[\w-]+|search\.google\.com\/local\/writereview\?)/.test(a.gbp_link || '') ? a.gbp_link : '',
    country: marketOf({ State: req.state, Phone: a.phone }), colourMain: hex[0] || '', colourAccent: hex[1] || '' };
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
  // The CRM keeps the website details and the notes only, so the notes say where the rest is.
  const more = 'Google and branding answers: open Demo Studio, Go live, then Load.';
  const off = (a.not_offered || []).length ? 'Not offered: ' + a.not_offered.join(', ') : '';   // the CRM shows this box to Evan as service changes
  const answers = { ...a, extra_services: [a.extra_services, off].filter(Boolean).join('\n'), notes: [String(a.notes || '').slice(0, 1350), more].filter(Boolean).join('\n\n') };
  return json({ ok: true, request: req, answers, brief: brief(req, a), gaps: gaps(a), kit: kit(req, a) });
}
