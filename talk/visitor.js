// The visitor's side of "Talk to someone now". See worker/live-call.js for how the two sides meet.
import { openCall, connect, clock } from './rtc.js';

const $ = (id) => document.getElementById(id);
const ENQUIRY = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-enquiry';   // the same place the home page's form goes
const RING_SECS = 45, REJOIN_SECS = 25;
const panels = ['checking', 'join', 'ringing', 'mic', 'back', 'done'];
let link = null, peer = null, tracks = {}, stream = null, me = null, call = '', state = 'idle', ringTimer = 0, holdTimer = 0, tick = 0, started = 0, agreed = null, sending = false, wake = null, shownId = '', repOn = true;

function panel(name) {
  for (const p of panels) $(p).hidden = p !== name;
  $('page').hidden = false; $('call').hidden = true;
}

// Which ad they came from, so we can see which ads turn into calls. Advertising tags only.
const source = (() => {
  const q = new URLSearchParams(location.search), out = [];
  for (const k of ['utm_source', 'utm_campaign', 'utm_content']) if (q.get(k)) out.push(q.get(k));
  if (!out.length) for (const [k, v] of [['fbclid', 'Meta ad or post'], ['gclid', 'Google ad'], ['oppref', 'ChatGPT ad']]) if (q.get(k)) out.push(v);
  return out.join(' / ').slice(0, 140);
})();

// ---- is anyone there?
// 'idle' is before any call. After a call that didn't work the page stays put, so the form never changes under someone's hands.
async function look() {
  if (state !== 'idle' || sending) return;
  let s = { open: false, busy: false };
  try { s = await (await fetch('/api/talk', { cache: 'no-store' })).json(); } catch (e) {}
  if (state !== 'idle' || sending) return;
  const b = $('back').elements, typing = !$('back').hidden && (b.name.value || b.phone.value || $('back').contains(document.activeElement));
  $('head').textContent = s.open ? 'Talk to someone about your website now.' : 'Talk to us about your website.';
  $('lead').textContent = s.open ? "No calendar and no waiting for a call back. Press the button and you're talking to a person at Flowxel, right here in this page." : 'Speak to a person at Flowxel about what your business needs and what it costs.';
  if (s.open) { if (!typing) panel('join'); }
  else if ($('join').hidden || !document.activeElement || !document.activeElement.closest('#join')) callBack(s.busy ? 'Everyone is on a call' : "Nobody's at the desk right now");
}
setInterval(() => { if (!document.hidden) look(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { look(); if (state === 'in') stayAwake(); } });

function callBack(head, msg, tried) {
  if (tried) state = 'tried';
  $('againGo').hidden = !tried; owed();
  $('backHead').textContent = head;
  $('backMsg').firstChild.textContent = (msg ? msg + ' ' : '') + "Leave your number and we'll ring you, or ring us on ";
  const b = $('back').elements;
  if (me) for (const k of ['name', 'phone', 'work']) if (!b[k].value) b[k].value = me[k];
  panel('back');
}

$('againGo').onclick = () => { state = 'idle'; panel('checking'); look(); };

// ---- starting
$('join').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state !== 'idle') return;
  const f = $('join').elements;
  me = { name: f.name.value.trim(), phone: f.phone.value.trim(), work: f.work.value.trim() };
  f.name.classList.remove('err'); f.phone.classList.remove('err'); $('joinMsg').textContent = '';
  if (!me.name) return wrong('name', 'Type your first name.');
  if (me.phone.replace(/\D/g, '').length < 8) return wrong('phone', 'Type your phone number.');
  state = 'asking'; $('go').disabled = true; $('go').textContent = 'Allow your microphone…';
  const ok = await microphone();
  $('go').disabled = false; $('go').textContent = 'Talk to someone now';
  if (!ok) { state = 'mic'; return; }
  ring();
});
function wrong(k, text) { const i = $('join').elements[k]; $('joinMsg').textContent = text; i.classList.add('err'); i.focus(); }

async function microphone() {
  if (tracks.audio && tracks.audio.readyState === 'live') return true;
  if (!navigator.mediaDevices || !window.RTCPeerConnection) return noMic('app');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    tracks.audio = stream.getAudioTracks()[0];
    return true;
  } catch (e) { return noMic(e && e.name === 'NotFoundError' ? 'none' : inApp() ? 'app' : 'blocked'); }
}
// Pages opened inside Instagram or Facebook often can't use the microphone at all.
const inApp = () => /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Line\//i.test(navigator.userAgent);
function noMic(why) {
  const iphone = /iPhone|iPad/.test(navigator.userAgent);
  $('micMsg').textContent = {
    app: `The app you came from may not let this page use your microphone. ${iphone ? 'Tap the three dots, then "Open in external browser".' : 'Tap the three dots, then "Open in Chrome" or "Open in browser".'} Or ring us.`,
    none: "This device doesn't seem to have a microphone. Ring us instead, or open this page on your phone.",
    blocked: 'Your browser is blocking the microphone for this page. Allow it in the browser\'s settings for this site and try again, or ring us.',
  }[why];
  panel('mic'); return false;
}
$('retry').onclick = () => { state = 'idle'; panel('join'); $('join').requestSubmit(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Copied. Paste it into your browser'; } catch (e) { $('copy').textContent = 'flowxel.com/talk'; } };

function ring() {
  state = 'ringing'; panel('ringing'); stayAwake();
  open(() => link.send({ t: 'join', ...me, source }));
  clearTimeout(ringTimer);
  ringTimer = setTimeout(() => { if (state === 'ringing') { bye(); stop(); callBack("We couldn't get to you in time", 'Sorry about that.', true); } }, RING_SECS * 1000);
}
$('stopRing').onclick = () => { bye(); stop(); look(); };

function open(onOpen) {
  if (link) link.close();
  link = connect('/api/talk/join', { onOpen, onMessage: hear, onClose: lost });
}
function bye() { if (link) { link.send({ t: 'leave' }); link.close(); link = null; } }

function lost() {
  if (state === 'ringing' || state === 'joining') { stop(); return callBack("That call didn't go through", 'Something went wrong on the way.', true); }
  // In a call: sound may still be flowing, so come back quietly.
  if (state === 'in') setTimeout(() => { if (state === 'in') { hold(); open(() => link.send({ t: 'join', again: call })); } }, 1500);
}
function hold() {
  note('Reconnecting…');
  if (!holdTimer) holdTimer = setTimeout(() => { if (state === 'in' && !(peer && peer.pc.connectionState === 'connected')) { bye(); finish(true); } else { holdTimer = 0; } }, REJOIN_SECS * 1000);
}
const steady = () => { clearTimeout(holdTimer); holdTimer = 0; note(''); };

function hear(m) {
  if (m.t === 'no') { stop(); panel('join'); return wrong(m.field, m.field === 'phone' ? 'Check your phone number.' : 'Type your first name.'); }
  if (m.t === 'nobody') {
    if (state === 'in') { bye(); return finish(true); }
    stop(); return callBack('Someone else just got in first', 'Everyone is busy for a moment.', true);
  }
  if (m.t === 'matched') return talk(m);
  if (m.t === 'sig' && peer) return peer.signal(m);
  if (m.t === 'show') return show(m.show);
  if (m.t === 'cam') { repOn = m.on; return face(); }
  if (m.t === 'hold' || m.t === 'dropped') return peer && peer.pc.connectionState === 'connected' ? undefined : hold();
  if (m.t === 'agreed') { agreed = m.agreed; return dealDone(); }
  if (m.t === 'ended') { if (m.agreed) agreed = m.agreed; return finish(false); }
}

// ---- the call
function talk(m) {
  clearTimeout(ringTimer);
  const first = state !== 'in';
  state = 'in'; call = m.call; agreed = m.agreed;
  if (peer) peer.close();
  peer = openCall({ ice: m.ice, desk: false, n: m.n, tracks, send: (x) => link && link.send(x),
    onStream: (s) => { const v = $('repVideo'); if (v.srcObject !== s) v.srcObject = s; v.play().catch(() => note('Tap anywhere to hear the call')); },
    onState: (s) => { if (s === 'connected') { steady(); face(); } else if (s === 'failed') hold(); if (link && /failed|disconnected/.test(s)) link.check(); } });
  if (tracks.video) link.send({ t: 'cam', on: true });
  if (first) {
    started = Date.now(); clearInterval(tick); tick = setInterval(() => { $('time').textContent = clock((Date.now() - started) / 1000); }, 1000);
    $('page').hidden = true; $('call').hidden = false; repOn = true;
    $('repName').textContent = m.rep;
    $('helloHead').textContent = `Hi ${me.name}, you're through to ${m.rep}`;
    $('helloMsg').textContent = 'Connecting your call…';
    $('hello').hidden = false;
    $('end').focus({ preventScroll: true });
  }
  show(m.show); dealDone();
}
function face() {
  const up = peer && peer.pc.connectionState === 'connected';
  $('hello').hidden = !!(up && repOn);
  if (up) $('helloMsg').textContent = 'You can both hear each other. Their camera is off.';
}
document.addEventListener('click', () => { const v = $('repVideo'); if (state === 'in' && v.paused && v.srcObject) v.play().then(() => note('')).catch(() => {}); });

function note(t) { $('note').textContent = t; $('note').hidden = !t; }

$('mute').onclick = () => { const on = tracks.audio.enabled = !tracks.audio.enabled; $('mute').setAttribute('aria-pressed', String(!on)); $('mute').textContent = on ? 'Mute' : 'Unmute'; };
$('cam').onclick = async () => {
  $('cam').disabled = true;
  try {
    if (tracks.video) { tracks.video.stop(); await peer.setTrack('video', null); }
    else {
      const during = call, s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 720 }, facingMode: 'user' } });
      if (state !== 'in' || call !== during) { s.getTracks().forEach((t) => t.stop()); $('cam').disabled = false; return; }   // the call ended while they were being asked
      await peer.setTrack('video', s.getVideoTracks()[0]); $('myVideo').srcObject = s;
    }
  } catch (e) { note("Your camera couldn't be turned on"); setTimeout(() => note(''), 4000); }
  const on = !!tracks.video;
  $('mine').hidden = !on; $('cam').setAttribute('aria-pressed', String(on)); $('cam').textContent = on ? 'Camera off' : 'Camera on'; $('cam').disabled = false;
  if (link) link.send({ t: 'cam', on });
};
$('end').onclick = () => { bye(); finish(false); };

async function stayAwake() { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} }

function stop() {
  state = 'idle'; clearTimeout(ringTimer); clearTimeout(holdTimer); holdTimer = 0; clearInterval(tick);
  if (link) { link.close(); link = null; }
  if (peer) { peer.close(); peer = null; }
  for (const k of Object.keys(tracks)) { if (tracks[k]) tracks[k].stop(); } tracks = {}; call = '';
  $('mine').hidden = true; $('mute').textContent = 'Mute'; $('mute').setAttribute('aria-pressed', 'false'); $('cam').textContent = 'Camera on'; $('cam').setAttribute('aria-pressed', 'false');
  if (wake) { wake.release().catch(() => {}); wake = null; }
  note(''); show(null);
}
function finish(broke) {
  stop(); state = 'after';
  if (broke) return callBack('The call dropped out', 'Sorry about that.', true);
  $('doneHead').textContent = `Thanks for the chat${me ? ', ' + me.name : ''}`;
  $('doneMsg').textContent = 'If you think of anything else, ring 0473 953 853 or email team@flowxel.com.';
  owed(); panel('done'); $('doneHead').focus();
}

// ---- what they're being shown
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids); return e; };
const money = (c) => '$' + (c / 100).toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
let deal = null;
function show(s) {
  const box = $('shown'), on = !!s && s.kind !== 'none', id = JSON.stringify(s || null);
  if (id === shownId) return;
  shownId = id; deal = null;
  $('stage').classList.toggle('showing', on); $('stage').classList.toggle('signing', on && s.kind === 'deal'); box.hidden = !on; box.replaceChildren();
  if (!on) return;
  if (s.kind === 'page') { if (/^\/(?!\/)/.test(s.path)) box.append(el('iframe', { src: s.path, title: 'What Flowxel is showing you' })); return; }
  if (s.kind === 'deal') { deal = s; box.append(dealCard(s)); dealDone(); }
}
function dealCard({ id, deal: d, words }) {
  const row = (a, b) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }));
  const name = el('input', { className: 'in', id: 'signName', autocomplete: 'name', maxLength: 80 });
  const tickBox = el('input', { type: 'checkbox', id: 'signTick' }), msg = el('p', { className: 'msg' });
  msg.setAttribute('role', 'alert');
  const terms = el('a', { href: '/terms', target: '_blank', rel: 'noopener', textContent: 'Read the terms' });
  const go = el('button', { className: 'btn', type: 'button', id: 'signGo', textContent: 'Agree' });
  go.onclick = () => {
    if (name.value.trim().length < 2) { msg.textContent = 'Type your full name.'; name.focus(); return; }
    if (!tickBox.checked) { msg.textContent = 'Tick the box to agree.'; return; }
    msg.textContent = ''; go.disabled = true; link.send({ t: 'agree', id, name: name.value.trim() });
    setTimeout(() => { if (!(agreed && agreed.id === id)) { go.disabled = false; msg.textContent = 'That did not go through. Try again.'; } }, 6000);
  };
  return el('div', { className: 'deal' }, el('h2', { textContent: 'What you\'re agreeing to' }),
    el('dl', {}, d.site === 'none' ? '' : row('Website', d.siteName), row('Monthly plan', d.planName), row('Due today', money(d.today) + (d.tax ? ` including ${d.tax}` : '')), row('Then each month', money(d.month))),
    el('p', { className: 'words', textContent: words }), el('p', {}, terms, ' (opens in a new tab, and your call stays on).'),
    el('label', { className: 'f' }, 'Your full name', name), el('label', { className: 'tick' }, tickBox, el('span', { textContent: 'I agree to this, and I can agree on behalf of the business.' })), msg, go);
}
// Always built from what they agreed to, not from whatever is on the screen now.
function payAndKeep() {
  const d = agreed.deal, q = new URLSearchParams({ website: d.site, plan: d.plan }); if (d.demo) q.set('site', d.demo);
  const keep = el('button', { className: 'btn plain', type: 'button', textContent: 'Save a copy of what you agreed' }); keep.onclick = saveCopy;
  return [el('a', { className: 'btn pay', href: '/pay?' + q, target: '_blank', rel: 'noopener', textContent: 'Go to payment' }), keep];
}
// The call can end before they get to the payment button, so it is on the last page too.
function owed() { for (const box of document.querySelectorAll('.owed')) { box.hidden = !agreed; box.replaceChildren(...(agreed ? [el('p', { textContent: `You agreed to: ${agreed.deal.site === 'none' ? '' : agreed.deal.siteName + ', '}${agreed.deal.planName}. If you've paid already, there's nothing more to do.` }), ...payAndKeep()] : [])); } }
function dealDone() {
  if (!deal || !agreed || agreed.id !== deal.id) return;
  $('shown').replaceChildren(el('div', { className: 'deal' }, el('h2', { textContent: `Thanks, ${agreed.name}` }), el('p', { className: 'words', textContent: agreed.words }),
    el('p', { textContent: `Agreed ${new Date(agreed.at).toLocaleString('en-AU', { dateStyle: 'long', timeStyle: 'short' })}.` }),
    el('p', { textContent: 'Payment opens in a new tab and is handled by Stripe. Your call stays on, and we never see your card number.' }), ...payAndKeep()));
}
function saveCopy() {
  if (!agreed) return;
  const text = `Agreement with Flowxel (Floxel Pty Ltd, ABN 17 681 329 760)\n\n${agreed.words}\n\nAgreed by: ${agreed.name}\nWhen: ${new Date(agreed.at).toLocaleString('en-AU', { dateStyle: 'long', timeStyle: 'short' })}\nTerms: ${agreed.terms}\n\nQuestions: team@flowxel.com or 0473 953 853\n`;
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'Flowxel agreement.txt' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- nobody there: leave a number
$('back').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = $('back').elements, err = $('backErr'); err.textContent = ''; f.name.classList.remove('err'); f.phone.classList.remove('err');
  if (!f.name.value.trim()) { err.textContent = 'Type your first name.'; f.name.classList.add('err'); f.name.focus(); return; }
  if (f.phone.value.replace(/\D/g, '').length < 8) { err.textContent = 'Type your phone number.'; f.phone.classList.add('err'); f.phone.focus(); return; }
  sending = true; $('backGo').disabled = true; $('backGo').textContent = 'Sending…';
  const work = f.work.value.trim() || 'Not given';
  const body = new URLSearchParams({ name: f.name.value.trim(), phone: f.phone.value.trim(), business: work, town: 'Not given', trade: work, website: f.website.value,
    notes: `Asked to be rung back from the "Talk to someone now" page: ${$('backHead').textContent}.${source ? '\nCame from: ' + source : ''}`, page: location.origin + location.pathname });
  try {
    const r = await fetch(ENQUIRY, { method: 'POST', body, signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined });
    if (!r.ok) throw new Error(r.status);
    state = 'after'; $('doneHead').textContent = 'Got it'; $('doneMsg').textContent = "We'll ring you on " + f.phone.value.trim() + '.'; owed(); panel('done'); $('doneHead').focus();
    try { if (window.oaiq && !f.website.value) window.oaiq('measure', 'lead_created', { type: 'customer_action' }); } catch (x) {}
  } catch (x) { err.textContent = 'That did not send. Ring 0473 953 853 or email team@flowxel.com.'; }
  sending = false; $('backGo').disabled = false; $('backGo').textContent = 'Ring me back';
});

window.addEventListener('pagehide', () => { if (state === 'ringing') bye(); });
look();
