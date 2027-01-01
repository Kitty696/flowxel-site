// The sales desk: who is waiting, the call, and what the customer sees. See worker/live-call.js.
import { openCall, connect, clock } from '../rtc.js';

const $ = (id) => document.getElementById(id);
const ENQUIRY = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-enquiry';
const LS = { key: 'fx.studio.key', me: 'fx.studio.me' };   // the same key and name Demo Studio keeps in this browser
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids); return e; };
const money = (c) => '$' + (c / 100).toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');

let link = null, peer = null, tracks = {}, free = false, call = null, waiting = [], started = 0, tick = 0, theirCam = false, wanted = false, tries = 0, last = null, wake = null, ringer = null, taking = false, dropped = false, ending = '', demo = '', unsaved = false, mine = false;

// ---- opening the desk
const sign = $('sign').elements;
sign.name.value = localStorage.getItem(LS.me) || ''; sign.key.value = localStorage.getItem(LS.key) || '';
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) $('keyRow').hidden = true;   // a copy on your own computer needs no key
$('sign').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = sign.name.value.trim();
  if (!name) { $('signMsg').textContent = 'Type your first name.'; sign.name.focus(); return; }
  localStorage.setItem(LS.me, name); $('signMsg').textContent = '';
  wanted = true;
  if (await open()) { if (sign.key.value.trim()) localStorage.setItem(LS.key, sign.key.value.trim()); $('sign').hidden = true; $('desk').hidden = false; $('state').hidden = $('free').hidden = false; prices(); paint(); }
  else wanted = false;
});
// The page was reloaded in the middle of a call: go straight back to it.
const resume = sessionStorage.getItem('fx.talk.call');
if (resume && sign.name.value) setTimeout(async () => { if (await devices()) { free = sessionStorage.getItem('fx.talk.free') === '1'; sound(); $('sign').requestSubmit(); } });

async function open() {
  try {
    const r = await fetch('/api/talk/ticket', { method: 'POST', headers: { Authorization: 'Bearer ' + sign.key.value.trim() } });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { $('signMsg').textContent = "That key didn't work. Ask Evan for the current one."; return false; }
    if (!r.ok) throw new Error(j.error || r.status);
    if (link) link.close();
    link = connect('/api/talk/desk?' + new URLSearchParams({ ticket: j.ticket, name: sign.name.value.trim() }), {
      onOpen: () => { tries = 0; taking = false; warn(''); const old = call ? call.id : sessionStorage.getItem('fx.talk.call'); if (ending) { link.send({ t: 'end', call: ending }); ending = ''; } if (old) link.send({ t: 'again', call: old }); mine = unsaved; if (unsaved) saveScript(); link.send({ t: 'free', on: free }); paint(); }, onMessage: hear, onClose: again });
    return true;
  } catch (x) { $('signMsg').textContent = "The desk couldn't open. Check your connection and try again."; return false; }
}
function again() {
  if (!wanted) return;
  paint(); warn("Lost the connection to flowxel.com. Trying again. New callers can't get through until it's back.");
  setTimeout(async () => { if (wanted && !(link && link.live) && !(await open())) again(); }, Math.min(15000, 1000 * 2 ** tries++));
}
let relayWarn = '';
function warn(t) { const x = t || relayWarn; $('warnText').textContent = x; $('warn').hidden = !x; }

// ---- taking calls or not
$('free').onclick = async () => {
  if (free) { setFree(false); link.send({ t: 'free', on: false }); quiet(); if (!call) shut(); return paint(); }
  if (!(await devices())) return;
  sound(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  setFree(true); link.send({ t: 'free', on: true }); awake(); paint(); list();
};
function setFree(on) { free = on; sessionStorage.setItem('fx.talk.free', on ? '1' : ''); }
async function devices() {
  if (tracks.audio && tracks.audio.readyState === 'live') return true;
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  for (const video of [{ width: { ideal: 1280 }, height: { ideal: 720 } }, false]) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio, video });
      tracks.audio = s.getAudioTracks()[0]; tracks.video = s.getVideoTracks()[0] || null;
      $('me').srcObject = s; relayWarn && warn(''); camButton(); return true;
    } catch (e) { /* no camera, or it's in use: carry on with sound only */ }
  }
  warn('This browser is blocking your microphone. Allow it for this page, then press Start taking calls again.');
  return false;
}
function shut() { for (const k of Object.keys(tracks)) if (tracks[k]) tracks[k].stop(); tracks = {}; $('me').srcObject = null; if (wake) { wake.release().catch(() => {}); wake = null; } }
async function awake() { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && free) awake(); });
window.addEventListener('beforeunload', (e) => { if (call) e.preventDefault(); });

function paint() {
  const live = link && link.live, on = live && free;
  $('dot').classList.toggle('on', !!on);
  $('stateText').textContent = !live ? 'Not connected' : call ? 'On a call' : free ? 'Taking calls' : 'Not taking calls';
  $('free').textContent = free ? 'Stop taking calls' : 'Start taking calls'; $('free').classList.toggle('plain', free);
  $('queue').hidden = !!call; $('call').hidden = !call;
  for (const b of [...$('shows').children, $('dealGo'), $('other').querySelector('button')]) b.disabled = !call || !live;
  document.title = call ? 'On a call | Flowxel' : waiting.length && free ? `(${waiting.length}) Someone's waiting | Flowxel` : 'Sales desk | Flowxel';
}

// ---- ringing
let audio = null;
function sound() {
  if (!audio && window.AudioContext) { audio = new AudioContext(); audio.onstatechange = () => { if (!waiting.length) list(); }; }
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
}
// Browsers keep a page silent until something on it is pressed, so after a reload the first press turns the ringing back on.
for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, () => { if (free) sound(); });
function beep() {
  if (!audio || audio.state !== 'running') return;
  for (const [at, hz] of [[0, 660], [.18, 880], [.5, 660], [.68, 880]]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .16);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .17);
  }
}
function quiet() { clearInterval(ringer); ringer = null; }
function list() {
  const box = $('list'); box.replaceChildren();
  if (!waiting.length) box.append(el('p', { className: 'fine', textContent: free ? (audio && audio.state === 'running' ? "Nobody yet. Keep this page open and you'll hear it ring." : 'Nobody yet. Press anywhere on this page so it can ring out loud.') : 'Press Start taking calls so the button shows on the website.' }));
  for (const g of waiting) {
    const b = el('button', { className: 'btn', type: 'button', textContent: 'Answer' });
    b.onclick = async () => { b.disabled = true; sound(); if (!(await devices())) { b.disabled = false; return; } taking = true; quiet(); link.send({ t: 'take', id: g.id }); };
    box.append(el('div', { className: 'caller' }, el('b', { textContent: g.name }), el('span', { textContent: [g.work, g.phone].filter(Boolean).join(', ') }), g.source ? el('span', { className: 'fine', textContent: 'Came from: ' + g.source }) : '', b));
  }
  const ring = free && !call && !taking && waiting.length > 0;
  if (ring && !ringer) { beep(); ringer = setInterval(beep, 2200); tell(waiting[0]); }
  if (!ring) quiet();
  paint();
}
function tell(g) {
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const n = new Notification(`${g.name} wants to talk now`, { body: g.work || 'Press to open the desk', tag: 'talk', requireInteraction: true }); n.onclick = () => { window.focus(); n.close(); }; } catch (e) {}
}

// ---- messages
function hear(m) {
  if (m.t === 'hello') {
    if (!mine && document.activeElement !== $('script')) $('script').value = m.script;   // what was typed while cut off wins
    mine = false;
    log(m.log);
    relayWarn = m.relay ? '' : 'No relay is set up yet. Calls to some mobile networks will not connect, and a caller could work out your internet address. Fine for testing, not for ads.';
    return warn('');
  }
  if (m.t === 'waiting') { waiting = m.list; return list(); }
  if (m.t === 'taken') { taking = false; return list(); }
  if (m.t === 'log') return log(m.log);
  if (m.t === 'saved') { $('scriptMsg').textContent = 'Saved'; return; }
  if (m.t === 'matched') return talk(m);
  if (m.t === 'sig' && peer) return peer.signal(m);
  if (m.t === 'cam') { theirCam = m.on; return face(); }
  if (m.t === 'show') { $('showMsg').textContent = ''; return preview(m.show); }
  if (m.t === 'bad-page') { $('showMsg').textContent = 'Only public flowxel.com pages can be shown.'; return; }
  if (m.t === 'agreed') return agreed(m.agreed);
  if (m.t === 'dropped') {
    taking = false;
    if (m.call && !call) { begin(m); if (m.agreed) agreed(m.agreed); preview(m.show); list(); }
    dropped = true; return face();
  }
  if (m.t === 'left' || m.t === 'over') return done(m.t === 'left');
}

// ---- the call
// Puts the caller on screen. After a reload this can come before they are back.
function begin(m) {
  const first = !call;
  call = { id: m.call, ...m.guest, agreed: m.agreed };
  sessionStorage.setItem('fx.talk.call', m.call);
  if (!first) return;
  demo = ''; $('other').elements.path.value = '';   // nothing carries over from the last customer
  started = Math.min(Date.now(), m.since || Date.now()); clearInterval(tick); tick = setInterval(() => { $('time').textContent = clock((Date.now() - started) / 1000); }, 1000);
  $('after').hidden = true; $('dealDone').hidden = true;
  $('who').textContent = call.name;
  $('details').replaceChildren(call.work ? call.work + ', ' : '', el('a', { href: 'tel:' + call.phone.replace(/[^+\d]/g, ''), textContent: call.phone }), call.source ? `. Came from: ${call.source}` : '');
}
function talk(m) {
  taking = theirCam = dropped = false;
  begin(m);
  if (peer) peer.close();
  peer = openCall({ ice: m.ice, relayOnly: m.relay, desk: true, n: m.n, tracks, send: (x) => link.send(x),
    onStream: (s) => { const v = $('them'); if (v.srcObject !== s) v.srcObject = s; v.play().catch(() => {}); }, onState: (s) => { face(); if (/failed|disconnected/.test(s)) link.check(); } });
  link.send({ t: 'cam', on: !!tracks.video });
  if (m.agreed) agreed(m.agreed);
  if (!m.relay && !relayWarn) warn("The relay isn't answering, so this call is going direct. The caller could work out your internet address, and some mobile networks won't connect.");
  preview(m.show); face(); list();
}
function face() {
  const s = peer ? peer.pc.connectionState : 'closed', off = $('themOff');
  off.hidden = s === 'connected' && theirCam;
  off.textContent = dropped && s !== 'connected' ? "They dropped out. Waiting for them to come back. If they don't, end the call and ring them." : s === 'connected' ? 'Connected. Their camera is off.' : s === 'failed' ? "Can't get through to their device. Ring them on the number below." : s === 'disconnected' ? 'Their connection is patchy. Hang on…' : 'Connecting…';
}
$('mute').onclick = () => { const on = tracks.audio.enabled = !tracks.audio.enabled; $('mute').textContent = on ? 'Mute' : 'Unmute'; $('mute').setAttribute('aria-pressed', String(!on)); };
function camButton() { const on = !!tracks.video; $('cam').textContent = on ? 'Camera off' : 'Camera on'; $('cam').setAttribute('aria-pressed', String(!on)); }
$('cam').onclick = async () => {
  $('cam').disabled = true;
  try {
    if (tracks.video) { tracks.video.stop(); if (peer) await peer.setTrack('video', null); tracks.video = null; }
    else { const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } }); if (!call && !free) { s.getTracks().forEach((t) => t.stop()); $('cam').disabled = false; return; } tracks.video = s.getVideoTracks()[0]; $('me').srcObject = s; if (peer) await peer.setTrack('video', tracks.video); }
  } catch (e) { warn("Your camera couldn't be turned on. Close other apps using it and try again."); }
  camButton(); link.send({ t: 'cam', on: !!tracks.video }); $('cam').disabled = false;
};
// Hangs up here straight away, even if we're cut off from flowxel.com, and tells the other side as soon as we can.
$('end').onclick = () => { if (!call) return; if (link.live) link.send({ t: 'end', call: call.id }); else ending = call.id; done(false); };

function done(theyLeft) {
  sessionStorage.removeItem('fx.talk.call'); taking = false;
  if (!call) return list();
  last = { ...call, secs: Math.round((Date.now() - started) / 1000) }; call = null; dropped = false; warn('');
  if (peer) { peer.close(); peer = null; } clearInterval(tick); $('them').srcObject = null;
  if (tracks.audio) { tracks.audio.enabled = true; $('mute').textContent = 'Mute'; $('mute').setAttribute('aria-pressed', 'false'); }
  $('afterText').textContent = `${last.name}, ${last.phone}. ${theyLeft ? 'They hung up' : 'You ended it'} after ${clock(last.secs)}.`;
  $('afterNote').value = ''; $('afterMsg').textContent = ''; $('saveLead').disabled = false; $('after').hidden = false;
  if (!free) shut();
  preview(null); list();
}
// Nothing goes to the enquiries inbox until this is pressed.
$('saveLead').onclick = async () => {
  $('saveLead').disabled = true; $('afterMsg').textContent = 'Sending…';
  const notes = [`Video call with ${sign.name.value.trim()} from flowxel.com/talk, ${clock(last.secs)} long.`, last.agreed && `Agreed as ${last.agreed.name}: ${last.agreed.words}`, last.source && 'Came from: ' + last.source, $('afterNote').value.trim() && 'Note: ' + $('afterNote').value.trim()].filter(Boolean).join('\n');
  try {
    const r = await fetch(ENQUIRY, { method: 'POST', body: new URLSearchParams({ name: last.name, phone: last.phone, business: last.work || 'Not given', town: 'Not given', trade: last.work || 'Not given', website: '', notes, page: location.origin + '/talk/' }) });
    if (!r.ok) throw new Error(r.status);
    $('after').hidden = true;
  } catch (e) { $('saveLead').disabled = false; $('afterMsg').textContent = 'That did not send. Try again, or copy their number from the list of calls.'; }
};
$('skipLead').onclick = () => { $('after').hidden = true; };

// ---- what the customer sees
$('shows').addEventListener('click', (e) => {
  const v = e.target.dataset && e.target.dataset.show; if (!v || !call) return;
  link.send(v === 'none' ? { t: 'show', kind: 'none' } : { t: 'show', kind: 'page', path: v });
});
$('other').addEventListener('submit', (e) => { e.preventDefault(); if (!call) return; const v = e.target.elements.path.value.trim().replace(/^(https?:\/\/)?(www\.)?flowxel\.com/i, '').split(/[?#]/)[0]; $('showMsg').textContent = ''; link.send({ t: 'show', kind: 'page', path: v }); });
let seen = '';
function preview(s) {
  const box = $('see'), kind = s ? s.kind : 'none', id = JSON.stringify(s), theirs = kind === 'page' && s.path.match(/^\/demo\/([a-z0-9][a-z0-9-]{0,79})\/?/);
  if (theirs) demo = theirs[1];   // the payment is matched to the demo they were shown on this call
  for (const b of $('shows').children) b.setAttribute('aria-pressed', String(kind === 'none' ? b.dataset.show === 'none' : kind === 'page' && b.dataset.show === s.path));
  if (id === seen && box.children.length) return; seen = id;
  if (kind === 'page') box.replaceChildren(el('iframe', { src: s.path, title: 'What the customer sees' }));
  else box.replaceChildren(el('p', { textContent: kind === 'deal' ? 'The agreement: ' + s.words : call ? 'They see your camera full screen.' : 'Start a call, then pick what they see.' }));
}

// ---- agree and pay. The choices and prices are read from the payment page, so there is only one place to change them
let pay = null;
async function prices() {
  try {
    const html = await (await fetch('/pay')).text(), page = new DOMParser().parseFromString(html, 'text/html'), cents = (t) => Math.round(parseFloat(t.replace(/[^\d.]/g, '')) * 100);
    const read = (n) => [...page.querySelectorAll(`#pay input[name="${n}"]`)].map((i) => ({ v: i.value, name: i.parentNode.querySelector('span').textContent.trim(), cents: cents(i.parentNode.querySelector('b').textContent) }));
    pay = { site: read('site'), plan: read('plan'), gst: /Includes \$[\d,.]+ GST/.test(page.querySelector('[data-pay-then]').textContent) };
    if (!pay.site.length || !pay.plan.length || [...pay.site, ...pay.plan].some((x) => !Number.isFinite(x.cents))) throw new Error('changed');
    for (const k of ['site', 'plan']) $(k === 'site' ? 'dealSite' : 'dealPlan').replaceChildren(...pay[k].map((x) => el('option', { value: x.v, textContent: `${x.name}, ${money(x.cents)}` })));
    total();
  } catch (e) { pay = null; $('dealBox').querySelector('.pair').hidden = true; $('dealGo').hidden = true; $('dealFine').textContent = "The prices couldn't be read from the payment page, so the agreement is switched off. Send them to flowxel.com/pay instead."; }
}
const chosen = () => { const site = pay.site.find((x) => x.v === $('dealSite').value), plan = pay.plan.find((x) => x.v === $('dealPlan').value), today = site.cents + plan.cents; return { site: site.v, plan: plan.v, siteName: site.name, planName: plan.name, today, month: plan.cents, tax: pay.gst ? 'GST' : '' }; };
function total() { const d = chosen(); $('dealTotal').textContent = `${money(d.today)} today, then ${money(d.month)} a month`; }
$('dealSite').onchange = $('dealPlan').onchange = total;
$('dealGo').onclick = () => {
  if (!call || !pay) return;
  link.send({ t: 'show', kind: 'deal', deal: { ...chosen(), demo } });
};
function agreed(a) { if (call) call.agreed = a; $('dealDone').textContent = `${a.name} agreed at ${new Date(a.at).toLocaleTimeString('en-AU', { timeStyle: 'short' })}. They have a button to pay. Check Stripe before you say it's paid.`; $('dealDone').hidden = false; }

// ---- script and recent calls
let typing = 0;
$('script').addEventListener('input', () => { clearTimeout(typing); $('scriptMsg').textContent = ''; typing = setTimeout(saveScript, 900); });
function saveScript() { unsaved = !(link && link.live); if (unsaved) $('scriptMsg').textContent = 'Not saved yet. It will be when the connection is back.'; else link.send({ t: 'script', text: $('script').value }); }
function log(rows) {
  const box = $('log'); box.replaceChildren();
  if (!rows.length) box.append(el('li', { textContent: 'No calls yet.' }));
  for (const c of rows) box.append(el('li', {}, el('b', { textContent: c.name + (c.work ? ', ' + c.work : '') }), el('span', { textContent: `${new Date(c.at).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}, ${c.phone}` }),
    c.answered ? el('span', { textContent: c.on ? `On now with ${c.rep}` : `${c.rep}, ${clock(c.secs)}` }) : el('span', { className: 'miss', textContent: 'Not answered. Ring them back' }), c.agreed ? el('span', { className: 'yes', textContent: `Agreed: ${c.agreed.words}` }) : '', c.source ? el('span', { className: 'fine', textContent: 'Came from: ' + c.source }) : ''));
}
