// "Talk to someone now": a visitor from an ad presses one button and is on a video call with whoever is at the sales desk.
// /talk/                     the visitor's page (talk/index.html)
// /talk/desk/                the sales desk (talk/desk/index.html). Opens with the Studio key
// GET  /api/talk             { open, busy }. The visitor's button only shows while someone is at the desk and free
// POST /api/talk/ticket      (Bearer key) -> { ticket } good for one connection in the next minute
// GET  /api/talk/desk?ticket=   the desk's live connection (WebSocket)
// GET  /api/talk/join        a visitor's live connection (WebSocket)
//
// Sound and picture go straight between the two devices and are never recorded. This file only introduces them, passes on
// which page the salesperson is showing, and keeps a list of calls. It all lives in one Durable Object, LiveCallDesk.
//
// Some phone networks block a direct connection, so a relay is needed for those. Set one of these on the Worker:
//   TURN_KEY_ID and TURN_KEY_TOKEN   Cloudflare's relay (first 1,000 GB a month free)
//   TURN_URLS and TURN_SECRET        our own coturn server, with "use-auth-secret"
// With a relay set, the desk uses it for every call, so a visitor's device doesn't learn the salesperson's own internet address.
// If the relay is down the call still goes through directly, and the desk says so.
import { allow } from './domain-access.js';

const PER_VISITOR = 40;          // connections from one address in 10 minutes. A caller on a patchy network uses a few, and a mobile network shares addresses
const MAX_WAITING = 10, MAX_PER_ADDRESS = 3;
const MAX_BYTES = 60000, MAX_PER_MINUTE = 600;
const FRESH_MS = 100000;         // the desk checks in every 25 seconds, or once a minute in a background tab
const REJOIN_MS = 3 * 3600 * 1000;
const RING_MS = 60000;           // the visitor's page gives up after 45 seconds. This is for pages that vanished without saying so
const JOIN_MS = 10000;           // a connection that hasn't said who it is by now is dropped
const KEEP_DAYS = 90;            // calls without an agreement are deleted after this
const DAY = 86400000;
const SAME_ID = /^[A-Za-z0-9_-]{22}$/;
const STUN = { urls: ['stun:stun.cloudflare.com:3478'] };

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tidy = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const phoneOf = (v) => { const p = tidy(v, 24); return /^[+()\d\s.-]{8,24}$/.test(p) && p.replace(/\D/g, '').length >= 8 ? p : ''; };
const amount = (v) => (Number.isFinite(v) && v >= 0 && v < 1e8 ? Math.round(v) : null);

// Only our own public pages can be put on the visitor's screen, never another website or one of the pages behind a key.
export function pagePath(v) {
  let p = String(v == null ? '' : v).trim().replace(/^https:\/\/(www\.)?flowxel\.com(?=\/|$)/i, '') || '/';
  if (!/^\/(?!\/)[A-Za-z0-9._~\/-]{0,200}$/.test(p) || p.includes('..')) return '';
  p = new URL(p, 'https://flowxel.com').pathname;   // as a browser would read it, so /./studio/ is seen as /studio/
  return /^\/(api|talk|studio|start|hear)(\/|$)/i.test(p) ? '' : p;
}

// What the visitor is asked to agree to. Prices are in cents, read by the desk from the payment page.
export function readDeal(d) {
  if (!d || typeof d !== 'object') return null;
  const deal = { site: tidy(d.site, 20), plan: tidy(d.plan, 20), siteName: tidy(d.siteName, 80), planName: tidy(d.planName, 80), today: amount(d.today), month: amount(d.month),
    tax: tidy(d.tax, 10), demo: /^[a-z0-9][a-z0-9-]{0,79}$/.test(String(d.demo || '')) ? d.demo : '' };
  return /^[a-z]+$/.test(deal.site) && /^[a-z]+$/.test(deal.plan) && deal.siteName && deal.planName && deal.today !== null && deal.month !== null ? deal : null;
}

export async function iceServers(env, who) {
  try {
    if (env.TURN_KEY_ID && env.TURN_KEY_TOKEN) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 4 * 3600 }), signal: AbortSignal.timeout(4000) });
      const j = r.ok ? await r.json() : null;
      const list = j && [].concat(j.iceServers || []);
      if (list && list.some((s) => s.credential)) return { list, relay: true };
      console.log('[talk] relay ' + r.status);
    } else if (env.TURN_URLS && env.TURN_SECRET) {
      const username = `${Math.floor(Date.now() / 1000) + 4 * 3600}:${who}`;
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.TURN_SECRET), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
      const credential = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(username)))));
      return { list: [STUN, { urls: String(env.TURN_URLS).split(',').map((s) => s.trim()).filter(Boolean), username, credential }], relay: true };
    }
  } catch (e) { console.log('[talk] relay ' + e); }
  return { list: [STUN], relay: false };   // most calls still connect without one
}

// One household or phone on the newer kind of internet address has billions of them, so count its whole block as one.
export const sameAddress = (ip) => (ip.includes(':') && !ip.includes('.') ? (([a, b]) => { const l = a ? a.split(':') : [], r = b ? b.split(':') : []; return (b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r]).slice(0, 4).map((x) => parseInt(x, 16) || 0).join(':'); })(ip.split('::')) : ip);

export class LiveCallDesk {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql; this.rate = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS calls (id TEXT PRIMARY KEY, at INTEGER, name TEXT, work TEXT, phone TEXT, source TEXT, rep TEXT, answered INTEGER, last INTEGER, ended INTEGER, agreed TEXT)`);
    this.sql.exec('CREATE TABLE IF NOT EXISTS kept (k TEXT PRIMARY KEY, v TEXT, till INTEGER)');
    // Answers the desk's "still here" without waking anything up, and remembers when it last came.
    if (typeof WebSocketRequestResponsePair !== 'undefined') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  // ---- who is connected. Everything about a connection is kept on the connection, so it survives this object going to sleep
  all(r) { return this.ctx.getWebSockets().filter((ws) => ws.readyState === 1).map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((x) => x.a && x.a.r === r); }
  save(ws, a) { ws.serializeAttachment(a); return a; }
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { /* it has just gone */ } }
  fresh({ ws, a }) { const t = this.ctx.getWebSocketAutoResponseTimestamp(ws); return Date.now() - Math.max(a.at, t ? +t : 0) < FRESH_MS; }
  row(id) { return SAME_ID.test(String(id)) ? this.sql.exec('SELECT * FROM calls WHERE id = ?', id).toArray()[0] || null : null; }
  waiting() { return this.all('guest').filter((x) => x.a.state === 'waiting' && Date.now() - x.a.since < RING_MS).sort((x, y) => x.a.since - y.a.since); }
  other(a) { return a.call ? this.all(a.r === 'rep' ? 'guest' : 'rep').find((x) => x.a.call === a.call && (x.a.r === 'rep' || x.a.state === 'in')) : null; }
  tellDesks() {
    const list = this.waiting().map(({ a }) => ({ id: a.call, name: a.name, work: a.work, phone: a.phone, source: a.source, since: a.since }));
    for (const { ws } of this.all('rep')) this.send(ws, { t: 'waiting', list });
  }

  status() {
    const reps = this.all('rep').filter((x) => x.a.free && this.fresh(x));
    return { open: reps.some((x) => !x.a.call), busy: reps.length > 0 && reps.every((x) => x.a.call) };
  }

  async fetch(request) {
    const url = new URL(request.url), op = url.pathname.slice(1);
    if (op === 'status') return json(this.status());
    if (op === 'ticket') {
      const ticket = newId();
      this.sql.exec('DELETE FROM kept WHERE till IS NOT NULL AND till < ?', Date.now());
      this.sql.exec('INSERT INTO kept (k, v, till) VALUES (?, ?, ?)', 'ticket:' + ticket, '', Date.now() + 60000);
      return json({ ticket });
    }
    if (op === 'desk') {
      const used = this.sql.exec('DELETE FROM kept WHERE k = ? AND till > ? RETURNING k', 'ticket:' + url.searchParams.get('ticket'), Date.now()).toArray();
      if (!used.length) return json({ error: 'Not allowed.' }, 403);
      return this.accept({ r: 'rep', id: newId(), name: tidy(url.searchParams.get('name'), 30) || 'Flowxel', free: false, call: null, at: Date.now() });
    }
    if (op === 'join') {
      const ip = sameAddress(request.headers.get('CF-Connecting-IP') || '');
      for (const x of this.all('guest')) if (x.a.state === 'new' && Date.now() - x.a.at > JOIN_MS) this.drop(x);
      const guests = this.all('guest').filter((x) => x.a.state !== 'in');
      if (guests.length >= MAX_WAITING * 2 || (ip && guests.filter((x) => x.a.ip === ip).length >= MAX_PER_ADDRESS)) return json({ error: 'Too many at once.' }, 429);
      return this.accept({ r: 'guest', state: 'new', ip, call: null, at: Date.now() });
    }
    return json({ error: 'Not found.' }, 404);
  }

  accept(a) {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    this.save(pair[1], a);
    if (a.r === 'rep') { this.hello(pair[1]); this.wakeIn(DAY); }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  hello(ws) {
    const script = this.sql.exec("SELECT v FROM kept WHERE k = 'script'").toArray()[0];
    this.send(ws, { t: 'hello', script: script ? script.v : '', relay: !!((this.env.TURN_KEY_ID && this.env.TURN_KEY_TOKEN) || (this.env.TURN_URLS && this.env.TURN_SECRET)), log: this.log() });
    this.tellDesks();
  }

  log() {
    return this.sql.exec('SELECT * FROM calls ORDER BY at DESC, rowid DESC LIMIT 40').toArray().map((c) => ({ id: c.id, at: c.at, name: c.name, work: c.work, phone: c.phone, source: c.source, rep: c.rep,
      secs: c.answered ? Math.max(0, Math.round(((c.ended || c.last || Date.now()) - c.answered) / 1000)) : 0, answered: !!c.answered, on: !!c.answered && !c.ended && this.all('guest').some((x) => x.a.call === c.id), agreed: c.agreed ? JSON.parse(c.agreed) : null }));
  }
  tellLog() { const log = this.log(); for (const { ws } of this.all('rep')) this.send(ws, { t: 'log', log }); }

  tooMany(a) {
    const k = a.call || a.id || 'x' + a.at, minute = Math.floor(Date.now() / 60000), n = this.rate.get(k);
    if (this.rate.size > 500) this.rate.clear();
    const now = n && n.minute === minute ? { minute, n: n.n + 1 } : { minute, n: 1 };
    this.rate.set(k, now);
    return now.n > MAX_PER_MINUTE;
  }

  async webSocketMessage(ws, text) {
    const a = ws.deserializeAttachment();
    if (!a || typeof text !== 'string' || text === 'ping') return;
    if (text.length > MAX_BYTES || this.tooMany(a)) { ws.close(1008, 'Too much'); return; }
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    return a.r === 'rep' ? this.fromDesk(ws, a, m) : this.fromGuest(ws, a, m);
  }

  // Joins two connections. Also used when one of them dropped out and came back.
  async match(rep, guest, call) {
    this.save(rep.ws, { ...rep.a, call });
    this.save(guest.ws, { ...guest.a, state: 'in', call });
    this.tellDesks();
    const [forRep, forGuest] = await Promise.all([iceServers(this.env, 'desk'), iceServers(this.env, 'guest')]);
    // Either of them may have gone while we were asking for the relay. Whoever is left has been told already, by gone() or leave().
    if ([rep, guest].some((x) => x.ws.readyState !== 1 || (x.ws.deserializeAttachment() || {}).call !== call)) return;
    const row = this.row(call);
    const id = newId();   // a fresh introduction each time, so late messages from the last one are ignored
    this.send(guest.ws, { t: 'matched', n: id, call, rep: rep.a.name, ice: forGuest.list, show: this.showing(call), agreed: this.about(row).agreed });
    this.send(rep.ws, { t: 'matched', n: id, ice: forRep.list, relay: forRep.relay, ...this.about(row) });
  }
  about(row) { return { call: row.id, since: row.answered, guest: { name: row.name, work: row.work, phone: row.phone, source: row.source }, show: this.showing(row.id), agreed: row.agreed ? JSON.parse(row.agreed) : null }; }
  showing(call) { const s = this.sql.exec('SELECT v FROM kept WHERE k = ?', 'show:' + call).toArray()[0]; return s ? JSON.parse(s.v) : null; }

  finish(call) {
    this.sql.exec('UPDATE calls SET ended = ? WHERE id = ? AND ended IS NULL', Date.now(), call);
    this.sql.exec('DELETE FROM kept WHERE k = ?', 'show:' + call);
  }

  async fromGuest(ws, a, m) {
    if (m.t === 'join' && a.state === 'new') {
      const old = m.again ? this.row(m.again) : null;
      if (old && old.answered && !old.ended && Date.now() - (old.last || old.answered) < REJOIN_MS) {
        for (const x of this.all('guest')) if (x.a.call === old.id && x.ws !== ws) { this.save(x.ws, { ...x.a, state: 'gone', call: null }); x.ws.close(1000, 'Moved'); }
        const g = { ws, a: this.save(ws, { ...a, state: 'in', call: old.id }) }, rep = this.other(g.a);
        if (rep) return this.match(rep, g, old.id);
        return this.send(ws, { t: 'hold' });
      }
      // The desk ended it while they were away.
      if (m.again) return this.send(ws, { t: 'ended', agreed: old && Date.now() - old.at < REJOIN_MS ? this.about(old).agreed : null });
      const name = tidy(m.name, 40), phone = phoneOf(m.phone);
      if (!name || !phone) return this.send(ws, { t: 'no', field: name ? 'phone' : 'name' });
      if (!this.status().open || this.waiting().length >= MAX_WAITING) return this.send(ws, { t: 'nobody' });
      const id = newId(), now = Date.now(), work = tidy(m.work, 60), source = tidy(m.source, 140);
      this.sql.exec('INSERT INTO calls (id, at, name, work, phone, source, last) VALUES (?, ?, ?, ?, ?, ?, ?)', id, now, name, work, phone, source, now);
      this.save(ws, { ...a, state: 'waiting', call: id, name, work, phone, source, since: now });
      this.send(ws, { t: 'queued' });
      this.tellDesks();
      return this.wakeIn(RING_MS + 1000);
    }
    if (m.t === 'leave') { this.leave(ws, a); return ws.close(1000, 'Bye'); }
    if (a.state !== 'in') return;
    const rep = this.other(a);
    if (m.t === 'agree') {
      const row = this.row(a.call), show = this.showing(a.call), name = tidy(m.name, 80);
      if (!row || !show || show.kind !== 'deal' || show.id !== m.id || name.length < 2) return;
      const before = row.agreed ? JSON.parse(row.agreed) : null;
      if (before && before.id === m.id) return this.send(ws, { t: 'agreed', agreed: before });   // the first answer got lost on the way
      const agreed = { id: m.id, name, at: Date.now(), deal: show.deal, words: agreeWords(show.deal), terms: 'https://flowxel.com/terms' };
      if (before) agreed.earlier = [...(before.earlier || []), { ...before, earlier: undefined }].slice(-10);   // they changed their mind on the call
      this.sql.exec('UPDATE calls SET agreed = ? WHERE id = ?', JSON.stringify(agreed), a.call);
      this.send(ws, { t: 'agreed', agreed });
      if (rep) this.send(rep.ws, { t: 'agreed', agreed });
      return this.tellLog();
    }
    if (rep && m.t === 'sig') this.send(rep.ws, { t: 'sig', n: tidy(m.n, 30), d: m.d });
    if (rep && m.t === 'cam') this.send(rep.ws, { t: 'cam', on: !!m.on });
  }

  async fromDesk(ws, a, m) {
    if (m.t === 'free') { this.save(ws, { ...a, free: !!m.on }); return this.tellDesks(); }
    if (m.t === 'script') { this.sql.exec("INSERT INTO kept (k, v, till) VALUES ('script', ?, NULL) ON CONFLICT (k) DO UPDATE SET v = excluded.v", String(m.text || '').slice(0, 20000)); return this.send(ws, { t: 'saved' }); }
    if (m.t === 'again' && !a.call) {
      const row = this.row(m.call);
      if (!row || row.ended || !row.answered || Date.now() - (row.last || row.answered) > REJOIN_MS) return this.send(ws, { t: 'over' });
      for (const x of this.all('rep')) if (x.a.call === row.id && x.ws !== ws) this.drop(x);
      const rep = { ws, a: this.save(ws, { ...a, call: row.id }) }, guest = this.other(rep.a);
      return guest ? this.match(rep, guest, row.id) : this.send(ws, { t: 'dropped', ...this.about(row) });   // they may still be on their way back
    }
    if (m.t === 'take' && !a.call) {
      const guest = this.waiting().find((x) => x.a.call === m.id);
      if (!guest) return this.send(ws, { t: 'taken' });
      this.sql.exec('UPDATE calls SET rep = ?, answered = ?, last = ? WHERE id = ?', a.name, Date.now(), Date.now(), m.id);
      await this.match({ ws, a }, guest, m.id);
      return this.tellLog();
    }
    // The desk may have pressed End while it was cut off from us, so it says which call.
    if (m.t === 'end' && !a.call && this.row(m.call)) a = { ...a, call: m.call };
    if (!a.call) return;
    const guest = this.other(a);
    if (m.t === 'end') {
      this.finish(a.call);
      for (const x of this.all('rep')) if (x.a.call === a.call && x.ws !== ws) this.drop(x);
      this.save(ws, { ...a, call: null });
      if (guest) { this.save(guest.ws, { ...guest.a, state: 'gone', call: null }); this.send(guest.ws, { t: 'ended' }); guest.ws.close(1000, 'Bye'); }
      this.send(ws, { t: 'over' });
      this.tellDesks();
      return this.tellLog();
    }
    if (m.t === 'show') {
      const kind = String(m.kind), s = { kind };
      if (kind === 'page') { s.path = pagePath(m.path); if (!s.path) return this.send(ws, { t: 'bad-page' }); }
      else if (kind === 'deal') { s.deal = readDeal(m.deal); if (!s.deal) return; s.id = newId(); s.words = agreeWords(s.deal); }
      else if (kind !== 'none') return;
      this.sql.exec('INSERT INTO kept (k, v, till) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', 'show:' + a.call, JSON.stringify(s), Date.now() + DAY);
      this.send(ws, { t: 'show', show: s });
      if (guest) this.send(guest.ws, { t: 'show', show: s });
      return;
    }
    if (guest && m.t === 'sig') this.send(guest.ws, { t: 'sig', n: tidy(m.n, 30), d: m.d });
    if (guest && m.t === 'cam') this.send(guest.ws, { t: 'cam', on: !!m.on });
  }

  drop({ ws, a }) { this.save(ws, { ...a, r: 'gone', state: 'gone', free: false, call: null }); try { ws.close(1000, 'Moved'); } catch (e) { /* already closed */ } }

  // They pressed the button to go, rather than losing signal.
  leave(ws, a) {
    const rep = a.state === 'in' ? this.other(a) : null, was = a.state;
    this.save(ws, { ...a, state: 'gone', call: null });
    if (was === 'in') { this.finish(a.call); if (rep) { this.save(rep.ws, { ...rep.a, call: null }); this.send(rep.ws, { t: 'left' }); } }
    if (was === 'waiting') this.sql.exec('UPDATE calls SET last = ?, ended = ? WHERE id = ?', Date.now(), Date.now(), a.call);
    if (was === 'in' || was === 'waiting') { this.tellDesks(); this.tellLog(); }
  }

  webSocketClose(ws) { try { ws.close(1000, 'Bye'); } catch (e) { /* already closed */ } this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const a = ws.deserializeAttachment();
    if (!a || a.state === 'gone') return;
    if (a.r === 'guest' && a.state !== 'in') return this.leave(ws, a);
    const peer = this.other(a);
    this.save(ws, { ...a, r: 'gone', state: 'gone' });
    if (a.call) this.sql.exec('UPDATE calls SET last = ? WHERE id = ?', Date.now(), a.call);
    // The desk gets the caller's details each time, in case they went before the call was even on its screen.
    if (peer) this.send(peer.ws, peer.a.r === 'rep' ? { t: 'dropped', ...this.about(this.row(a.call)) } : { t: 'dropped' });
    if (a.r === 'rep') this.tellDesks();
  }

  async wakeIn(ms) { const due = await this.ctx.storage.getAlarm(); if (!due || due > Date.now() + ms) await this.ctx.storage.setAlarm(Date.now() + ms); }
  async alarm() {
    // Callers whose page vanished while ringing: off the list, and down as not answered.
    const old = this.all('guest').filter((x) => x.a.state === 'waiting' && Date.now() - x.a.since >= RING_MS);
    for (const { ws, a } of old) { this.send(ws, { t: 'nobody' }); this.leave(ws, a); try { ws.close(1000, 'Bye'); } catch (e) { /* already closed */ } }
    this.sql.exec('DELETE FROM calls WHERE agreed IS NULL AND at < ?', Date.now() - KEEP_DAYS * DAY);
    this.sql.exec('DELETE FROM kept WHERE till IS NOT NULL AND till < ?', Date.now());
    if (this.waiting().length) await this.wakeIn(RING_MS);
    else if (this.sql.exec('SELECT COUNT(*) AS n FROM calls WHERE agreed IS NULL').toArray()[0].n) await this.wakeIn(DAY);
  }
}

const money = (cents) => '$' + (cents / 100).toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function agreeWords(d) {
  return `I agree to buy from Floxel Pty Ltd (ABN 17 681 329 760): ${d.site === 'none' ? `the ${d.planName} monthly plan, for a website I already have` : `${d.siteName}, with the ${d.planName} monthly plan`}. ${money(d.today)} is due today${d.tax ? `, including ${d.tax}` : ''}, then ${money(d.month)} a month until I cancel. I have been able to read the terms at flowxel.com/terms.`;
}

export async function handleTalk(request, env, path, authorised) {
  if (!env.TALK) return json({ open: false, busy: false, error: 'Live calls are not set up on this address.' }, path ? 503 : 200);
  const desk = env.TALK.get(env.TALK.idFromName('desk')), url = new URL(request.url);
  const on = env.TALK_OPEN === '1' || authorised;   // TALK_OPEN is for branch previews and a copy on your own computer only
  if (!path) return request.method === 'GET' ? desk.fetch('https://desk/status') : json({ error: 'Use GET.' }, 405);
  if (path === 'ticket') {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    if (!on) return json({ error: 'Not allowed.' }, 401);
    return desk.fetch('https://desk/ticket');
  }
  if (path !== 'desk' && path !== 'join') return json({ error: 'Not found.' }, 404);
  if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ error: 'Open this from the page.' }, 426);
  // Browsers say which site a connection comes from. Another website can't use a visitor's browser to join.
  let from = ''; try { from = new URL(request.headers.get('Origin') || '').host; } catch (e) {}
  if (from !== url.host) return json({ error: 'Not allowed.' }, 403);
  if (path === 'join') {
    const visitor = { cache: typeof caches !== 'undefined' && caches.default ? caches.default : null, now: () => Date.now(), origin: url.origin, ip: sameAddress(request.headers.get('CF-Connecting-IP') || '') };
    if (!(await allow(visitor, 'talk', PER_VISITOR))) return json({ error: 'Too many tries.' }, 429);
  }
  return desk.fetch(new Request(`https://desk/${path}${url.search}`, request));
}
