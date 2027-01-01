// The laptop side of the live demo. The Worker keeps the real copy; this screen asks for it about once a second.
// Anything pressed here happens on screen straight away and is sent after. With no internet it keeps going, and sends
// what it did, in order, when the internet is back. Every step has its own id, so sending it twice does nothing.
import { apply, stage, total, money, dayName, slotName, scope, dueToday, PRICES, SITES, PLANS, NOT_SOLD, TIMES } from './logic.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const SAVE = 'fx.live', KEY = 'fx.studio.key', RECENT = 'fx.studio.recent', PRACTICE = 'gumnut-ridge-plumbing-dubbo';
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const keep = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} };
const uid = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const clock = (at) => new Date(at).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
let toastT; const toast = (t) => { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), 3800); };

let live = null;      // { room, host, base: the Worker's copy, queue: steps not confirmed yet }
let tab = 'jobs', open = '', seen = new Set(), offline = false, timer = 0, sending = false, session = 0;

// What the screen shows: the Worker's copy plus anything still waiting to be sent.
const now = () => live.queue.reduce((s, a) => apply(s, a).state || s, live.base);
const store = () => keep(SAVE, live);

// ---- sound: a short two-note chime. Browsers only allow it after a click
let audio = null;
addEventListener('pointerdown', () => { try { audio = audio || new AudioContext(); audio.resume(); } catch (e) {} });
function chime() {
  if (!audio || audio.state !== 'running') return;
  [[660, 0], [880, .13]].forEach(([f, t]) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
    o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.18, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + .5); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + .55); });
}

// ---- talking to the Worker
async function call(path, body) {
  const head = { 'X-Host': live.host }; if (body) head['Content-Type'] = 'application/json';
  const r = await fetch('/api/live-demo/' + live.room + path, { method: body ? 'POST' : 'GET', headers: head, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(6000) });
  const j = await r.json(); return { status: r.status, j };
}
function setOffline(v) { if (offline !== v) { offline = v; $('#net').hidden = !v; if (!v) toast('Back online.'); } }
function take(state) { const before = now(); live.base = state; store(); changed(before); }

async function sync() {
  if (sending || !live) return;
  sending = true; clearTimeout(timer);
  const mine = session;
  try {
    while (live && live.queue.length) {
      const a = live.queue[0], { status, j } = await call('', a);
      if (mine !== session) return;
      if (status >= 500 || status === 429) throw new Error('later');
      if (status === 404) return gone();
      const before = now(); live.queue.shift(); if (j.state) live.base = j.state; store(); changed(before);
      if (!j.state) { toast(j.error || 'That did not go through.'); draw(); }
    }
    const { status, j } = await call('?rev=' + live.base.rev);
    if (mine !== session) return;
    if (status === 404) return gone();
    if (status >= 500) throw new Error('later');
    if (j.state && !live.queue.length) take(j.state);
    setOffline(false);
  } catch (e) { if (mine === session) setOffline(true); }
  finally { if (mine === session) { sending = false; clearTimeout(timer); timer = setTimeout(sync, document.hidden ? 4000 : offline ? 2500 : live && live.queue.length ? 50 : 1000); } }
}
function gone() { toast('That demo has finished. Start a new one.'); finish(); }
function act(a) {
  const step = { ...a, id: uid(), at: Date.now() }, before = now(), r = apply(before, step);
  if (r.error) { toast(r.error); return r; }
  live.queue.push(step); store(); changed(before); sync();
  return r;
}

// Something is different: say so, then redraw.
function changed(before) {
  const s = now();
  if (s.rev === before.rev && s.leads.length === before.leads.length) return;
  for (const l of s.leads) {
    const old = before.leads.find((x) => x.id === l.id);
    if (!old) { open = l.id; toast(`New enquiry from ${l.name}`); chime(); }
    else if (l.quote && l.quote.accepted && !(old.quote && old.quote.accepted)) { open = l.id; toast(`${l.name} accepted the quote`); chime(); }
    else if (l.slot && l.slot !== old.slot) { toast(`${l.name} is booked for ${slotName(l.slot)}`); chime(); }
    else if (l.texts.filter((t) => t.from === 'cust').length > old.texts.filter((t) => t.from === 'cust').length) { toast(`${l.name} sent a text`); chime(); }
  }
  if (s.pack.ok && !before.pack.ok) { toast('Package confirmed'); chime(); }
  draw();
}

// ---- drawing
const soon = (part) => (NOT_SOLD.includes(part) ? 'Not in a plan yet' : '');
function draw() {
  if (!live) return;
  const s = now();
  if (!s.leads.some((l) => l.id === open)) open = s.leads[0] ? s.leads[0].id : '';
  $('#empty').hidden = !!s.leads.length; $('#work').hidden = !s.leads.length;
  $('#count').hidden = !s.leads.length; $('#count').textContent = s.leads.length;
  drawList(s); drawJob(s); drawTexts(s); drawCal(s); drawPack(s);
}
function drawList(s) {
  $('#list').replaceChildren(...s.leads.map((l) => {
    const li = el('li'), b = el('button', stage(l) === 'New' ? 'new' : ''), h = el('b', '', l.name); b.type = 'button'; b.dataset.open = l.id;
    if (l.id === open) b.setAttribute('aria-current', 'true');
    if (!seen.has(l.id)) { seen.add(l.id); b.classList.add('in-now'); }
    h.append(el('time', '', clock(l.at))); b.append(h, el('span', '', l.job || 'Message from the website'), el('span', 'st' + (l.quote && l.quote.accepted ? ' good' : ''), stage(l) + (l.sample ? ', sample' : '')));
    li.append(b); return li;
  }));
}
function drawJob(s) {
  const l = s.leads.find((x) => x.id === open), box = $('#job'); if (!l) { box.replaceChildren(); return; }
  const m = s.biz.market, steps = el('ul', 'steps');
  // One main button at a time: the next thing to do. The rest are plain.
  let next = true;
  const step = (name, part, words, done, button, go, plain) => {
    const li = el('li'), h = el('div'); h.append(el('h2', '', name)); if (soon(part)) h.append(el('span', 'tag', soon(part)));
    const w = el('div', done ? 'done' : 'mute', words); li.append(h, w);
    if (button) { const b = el('button', 'btn sm' + (next && !plain ? '' : ' plain'), button); b.type = 'button'; b.onclick = go; li.append(b); if (!plain) next = false; }
    steps.append(li);
  };
  step('Enquiry', '', `Came from the website ${l.src === 'chat' ? 'chat' : 'form'} at ${clock(l.at)}. Texted back by itself.`, true);
  step('Booking', 'bookings', l.slot ? slotName(l.slot) : 'No time yet', !!l.slot, l.finished ? '' : l.slot ? 'Move' : 'Book a time', () => openBook(l), !!l.slot);
  const q = l.quote;
  step('Quote', 'quotes', !q ? 'Not sent yet' : q.accepted ? `${money(total(q.items), m)}, accepted at ${clock(q.accepted)}` : `${money(total(q.items), m)}, waiting for a yes`, !!(q && q.accepted), l.invoice || (q && q.accepted) ? '' : q ? 'Change' : 'Write a quote', () => openQuote(l), !!q);
  step('Invoice', 'quotes', l.invoice ? `${l.invoice.no} sent at ${clock(l.invoice.sent)}` : q && q.accepted ? 'Ready to send' : 'After the quote is accepted', !!l.invoice, q && q.accepted && !l.invoice ? 'Send the invoice' : '', () => act({ type: 'invoice.send', lead: l.id }));
  step('Review', 'reviews', l.finished ? `Asked at ${clock(l.finished)}` : 'Asked by itself when the job is done', !!l.finished, l.finished ? '' : 'Mark job done', () => act({ type: 'job.done', lead: l.id }), !l.invoice);
  const meta = [l.phone, l.suburb, l.when].filter(Boolean).join(', ');
  box.replaceChildren(el('h1', '', l.job || l.name), el('p', 'meta', `${l.job ? l.name + ', ' : ''}${meta}`), ...(l.note ? [el('blockquote', '', l.note)] : []), steps);
}
let textsFor = '';
function drawTexts(s) {
  const l = s.leads.find((x) => x.id === open), box = $('#texts'); if (!l) return;
  const sig = l.id + l.texts.length; if (sig === textsFor) return; textsFor = sig;
  box.replaceChildren(...l.texts.map((t) => { const d = el('div', t.from === 'biz' ? 'r' : ''); d.append(el('p', 'bub' + (t.from === 'biz' ? ' me' : ''), t.text), el('small', '', (t.from === 'cust' ? l.name : t.auto ? 'Sent by itself' : 'You') + ', ' + clock(t.at))); return d; }));
  box.scrollTop = box.scrollHeight;
}
function grid(box, s, cell) {
  const out = [el('div', 'hd tm')]; for (const d of s.days) out.push(el('div', 'hd', dayName(d)));
  for (const t of TIMES) { out.push(el('div', 'tm', t)); for (const d of s.days) out.push(cell(d + ' ' + t)); }
  box.replaceChildren(...out);
}
function drawCal(s) {
  grid($('#cal'), s, (slot) => { const l = s.leads.find((x) => x.slot === slot); if (!l) return el('div');
    const b = el('button', 'has'); b.type = 'button'; b.append(el('b', '', l.name), l.job || 'Job'); b.onclick = () => { open = l.id; show('jobs'); draw(); }; return b; });
}
function drawPack(s) {
  const p = PRICES[s.biz.market] || PRICES.AU, cur = p.cur, d = dueToday(s.pack, s.biz.market);
  $$('#packForm input').forEach((i) => { i.checked = s.pack[i.name] === i.value; });
  const box = $('#sum'), kids = [el('p', 'mute', 'Due today'), el('p', 'big num', cur + d.today.toLocaleString('en-AU')), el('p', 'mute', `${d.tax ? d.tax[0].toUpperCase() + d.tax.slice(1) + '. ' : ''}Then ${cur}${d.plan} a month. Cancel the plan any time.`)];
  for (const g of scope(s.biz, s.pack)) { const ul = el('ul', 'tick'); g.li.forEach((x) => ul.append(el('li', '', x))); kids.push(el('h3', '', g.h), ul); }
  if (s.pack.ok) {
    const y = el('div', 'yes'); y.append(el('b', '', `Confirmed${s.pack.ok.name ? ' by ' + s.pack.ok.name : ''} at ${clock(s.pack.ok.at)}`), el('p', '', 'Next, we send you the agreement to sign. Payment opens straight after. This yes is not a signature.')); kids.push(y);
  } else {
    const b = el('button', 'btn', s.pack.shown ? 'Showing on your phone' : 'Show it on your phone'); b.type = 'button'; b.disabled = s.pack.shown; b.onclick = () => act({ type: 'pack.show', on: true }); kids.push(b);
  }
  const c = el('button', 'btn plain', 'Copy the scope'); c.type = 'button'; c.onclick = () => navigator.clipboard.writeText(scopeText(s)).then(() => toast('Copied'), () => toast('Could not copy.')); kids.push(c);
  box.replaceChildren(...kids);
}
function scopeText(s) {
  const d = dueToday(s.pack, s.biz.market), tax = d.tax ? ' ' + d.tax : '';
  return [`Scope of work: ${s.biz.name}`, ...scope(s.biz, s.pack).flatMap((g) => ['', g.h, ...g.li.map((x) => '- ' + x)]), '', `${SITES[s.pack.site]}: ${d.cur}${d.site}${tax}, once`, `${PLANS[s.pack.plan]}: ${d.cur}${d.plan}${tax} a month`, `Due today: ${d.cur}${d.today}${tax}`, s.pack.ok ? `Confirmed on their phone at ${clock(s.pack.ok.at)}. Not a signature: send the agreement.` : 'Not confirmed yet'].join('\n');
}

// ---- booking and quoting
function openBook(l) {
  grid($('#slots'), now(), (slot) => { const has = now().leads.find((x) => x.slot === slot), b = el('button', has === l || (has && has.id === l.id) ? 'has' : '', has ? (has.id === l.id ? 'Now' : 'Taken') : 'Free'); b.type = 'button'; b.disabled = !!has; b.setAttribute('aria-label', slotName(slot) + (has ? ', taken' : ', free'));
    b.onclick = () => { act({ type: 'book', lead: l.id, slot }); $('#bookDlg').close(); }; return b; });
  $('#bookDlg').showModal();
}
let quoteFor = '';
function addItem(what, amount) { const d = el('div'), a = el('input', 'in'), b = el('input', 'in num'); a.value = what || ''; a.maxLength = 90; a.placeholder = 'What it is'; a.setAttribute('aria-label', 'What it is'); b.value = amount || ''; b.inputMode = 'decimal'; b.placeholder = 'Price'; b.setAttribute('aria-label', 'Price'); d.append(a, b); $('#items').append(d); }
const readItems = () => $$('#items>div').map((d) => ({ what: d.children[0].value, amount: d.children[1].value.replace(/[$£,\s]/g, '') })).filter((x) => x.what.trim() || x.amount);
function sumItems() { const t = readItems().reduce((a, x) => a + (Math.round(Number(x.amount) * 100) || 0), 0); $('#qTotal').textContent = 'Total ' + money(t, live.base.biz.market); }
function openQuote(l) {
  quoteFor = l.id; $('#items').replaceChildren(); $('#qErr').textContent = '';
  if (l.quote) l.quote.items.forEach((x) => addItem(x.what, (x.amount / 100).toString())); else { addItem(l.job || 'Labour', '280'); addItem('Materials', '95'); }
  sumItems(); $('#quoteDlg').showModal();
}
$('#items').addEventListener('input', sumItems);
$('#addItem').onclick = () => { if ($$('#items>div').length < 8) { addItem(); $('#items').lastChild.firstChild.focus(); } };
$('#qCancel').onclick = () => $('#quoteDlg').close();
$('#quoteForm').onsubmit = (e) => { e.preventDefault(); const items = readItems();
  if (!items.length || items.some((x) => !x.what.trim() || !(Number(x.amount) > 0))) { $('#qErr').textContent = 'Each line needs a name and a price.'; return; }
  const r = act({ type: 'quote.send', lead: quoteFor, items }); if (r.error) $('#qErr').textContent = r.error; else $('#quoteDlg').close(); };

// ---- buttons
function show(t) {
  tab = t; $$('.panel').forEach((p) => { p.hidden = p.id !== 't-' + t; });
  $$('#tabs button').forEach((b) => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
}
$('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); };
$('#tabs').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const bs = $$('#tabs button'), n = bs[(bs.findIndex((b) => b.dataset.tab === tab) + d + bs.length) % bs.length]; show(n.dataset.tab); n.focus(); };
$('#list').onclick = (e) => { const b = e.target.closest('[data-open]'); if (b) { open = b.dataset.open; draw(); } };
$('#say').onsubmit = (e) => { e.preventDefault(); const t = $('#sayIn').value.trim(); if (t && !act({ type: 'text.biz', lead: open, text: t }).error) $('#sayIn').value = ''; };
$('#showCode').onclick = () => $('#codeDlg').showModal();
$('#copyLink').onclick = () => navigator.clipboard.writeText(joinUrl()).then(() => toast('Link copied'), () => toast('Could not copy.'));
document.addEventListener('click', (e) => { if (!$('#more').contains(e.target) || e.target.closest('#more button')) $('#more').open = false; });
const SAMPLES = [['Dana Whitlock', '0491 570 157', 'As soon as possible', 'Side gate is unlocked. We have a friendly dog.'], ['Marcus Teale', '0491 570 158', 'In the next month', 'Happy to send photos.'], ['Priya Nair', '0491 570 159', 'Just planning', 'After 3pm suits best.']];
$('#sample').onclick = () => { const s = now(), n = s.leads.filter((l) => l.sample).length, x = SAMPLES[n % 3], sv = s.biz.services; show('jobs'); act({ type: 'lead.new', name: x[0], phone: x[1], when: x[2], note: x[3], job: sv[n % (sv.length || 1)] || 'A quote', suburb: s.biz.town }); };
$('#again').onclick = () => { act({ type: 'reset' }); show('jobs'); toast('Cleared. Ready for the next person.'); };
$('#full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Full screen is not available here.'));
$('#end').onclick = () => finish();
$('#packForm').onchange = () => { const f = new FormData($('#packForm')); act({ type: 'pack.set', site: f.get('site'), plan: f.get('plan') }); };

// ---- starting and ending
const joinUrl = () => `${location.origin}/live-demo/j/${live.room}/`;
function code(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }); }
function begin(x) {
  session++; sending = false; live = x; seen = new Set(live.base.leads.map((l) => l.id)); textsFor = ''; store();
  const { biz } = live.base, p = PRICES[biz.market] || PRICES.AU;
  $('#biz').textContent = biz.name; $('#sub').textContent = [biz.town, 'live demo'].filter(Boolean).join(', ');
  $$('[data-tag]').forEach((t) => { t.textContent = soon(t.dataset.tag); });
  $$('[data-qr=join]').forEach((f) => { f.innerHTML = code(joinUrl()); f.setAttribute('role', 'img'); f.setAttribute('aria-label', 'Code to open the demo website on a phone'); });
  const callBox = $('[data-qr=call]'); if (biz.call) { callBox.innerHTML = code(biz.call); callBox.setAttribute('role', 'img'); callBox.setAttribute('aria-label', 'Code to hear the AI receptionist'); }
  $('#t-ai .empty').hidden = !biz.call; $('#noCall').hidden = !!biz.call; $('#noCall').textContent = 'The AI receptionist call is not set up for this demo.';
  const opts = (box, name, names, prices) => { $$(`#${box} .opt`).forEach((n) => n.remove()); for (const k of Object.keys(names)) { const l = el('label', 'opt'), i = el('input'); i.type = 'radio'; i.name = name; i.value = k; l.append(i, el('span', '', names[k]), el('b', 'num', p.cur + prices[k].toLocaleString('en-AU') + (name === 'plan' ? ' a month' : ''))); $('#' + box).append(l); } };
  opts('sites', 'site', SITES, p.site); opts('plans', 'plan', PLANS, p.plan);
  // Both copies of the site load now, so they are still there if the internet goes.
  $('#frame').src = $('#frameP').src = `/demo/${biz.slug}/`;
  $('#start').hidden = true; $('#desk').hidden = false; document.title = biz.name + ' | Live demo'; show('jobs'); draw(); sync();
}
function finish() { session++; sending = false; clearTimeout(timer); live = null; try { localStorage.removeItem(SAVE); } catch (e) {} offline = false; $('#net').hidden = true; $$('dialog[open]').forEach((d) => d.close()); $('#frame').src = $('#frameP').src = 'about:blank'; $('#desk').hidden = true; startPage(); }
function week() {   // the next five working days, starting tomorrow
  const out = [], d = new Date(); while (out.length < 5) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) out.push([d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')); } return out;
}
async function startDemo(demo) {
  $('#startErr').textContent = ''; const key = ($('#key').value.trim() || localStorage.getItem(KEY) || '');
  if (!demo.trim()) { $('#startErr').textContent = 'Paste the demo link, or pick one from the list.'; $('#demo').focus(); return; }
  $('#go').disabled = $('#practice').disabled = true; $('#go').textContent = 'Starting…';
  try {
    const days = week(), r = await fetch('/api/live-demo', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ demo, days }) }), j = await r.json();
    if (r.status === 401) { localStorage.removeItem(KEY); $('#keyBox').hidden = false; throw new Error('The studio key was not accepted. Type it in again.'); }
    if (!r.ok) throw new Error(j.error);
    if ($('#key').value.trim()) { keep(KEY, key); $('#key').value = ''; }
    live = { room: j.room, host: j.host, base: null, queue: [] };
    const got = await call(''); if (!got.j.state) throw new Error(got.j.error); live.base = got.j.state; begin(live);
  } catch (e) { live = null; $('#startErr').textContent = e instanceof TypeError || e.name === 'TimeoutError' ? 'No internet. Connect, then start.' : e.message || 'It did not start. Try again.'; }
  finally { $('#go').disabled = $('#practice').disabled = false; $('#go').textContent = 'Start the demo'; }
}
function startPage() {
  document.title = 'Live demo | Flowxel'; $('#start').hidden = false; $('#keyBox').hidden = !!localStorage.getItem(KEY);
  const rec = (load(RECENT) || []).filter((r) => r && r.url && r.name).slice(0, 6);
  $('#picks').replaceChildren(...rec.map((r) => { const li = el('li'), b = el('button', '', r.name); b.type = 'button'; b.append(el('span', '', r.trade || '')); b.onclick = () => { $('#demo').value = r.url; startDemo(r.url); }; li.append(b); return li; }));
  const q = new URLSearchParams(location.search).get('demo'); if (q) $('#demo').value = q;
}
$('#startForm').onsubmit = (e) => { e.preventDefault(); startDemo($('#demo').value); };
$('#practice').onclick = () => startDemo(PRACTICE);
document.addEventListener('visibilitychange', () => { if (!document.hidden && live) sync(); });

const saved = load(SAVE), want = new URLSearchParams(location.search).get('demo');
// A refresh carries on where it was, unless this was opened for a different business.
if (saved && saved.base && saved.room && (!want || want.includes('/' + saved.base.biz.slug) || want === saved.base.biz.slug)) begin({ ...saved, queue: saved.queue || [] }); else startPage();
