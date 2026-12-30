// Checks "Talk to someone now" with made-up people. Nobody is rung and nothing leaves this script.
// Run: node tools/talk/test.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import site, { LiveCallDesk } from '../../worker/index.js';
import { pagePath, readDeal, iceServers, agreeWords, sameAddress } from '../../worker/live-call.js';

// ---- stand-ins for what Cloudflare provides
class Socket {
  constructor() { this.readyState = 1; this.got = []; }
  serializeAttachment(a) { this.a = JSON.parse(JSON.stringify(a)); } deserializeAttachment() { return this.a ? { ...this.a } : null; }
  send(m) { if (this.readyState !== 1) throw new Error('closed'); this.got.push(JSON.parse(m)); }
  close() { this.readyState = 3; }
  last(t) { return this.got.filter((m) => m.t === t).at(-1); }
}
let made = null;
globalThis.WebSocketPair = class { constructor() { this[0] = new Socket(); this[1] = made = new Socket(); } };
const RealResponse = Response;
globalThis.Response = class extends RealResponse { constructor(b, o = {}) { super(b, o.status === 101 ? { ...o, status: 200 } : o); if (o.webSocket) { this.webSocket = o.webSocket; Object.defineProperty(this, 'status', { value: 101 }); } } };
const world = (env = {}) => {
  const db = new DatabaseSync(':memory:'), sockets = []; let alarm = null;
  const ctx = { storage: { sql: { exec: (q, ...p) => { const s = db.prepare(q); const rows = /^\s*(SELECT|DELETE.*RETURNING)/is.test(q) ? s.all(...p).map((r) => ({ ...r })) : (s.run(...p), []); return { toArray: () => rows }; } }, getAlarm: async () => alarm, setAlarm: async (t) => { alarm = t; } },
    acceptWebSocket: (ws) => sockets.push(ws), getWebSockets: () => sockets, getWebSocketAutoResponseTimestamp: (ws) => ws.beat || null };
  const e = { STUDIO_KEY: 'k', ASSETS: { fetch: async () => new Response('no', { status: 404 }) }, ...env }, desk = new LiveCallDesk(ctx, e);
  e.TALK = { idFromName: (n) => n, get: () => ({ fetch: (r, o) => desk.fetch(r instanceof Request ? r : new Request(r, o)) }) };
  return { env: e, desk, db };
};
const go = (w, path, o = {}, host = 'https://flowxel.com') => site.fetch(new Request(host + path, o), w.env, {});
const K = { Authorization: 'Bearer k' }, WS = { Upgrade: 'websocket', Origin: 'https://flowxel.com' };
const say = (w, s, m) => w.desk.webSocketMessage(s, JSON.stringify(m));
const openDesk = async (w, name) => { const { ticket } = await (await go(w, '/api/talk/ticket', { method: 'POST', headers: K })).json(); const r = await go(w, `/api/talk/desk?ticket=${ticket}&name=${name}`, { headers: WS }); assert.equal(r.status, 101); const s = made; await say(w, s, { t: 'free', on: true }); return s; };
const visitor = async (w, more = {}) => { const r = await go(w, '/api/talk/join', { headers: { ...WS, ...more } }); assert.equal(r.status, 101); return made; };
const SAM = { t: 'join', name: 'Sam <b>', phone: '0491 570 156', work: 'Plumber', source: 'facebook' };
const status = async (w) => (await go(w, '/api/talk')).json();

// ---- who may open the desk
{
  const w = world();
  assert.deepEqual(await status(w), { open: false, busy: false });
  assert.equal((await go(w, '/api/talk/ticket', { method: 'POST' })).status, 401);
  assert.equal((await go(w, '/api/talk/ticket', { method: 'POST', headers: { Authorization: 'Bearer x' } })).status, 401);
  assert.equal((await go(w, '/api/talk/ticket', { headers: K })).status, 405);
  assert.equal((await go(w, '/api/talk/desk?ticket=nope', { headers: WS })).status, 403);
  const { ticket } = await (await go(w, '/api/talk/ticket', { method: 'POST', headers: K })).json();
  assert.equal((await go(w, '/api/talk/desk?ticket=' + ticket, { headers: { ...WS, Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await go(w, '/api/talk/desk?ticket=' + ticket)).status, 426);
  assert.equal((await go(w, '/api/talk/desk?ticket=' + ticket, { headers: WS })).status, 101);
  assert.equal((await go(w, '/api/talk/desk?ticket=' + ticket, { headers: WS })).status, 403);   // one use
  const late = (await (await go(w, '/api/talk/ticket', { method: 'POST', headers: K })).json()).ticket; w.db.exec('UPDATE kept SET till = 1');
  assert.equal((await go(w, '/api/talk/desk?ticket=' + late, { headers: WS })).status, 403);     // out of time
  assert.equal((await go(w, '/api/talk/join', { headers: { Upgrade: 'websocket' } })).status, 403);
  assert.equal((await go(w, '/api/talk/other')).status, 404);
  assert.equal((await go({ env: { ...w.env, TALK: undefined } }, '/api/talk')).status, 200);     // a copy without the desk says closed
  assert.equal((await go({ env: { ...w.env, TALK_OPEN: '1' } }, '/api/talk/ticket', { method: 'POST' })).status, 200);
}
const live = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');
assert(live.indexOf('TALK_OPEN') > live.indexOf('"previews"'), 'TALK_OPEN is for previews only');

// ---- a whole call
{
  const w = world(), early = await visitor(w);
  await say(w, early, SAM); assert(early.last('nobody'));
  const a = await openDesk(w, 'Evan'), b = await openDesk(w, 'Stefan'), g = await visitor(w);
  assert.deepEqual(await status(w), { open: true, busy: false });
  await say(w, g, { ...SAM, phone: '12' }); assert.equal(g.last('no').field, 'phone');
  await say(w, g, { ...SAM, name: ' ' }); assert.equal(g.last('no').field, 'name');
  await say(w, g, SAM); assert(g.last('queued'));
  const [row] = a.last('waiting').list; assert.deepEqual([row.name, row.phone, b.last('waiting').list.length], ['Sam b', '0491 570 156', 1]);
  await say(w, g, { t: 'agree', id: 'x', name: 'Sam Tester' }); await say(w, g, { t: 'sig', n: 'x', d: {} }); assert(!a.last('sig'));   // not in a call yet
  await say(w, a, { t: 'take', id: row.id }); await say(w, b, { t: 'take', id: row.id });
  assert(a.last('matched') && g.last('matched') && b.last('taken') && !b.last('matched'));
  assert.equal(a.last('matched').n, g.last('matched').n); assert(!JSON.stringify(g.last('matched')).includes('0491'));
  await say(w, a, { t: 'sig', n: 'n', d: { s: 1 } }); assert.deepEqual(g.last('sig').d, { s: 1 }); assert(!b.last('sig'));

  // what can be shown
  for (const path of ['/studio/', '//evil.example', 'https://evil.example/', '/api/talk', '/x/../studio']) { a.got = []; await say(w, a, { t: 'show', kind: 'page', path }); assert(a.last('bad-page'), path); }
  await say(w, a, { t: 'show', kind: 'page', path: '/pricing' }); assert.equal(g.last('show').show.path, '/pricing');

  // agreeing: only to what is on the screen, and only once
  const deal = { site: 'page', plan: 'sms', siteName: 'Website', planName: 'Hosting', today: 107800, month: 8800, tax: 'GST' };
  await say(w, a, { t: 'show', kind: 'deal', deal }); const first = g.last('show').show;
  await say(w, a, { t: 'show', kind: 'deal', deal: { ...deal, today: 50000 } }); const now = g.last('show').show;
  await say(w, g, { t: 'agree', id: first.id, name: 'Sam Tester' }); assert(!g.last('agreed'));   // the offer changed under them
  await say(w, b, { t: 'show', kind: 'deal', deal }); assert.equal(g.last('show').show.id, now.id);    // another desk can't change it
  await say(w, g, { t: 'agree', id: now.id, name: 'Sam Tester' }); assert.match(a.last('agreed').agreed.words, /\$500 is due today, including GST, then \$88 a month/);
  await say(w, g, { t: 'agree', id: now.id, name: 'Someone Else' }); assert.equal(g.last('agreed').agreed.name, 'Sam Tester');   // the answer is repeated, not changed
  await say(w, a, { t: 'show', kind: 'deal', deal: { ...deal, today: 60000 } }); await say(w, g, { t: 'agree', id: g.last('show').show.id, name: 'Sam Tester' });   // a new offer needs a new yes, and both are kept
  assert.equal(g.last('agreed').agreed.deal.today, 60000); assert.equal(g.last('agreed').agreed.earlier[0].deal.today, 50000);

  // dropping out and coming back
  const id = row.id; g.close(); w.desk.webSocketClose(g); assert(a.last('dropped'));
  const wrong = await visitor(w); await say(w, wrong, { ...SAM, name: '', again: 'A'.repeat(22) }); assert(wrong.last('ended') && !wrong.last('ended').agreed);
  const g2 = await visitor(w); a.got = []; await say(w, g2, { t: 'join', again: id }); assert.equal(g2.last('matched').agreed.deal.today, 60000); assert.equal(a.last('matched').agreed.name, 'Sam Tester');
  a.close(); w.desk.webSocketClose(a); assert(g2.last('dropped'));
  const a2 = await openDesk(w, 'Evan'); await say(w, a2, { t: 'again', call: id }); assert.equal(a2.last('matched').call, id);
  g2.close(); w.desk.webSocketClose(g2); a2.close(); w.desk.webSocketClose(a2);
  const a3 = await openDesk(w, 'Evan'); await say(w, a3, { t: 'again', call: id }); assert.equal(a3.last('dropped').guest.name, 'Sam b');
  await say(w, a3, { t: 'end' }); assert(a3.last('over'));
  const g3 = await visitor(w); await say(w, g3, { t: 'join', again: id }); assert(!g3.last('matched') && !g3.last('hold')); assert.equal(g3.last('ended').agreed.name, 'Sam Tester');   // finished calls can't be reopened

  // cleaning up: calls go after 90 days, agreements stay
  await say(w, g3, SAM); w.db.exec('UPDATE calls SET at = 1'); await w.desk.alarm();
  assert.deepEqual(w.db.prepare('SELECT agreed IS NOT NULL AS yes FROM calls').all().map((r) => r.yes), [1]);
}

// ---- people who vanish at awkward moments
{
  const held = [], letGo = () => held.splice(0).forEach((f) => f()); const w = world({ TURN_KEY_ID: 'id', TURN_KEY_TOKEN: 's' }), slow = () => new Promise((r) => { held.push(() => r(new Response('{}', { status: 500 }))); }), real = globalThis.fetch;
  globalThis.fetch = slow;
  const a = await openDesk(w, 'Evan'), g = await visitor(w); await say(w, g, SAM);
  const take = say(w, a, { t: 'take', id: a.last('waiting').list[0].id }); g.close(); w.desk.webSocketClose(g); letGo(); await take;
  assert(!a.last('matched')); assert.equal(a.last('dropped').guest.name, 'Sam b');   // so the desk has something to end
  await say(w, a, { t: 'end' }); assert.equal((await status(w)).open, true);
  const g2 = await visitor(w); await say(w, g2, SAM); const take2 = say(w, a, { t: 'take', id: a.last('waiting').list[0].id }); await say(w, g2, { t: 'leave' }); letGo(); await take2;
  assert(a.last('left') && !a.last('matched')); assert.equal((await status(w)).open, true);
  globalThis.fetch = async () => new Response('{}', { status: 500 });
  // End pressed while the desk was cut off, and the old connection still half open
  const g3 = await visitor(w); await say(w, g3, SAM); await say(w, a, { t: 'take', id: a.last('waiting').list[0].id }); const id = a.last('matched').call; assert.equal(a.last('matched').relay, false);
  const a2 = await openDesk(w, 'Evan'); await say(w, a2, { t: 'end', call: id }); assert(g3.last('ended') && a.readyState === 3);
  const g4 = await visitor(w); await say(w, g4, SAM); await say(w, a2, { t: 'take', id: a2.last('waiting').list[0].id });
  const a3 = await openDesk(w, 'Evan'); await say(w, a3, { t: 'again', call: a2.last('matched').call }); assert.deepEqual(await status(w), { open: false, busy: true });   // the old one isn't counted as a free desk
  await say(w, a3, { t: 'end' });
  // a page that vanished while ringing goes off the list by itself
  const g5 = await visitor(w); await say(w, g5, SAM); g5.a.since -= 61000; await w.desk.alarm(); assert.equal(a3.last('waiting').list.length, 0); assert(!a3.last('log').log[0].answered);
  globalThis.fetch = real;
}

// ---- limits
{
  const w = world(), a = await openDesk(w, 'Evan'), one = { 'CF-Connecting-IP': '203.0.113.5' };
  for (let i = 0; i < 3; i++) await visitor(w, one);
  assert.equal((await go(w, '/api/talk/join', { headers: { ...WS, ...one } })).status, 429);
  for (const s of w.desk.all('guest')) { s.ws.a.at -= 11000; }
  await visitor(w, one); assert.equal(w.desk.all('guest').length, 1);   // connections that never say anything are dropped
  assert.equal(sameAddress('2001:db8:1:2:3::4'), sameAddress('2001:db8:1:2:ffff:1:2:3')); assert.notEqual(sameAddress('2001:db8:1:2::1'), sameAddress('2001:db8:1:3::1')); assert.equal(sameAddress('203.0.113.5'), '203.0.113.5');
  const many = []; for (let i = 0; i < 11; i++) { const g = await visitor(w); await say(w, g, SAM); many.push(g); }
  assert(many[9].last('queued') && many[10].last('nobody'));
  await w.desk.webSocketMessage(many[0], 'x'.repeat(70000)); assert.equal(many[0].readyState, 3);
  await w.desk.webSocketMessage(many[1], 'not json'); await say(w, many[1], null); await say(w, many[1], []);
  a.a.at = 1; assert.deepEqual(await status(w), { open: false, busy: false });   // a desk that has gone quiet doesn't count
  a.beat = new Date(); assert.equal((await status(w)).open, true);
}

// ---- small parts
assert.equal(pagePath('https://flowxel.com/demo/x-y/'), '/demo/x-y/'); assert.equal(pagePath('/start/abc'), ''); assert.equal(pagePath('/./studio/'), ''); assert.equal(pagePath('/Studio'), ''); assert.equal(pagePath('/%73tudio/'), '');
assert.equal(readDeal({ site: 'page', plan: 'sms', siteName: 'a', planName: 'b', today: -1, month: 1 }), null); assert.equal(readDeal(null), null);
assert.match(agreeWords({ site: 'none', siteName: 'My website is already paid for', planName: 'Hosting', today: 5500, month: 5500, tax: 'GST' }), /: the Hosting monthly plan, for a website I already have\. \$55 is due/);
assert.match(agreeWords({ siteName: 'A', planName: 'B', today: 123450, month: 5500, tax: '' }), /\$1,234\.50 is due today, then \$55 a month/);
{
  const own = await iceServers({ TURN_URLS: 'turn:relay.example:3478', TURN_SECRET: 's' }, 'desk'); assert.equal(own.relay, true); assert.match(own.list[1].username, /^\d+:desk$/);
  const { createHmac } = await import('node:crypto'); assert.equal(own.list[1].credential, createHmac('sha1', 's').update(own.list[1].username).digest('base64'));
  let asked = null; globalThis.fetch = async (u, o) => { asked = [u, o]; return new Response(JSON.stringify({ iceServers: [{ urls: ['stun:x'] }, { urls: ['turn:x'], username: 'u', credential: 'c' }] }), { status: 201 }); };
  const cf = await iceServers({ TURN_KEY_ID: 'id', TURN_KEY_TOKEN: 'secret' }, 'desk'); assert(cf.relay && cf.list.length === 2 && !JSON.stringify(cf).includes('secret')); assert.match(asked[0], /^https:\/\/rtc\.live\.cloudflare\.com\/v1\/turn\/keys\/id\//);
  globalThis.fetch = async () => { throw new Error('down'); }; assert.equal((await iceServers({ TURN_KEY_ID: 'id', TURN_KEY_TOKEN: 'secret' }, 'desk')).relay, false);   // still tries a direct call
}
console.log('Talk to someone now: all checks passed');
