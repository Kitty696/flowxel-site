// "Hear your AI receptionist": a link for one business. They open it, type their own number, tick the box, and the
// AI receptionist demo rings them once, playing the receptionist for their trade.
// POST /api/demo-call/link            (Bearer key)  body { slug }  -> { url: https://flowxel.com/hear/<token>/ }. Australian demos only.
//                                     The same business keeps the same link. It works for 30 days after it was last made.
// GET  /hear/<token>/                 the page (hear/index.html). No sign-in: the token is the secret.
// GET  /api/demo-call/<token>         what the page shows: business, trade and a few of their services.
// POST /api/demo-call/<token>         { name, phone, agree } asks for one call now, and answers with what happened.
// GET  /api/demo-call/request/<id>    n8n collects a request here, once. The webhook is only ever told the id, so knowing
//                                     its address is not enough to make it ring anyone.
// n8n ("Flowxel Phone - Demo call from a link") has the last word: calls a day, hours, the do-not-ring list and the call itself.
import { pack, resolveTrade, GENERAL } from './demo.js';
import { allow } from './domain-access.js';

const HOOK = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-demo-call';
const DAY = 86400;
const LINK_DAYS = 30;
const PER_VISITOR = 5;           // tries from one connection in 10 minutes. The real limits are kept in n8n
const HOOK_TIMEOUT_MS = 70000;    // n8n stops at 60 seconds, so by now it has answered or given up
const WAIT = 180;                // seconds before the same number can ask again when we never heard how it went
const MAX_BYTES = 4000;
const TOKEN = /^[A-Za-z0-9_-]{22}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;

// What they tick. Kept with every request, so it can be shown later what the person agreed to. The page shows these words.
export const AGREE = "This is my own number. Ring it once now with an AI receptionist demo. I know it's an AI and the call is recorded.";

// What the page says for each answer from n8n. No clear answer counts as unsure, never as failed.
export const SAY = {
  ringing: "Pick up, say yes, and pretend you're a customer.",
  busy: 'The demo line is on another call. Try again in a few minutes.',
  hours: 'The demo rings between 8am and 9pm. Try again then.',
  number: 'It can only ring Australian mobiles and landlines. Check the number.',
  limit: "That's all the demo calls for today. Try again tomorrow, or ask whoever sent you this link.",
  stopped: "We've been asked not to ring this number.",
  off: "The demo line isn't on at the moment. Ask whoever sent you this link.",
  unsure: "We haven't heard back about your call, so your phone may still ring. If it hasn't rung in 3 minutes, try again.",
  failed: "The call didn't go through. Try again in a few minutes, or ask whoever sent you this link.",
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tidy = (v, n) => String(v == null ? '' : v).replace(/[<>{}[\]|`\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

// Australian mobiles and landlines only: 04xx xxx xxx, (02) xxxx xxxx, +61...
export function auPhone(v) {
  const m = String(v == null ? '' : v).replace(/[\s().-]/g, '').match(/^(?:\+?61|0)0?([23478]\d{8})$/);
  return m ? '+61' + m[1] : '';
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_BYTES) return null;
  try { const b = JSON.parse(text || '{}'); return b && typeof b === 'object' ? b : null; } catch (e) { return null; }
}

export async function makeCallLink(request, env, authorised) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  const b = await readJson(request);
  if (!b) return json({ error: 'Send JSON.' }, 400);
  const slug = String(b.slug || '').trim().toLowerCase().replace(/^.*\/demo\//, '').replace(/\/.*$/, '');
  if (!SLUG.test(slug)) return json({ error: 'Build their demo first.' }, 400);
  const made = await callLinkFor(env, slug, b.market);
  return json(made, made.ok ? 200 : made.status);
}

// Also used by the live demo (live-demo.js).
export async function callLinkFor(env, slug, market) {
  const who = await business(env, slug);
  if (!who) return { error: 'Build their demo first.', status: 404 };
  if ((who.market || String(market || 'AU').toUpperCase()) !== 'AU') return { error: 'The AI call only rings Australian numbers, so there is no call link for this one.', status: 400 };
  const old = await env.DEMOS.get(`callslug:${slug}`);
  const token = TOKEN.test(old || '') ? old : newToken();
  const keep = { expirationTtl: LINK_DAYS * DAY };
  await env.DEMOS.put(`call:${token}`, JSON.stringify({ slug, made: new Date().toISOString() }), keep);
  await env.DEMOS.put(`callslug:${slug}`, token, keep);
  return { ok: true, url: `https://flowxel.com/hear/${token}/`, business: who.business, trade: who.trade, days: LINK_DAYS };
}

// Read from the demo each time, so building it again with the right trade fixes the call too.
async function business(env, slug) {
  const { metadata: demo } = await env.DEMOS.getWithMetadata(`${slug}/`);
  if (!demo) return null;
  const known = resolveTrade(demo.trade), trade = known === GENERAL ? null : known;
  const other = trade ? null : (await env.DEMOS.getWithMetadata(`x-other/${slug}`)).metadata;   // what kind of business it is, when it isn't one of our trades
  const own = Array.isArray(demo.services) ? demo.services.map((x) => tidy(x, 60)).filter(Boolean) : null;   // what their demo lists. Demos built before this was kept use the standard list
  return { slug, business: tidy(demo.name, 60), trade: trade || GENERAL, type: other && other.type !== 'Not given' ? tidy(other.type, 60) : '',
    market: demo.market || (other && other.market) || '', services: own || (trade ? pack(trade).services.map((x) => x.name) : []) };
}

export async function handleCallPage(request, env, token) {
  const link = TOKEN.test(token) ? await env.DEMOS.get(`call:${token}`, 'json') : null;
  const who = link && await business(env, link.slug);
  if (!who) return json({ error: 'This link has run out. Ask whoever sent it for a new one.' }, 404);
  if (request.method === 'GET') {
    return json({ business: who.business, trade: who.type || who.trade, services: who.services.slice(0, 4), agree: AGREE });
  }
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const b = await readJson(request);
  if (!b) return json({ error: 'Could not read that. Try again.' }, 400);
  if (b.website) return json({ ok: true, status: 'ringing', say: SAY.ringing });   // only bots fill this in. Nobody is rung
  const name = tidy(b.name, 30), phone = auPhone(b.phone);
  if (!name) return json({ error: 'Type your first name.', field: 'name' }, 400);
  if (!phone) return json({ error: SAY.number, field: 'phone' }, 400);
  if (b.agree !== true) return json({ error: 'Tick the box so we know it is okay to ring you.', field: 'agree' }, 400);
  const visitor = { cache: typeof caches !== 'undefined' && caches.default ? caches.default : null, now: () => Date.now(),
    origin: new URL(request.url).origin, ip: request.headers.get('CF-Connecting-IP') || '' };
  if (!(await allow(visitor, 'demo-call', PER_VISITOR))) return json({ error: SAY.limit, status: 'limit' }, 429);

  // Set before asking and cleared by a clear answer, so it also covers a page that was closed or lost its connection.
  const wait = `callwait:${token}:${phone}`;
  if (await env.DEMOS.get(wait)) return json({ error: SAY.unsure, status: 'unsure' }, 409);
  await env.DEMOS.put(wait, '1', { expirationTtl: WAIT });

  const id = crypto.randomUUID();
  // Short-lived on purpose: n8n keeps the record of who agreed to what.
  await env.DEMOS.put(`callreq:${id}`, JSON.stringify({ id, link: token.slice(0, 8), slug: who.slug, business: who.business, trade: who.trade, type: who.type,
    services: who.services.join(', '), name, phone, agreed: true, agreed_to: AGREE, asked: new Date().toISOString() }), { expirationTtl: 600 });
  const status = await askN8n(env, id);
  if (status !== 'unsure') await clear(env, wait);
  if (status === 'ringing') return json({ ok: true, status, say: SAY.ringing });
  return json({ error: SAY[status], status }, status === 'failed' || status === 'off' ? 502 : 409);
}

// KV takes one write a second for each key, so a very quick answer can come too soon to clear it. Try once more, and never lose the answer over it.
async function clear(env, key) {
  for (const ms of [0, 1100]) {
    if (ms) await new Promise((r) => setTimeout(r, ms));
    try { await env.DEMOS.delete(key); return; } catch (e) { console.log('[demo-call] clear ' + e); }
  }
}

async function askN8n(env, id) {
  try {
    const r = await fetch(env.DEMO_CALL_WEBHOOK || HOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal: AbortSignal.timeout(HOOK_TIMEOUT_MS) });
    if (r.status === 404) return 'off';   // the n8n workflow is unpublished, which is how the demo line is switched off
    const j = await r.json().catch(() => ({}));
    if (!r.ok) console.log('[demo-call] webhook ' + r.status);
    return r.ok && j && Object.hasOwn(SAY, String(j.status)) ? j.status : 'unsure';
  } catch (e) { console.log('[demo-call] webhook ' + e); return 'unsure'; }
}

// n8n collects each request once.
export async function fetchCallRequest(request, env, id) {
  if (request.method !== 'GET' || !/^[0-9a-f-]{36}$/.test(id)) return json({ error: 'Not found.' }, 404);
  const req = await env.DEMOS.get(`callreq:${id}`, 'json');
  if (!req) return json({ error: 'Not found.' }, 404);
  await env.DEMOS.delete(`callreq:${id}`);
  return json(req);
}
