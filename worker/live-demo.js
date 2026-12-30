// The live demo: Evan runs it on a laptop in front of a customer, and the customer plays along on their own phone.
// The phone opens the business's demo website and its quote form, chat, texts, booking, quote and invoice all really work,
// between that phone and that laptop. Nothing leaves the demo: no text, email or payment is ever sent from here.
//
// POST /api/live-demo              (Bearer key) { demo: link or slug, days: [5 dates] } -> { room, host, call? }
// GET  /api/live-demo/<room>?rev=  the laptop's copy (X-Host: <host>)
// POST /api/live-demo/<room>       one action from the laptop (X-Host: <host>). See live-demo/logic.js
// GET/POST /api/live-demo/<room>/me?lead=   the same for the customer's phone. The enquiry's id is the secret
// POST /api/live-demo/<room>/chat  the website chat during a demo, in the shape /chat.js uses
// GET  /live-demo/j/<room>/        what the QR code opens: remembers the demo on that phone, then shows the website
// GET  /live-demo/p/<room>/        the customer's texts (live-demo/phone.html)
//
// Each demo is one Durable Object, so both screens always see the same thing at once. It deletes itself after a day.
// LIVE_DEMO_OPEN=1 (branch previews only, wrangler.jsonc) lets a demo start without the studio key.
import { apply, newRoom, guestView, GUEST_CAN, HOST_CAN } from '../live-demo/logic.js';
import { callLinkFor } from './demo-call.js';
import { answer, plain } from './site-chat.js';
import { allow } from './domain-access.js';

const KEEP_MS = 24 * 3600 * 1000;
const ID = /^[A-Za-z0-9_-]{22}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;
const AI_PER_ROOM = 60;       // AI replies in one demo, so a shared link can't run up the bill
const MAX_BYTES = 40000;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tidy = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const unesc = (s) => String(s).replace(/&#0*39;|&#x27;/gi, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// One demo. Everything about it lives here and is wiped a day after it started.
export class LiveDemoRoom {
  constructor(ctx) { this.store = ctx.storage; }
  async fetch(request) {
    const { op, by, host, lead, room, action } = await request.json();
    if (op === 'new') {
      await this.store.put({ state: room, host, ai: 0 });
      await this.store.setAlarm(Date.now() + KEEP_MS);
      return json({ ok: true });
    }
    const state = await this.store.get('state');
    if (!state) return json({ error: 'This demo has finished.' }, 404);
    if (by === 'host' && host !== await this.store.get('host')) return json({ error: 'Not allowed.' }, 403);
    if (op === 'ai') {
      const n = (await this.store.get('ai')) || 0;
      if (n >= AI_PER_ROOM) return json({ ok: false });
      await this.store.put('ai', n + 1);
      return json({ ok: true });
    }
    const view = (s) => (by === 'host' ? s : by === 'guest' ? guestView(s, lead) : { biz: s.biz });
    if (op === 'get') return json({ state: view(state) });
    if (!(by === 'host' ? HOST_CAN : GUEST_CAN).includes(action.type) && by !== 'auto') return json({ error: 'Not allowed.' }, 403);
    const r = apply(state, action);
    if (r.error) return json({ error: r.error }, 409);
    if (r.state !== state) await this.store.put('state', r.state);
    return json({ ok: true, state: view(r.state) });
  }
  async alarm() { await this.store.deleteAll(); }
}

const ask = (env, room, msg) => env.ROOMS.get(env.ROOMS.idFromName(room)).fetch('https://room/', { method: 'POST', body: JSON.stringify(msg) });
const askJson = async (env, room, msg) => { const r = await ask(env, room, msg); return { status: r.status, body: await r.json() }; };

async function readJson(request) {
  const t = await request.text();
  if (t.length > MAX_BYTES) return null;
  try { const b = JSON.parse(t); return b && typeof b === 'object' ? b : null; } catch (e) { return null; }
}

// A demo page as it is stored: a hand-built one in the repo wins, then one built in Demo Studio. The same order as index.js.
async function page(env, slug, path) {
  const r = await env.ASSETS.fetch(new Request(`https://flowxel.com/demo/${slug}/${path}`));
  if (r.ok) return r.text();
  return env.DEMOS ? env.DEMOS.get(`${slug}/${path}`) : null;
}

async function business(env, slug) {
  const [home, contact] = await Promise.all([page(env, slug, ''), page(env, slug, 'contact/')]);
  if (!home) return null;
  let ld = {};
  try { ld = JSON.parse((home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]); } catch (e) {}
  const ad = ld.address || {}, meta = env.DEMOS ? (await env.DEMOS.getWithMetadata(`${slug}/`)).metadata || {} : {};
  const name = tidy(ld.name || meta.name, 60);
  if (!name) return null;
  const jobs = [...(contact || '').matchAll(/<input[^>]*name="j"[^>]*value="([^"]*)"/g)].map((m) => tidy(unesc(m[1]), 60)).filter((x) => x && !/^something else$/i.test(x));
  return { slug, name, phone: tidy(ld.telephone, 40), town: tidy(ad.addressLocality, 60), market: { GB: 'UK', US: 'US' }[ad.addressCountry] || meta.market || 'AU', trade: tidy(meta.trade, 60), services: [...new Set(jobs)].slice(0, 8) };
}

async function start(request, env, authorised) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised && env.LIVE_DEMO_OPEN !== '1') return json({ error: 'Not allowed.' }, 401);
  if (!env.ROOMS) return json({ error: 'The live demo is not set up on this address.' }, 503);
  const b = await readJson(request);
  if (!b) return json({ error: 'Send JSON.' }, 400);
  const slug = String(b.demo || '').trim().toLowerCase().replace(/^.*\/demo\//, '').replace(/[/?#].*$/, '');
  const days = (Array.isArray(b.days) ? b.days : []).map(String).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d)));
  if (days.length !== 5) return json({ error: 'Send five days for the calendar.' }, 400);
  const biz = SLUG.test(slug) ? await business(env, slug) : null;
  if (!biz) return json({ error: "There's no demo website at that link. Build it in Demo Studio first." }, 404);
  // The real AI receptionist call, when this business has one (Australian, and built in Demo Studio).
  const call = env.DEMOS && authorised ? await callLinkFor(env, slug, biz.market).catch(() => ({})) : {};
  biz.call = call.url || '';
  const room = newId(), host = newId();
  await ask(env, room, { op: 'new', host, room: newRoom(biz, days) });
  return json({ ok: true, room, host, name: biz.name, call: biz.call, call_why: call.error || '' });
}

const PAGES = ['', 'services/', 'about/', 'reviews/', 'contact/'];
async function reply(env, room, biz, talk) {
  if (!env.ANTHROPIC_API_KEY || !(await askJson(env, room, { op: 'ai' })).body.ok) return null;
  try {
    const got = await Promise.all(PAGES.map((p) => page(env, biz.slug, p)));
    const text = PAGES.map((p, i) => (got[i] ? `=== /${p}\n${plain(got[i])}` : '')).filter(Boolean).join('\n\n').slice(0, 60000);
    return await answer(env, { name: biz.name, trade: biz.trade || 'local business', phone: biz.phone, chat: { notes: '' } }, talk, text);
  } catch (e) { console.log('[live-demo] ' + (e && e.message ? e.message : e)); return null; }
}

export async function handleLiveDemo(request, env, path, authorised) {
  if (!path) return start(request, env, authorised);
  const [room, what] = path.split('/');
  if (!ID.test(room) || !env.ROOMS || (what && what !== 'me' && what !== 'chat')) return json({ error: 'Not found.' }, 404);
  const url = new URL(request.url), post = request.method === 'POST';
  if (!post && request.method !== 'GET') return json({ error: 'Use GET or POST.' }, 405);

  if (what === 'chat') return chat(request, env, room);

  const who = what === 'me' ? { by: 'guest', lead: url.searchParams.get('lead') || '' } : { by: 'host', host: request.headers.get('X-Host') || '' };
  if (!post) {
    const r = await askJson(env, room, { op: 'get', ...who });
    return r.status === 200 && String(r.body.state.rev) === url.searchParams.get('rev') ? json({ same: true }) : json(r.body, r.status);
  }
  const b = await readJson(request);
  if (!b) return json({ error: 'Could not read that. Try again.' }, 400);
  const now = Date.now();
  let action;
  if (who.by === 'host') {
    // The laptop makes its own ids and times, so steps it took while offline can be sent later. A time that can't be right is replaced.
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(String(b.id))) return json({ error: 'Send an id.' }, 400);
    action = { ...b, sample: b.type === 'lead.new', at: Math.abs(now - Number(b.at)) < KEEP_MS ? Number(b.at) : now };
  } else {
    if (b.website) return json({ ok: true });   // a box people never see: only robots fill it in
    if (!(await allow({ cache: typeof caches !== 'undefined' && caches.default ? caches.default : null, now: () => now, origin: url.origin, ip: request.headers.get('CF-Connecting-IP') || '' }, 'live-demo', 80))) return json({ error: 'Slow down a moment, then try again.' }, 429);
    const type = String(b.type || '');
    if (type !== 'lead.new' && type !== 'pack.ok' && !who.lead) return json({ error: 'Send an enquiry first.' }, 400);
    action = { ...b, type, id: newId(), at: now, lead: who.lead, src: 'form', sample: false };
    if (type === 'lead.new') { delete action.lead; who.lead = action.id; }
  }
  const r = await askJson(env, room, { op: 'act', ...who, action });
  if (r.status !== 200) return json(r.body, r.status);
  if (action.type === 'lead.new' && who.by === 'guest') return json({ ok: true, lead: action.id, state: r.body.state });
  if (action.type === 'text.cust') {
    // The automatic text back, written from what is on their website.
    const l = r.body.state.lead, talk = l.texts.slice(-16).map((t) => ({ r: t.from === 'cust' ? 'u' : 'a', t: t.text }));
    while (talk.length && talk[0].r !== 'u') talk.shift();
    const a = await reply(env, room, r.body.state.biz, talk);
    const text = a ? a.reply : `Thanks ${l.name.split(' ')[0]}, we've got that. ${r.body.state.biz.name} will ring you back.`;
    const back = await askJson(env, room, { op: 'act', by: 'auto', action: { type: 'text.biz', id: newId(), at: Date.now(), lead: l.id, text, auto: true } });
    if (back.status === 200) r.body.state = (await askJson(env, room, { op: 'get', ...who })).body.state;
  }
  return json(r.body);
}

// /chat.js talks to this during a demo, the same way it talks to /api/site-chat on a live site.
async function chat(request, env, room) {
  let b;
  try { b = JSON.parse((await request.formData()).get('payload')); } catch (e) { b = null; }
  if (!b || typeof b !== 'object') return json({ ok: false, reply: 'Send the message again.' }, 400);
  const info = await askJson(env, room, { op: 'get', by: 'chat' });
  if (info.status !== 200) return json({ ok: false, reply: 'This demo has finished.' }, 404);
  const biz = info.body.state.biz;
  const talk = (Array.isArray(b.talk) ? b.talk : []).filter((m) => m && (m.r === 'u' || m.r === 'a')).map((m) => ({ r: m.r, t: tidy(m.t, m.r === 'u' ? 500 : 900) })).filter((m) => m.t).slice(-16);
  while (talk.length && talk[0].r !== 'u') talk.shift();
  if (b.type === 'enquiry') {
    if (b.website) return json({ ok: true });
    const id = newId(), said = talk.map((m) => (m.r === 'u' ? 'Visitor: ' : 'Assistant: ') + m.t).join('\n');
    const r = await askJson(env, room, { op: 'act', by: 'guest', lead: id, action: { type: 'lead.new', id, at: Date.now(), src: 'chat', name: b.name, phone: b.phone, job: tidy(b.need, 120), note: said.slice(-1500) } });
    return r.status === 200 ? json({ ok: true, lead: id }) : json({ ok: false, reply: r.body.error });
  }
  if (!talk.length || talk[talk.length - 1].r !== 'u') return json({ ok: false, reply: 'Type a short question.' });
  return json(await reply(env, room, biz, talk) || { ok: true, reply: 'I can pass that on for you. Leave your details below.', form: true, fill: {} });
}

// ---- pages
export async function liveDemoPage(request, env, pathname) {
  const m = pathname.match(/^\/live-demo\/(j|p)\/([A-Za-z0-9_-]{22})\/?$/);
  if (!m || !env.ROOMS) return null;
  const url = new URL(request.url);
  if (m[1] === 'j') {
    const r = await askJson(env, m[2], { op: 'get', by: 'chat' });
    if (r.status !== 200) return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Demo finished</title><p style="font:18px/1.5 sans-serif;margin:3rem 1.5rem">This demo has finished. Ask for a new code.</p>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    const { slug } = r.body.state.biz;
    return new Response(null, { status: 302, headers: { Location: `/demo/${slug}/`, 'Cache-Control': 'no-store',
      'Set-Cookie': `fxlive=${m[2]}.${slug}; Path=/demo/${slug}/; Max-Age=14400; SameSite=Lax; HttpOnly${url.protocol === 'https:' ? '; Secure' : ''}` } });
  }
  const res = await env.ASSETS.fetch(new Request(new URL('/live-demo/phone', url)));
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex'); out.headers.set('Cache-Control', 'no-store');
  return out;
}

// The room this phone joined, if the page asked for is that business's demo.
export function joined(request, pathname) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)fxlive=([A-Za-z0-9_-]{22})\.([a-z0-9-]+)/);
  return m && pathname.startsWith(`/demo/${m[2]}/`) ? m[1] : '';
}
// The same request without "only if it changed", because the page we send back isn't the stored one.
export function fresh(request) { const h = new Headers(request.headers); h.delete('If-None-Match'); h.delete('If-Modified-Since'); return new Request(request, { headers: h }); }

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// Joins a stored demo page to the live demo as it is served: a working form and the website chat. The stored page is not changed.
export async function connect(res, room) {
  if (!res.ok || !/text\/html/.test(res.headers.get('Content-Type') || '')) return res;
  const html = await res.text(), at = html.lastIndexOf('</body>');
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store'); headers.delete('ETag'); headers.delete('Last-Modified'); headers.delete('Content-Length');
  if (at < 0) return new Response(html, { status: res.status, headers });
  let ld = {};
  try { ld = JSON.parse((html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]); } catch (e) {}
  const color = (k) => (html.match(new RegExp(`:root\\{[^}]*--${k}:(#[0-9a-fA-F]{3,8})`)) || [])[1];
  const chatSet = { site: 'live-' + room, api: `/api/live-demo/${room}/chat`, name: tidy(ld.name, 60), phone: tidy(ld.telephone, 40), privacy: '/privacy', ink: color('ink') };
  const add = `<script src="/live-demo/on-site.js" data-room="${room}"></script>\n` + (ld.name ? `<script src="/chat.js" data-site="${attr(JSON.stringify(chatSet))}" defer></script>\n` : '');
  return new Response(html.slice(0, at) + add + html.slice(at), { status: res.status, headers });
}
