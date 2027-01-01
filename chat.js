// The chat on flowxel.com, and on clients' sites that have the website chatbot. It answers questions from what is on the site and passes on enquiries.
// Add it to a page with <script src="/chat.js" defer></script>. The replies, rules and alerts are in the n8n workflow "Flowxel - Website chatbot".
// On a client's site, worker/site-chat.js adds this script with that business's details in data-site, and answers it too.
(function () {
  var d = document, me = d.currentScript, S = null;
  try { S = JSON.parse(me.getAttribute('data-site')); } catch (e) {}
  var ENDPOINT = S ? S.api || '/api/site-chat' : 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-chat', STORE = S ? 'fxChat-' + S.site : 'fxChat';
  if (window.top !== window || !window.fetch || !window.URLSearchParams) return;
  var HELLO = "Hi, I'm Flowxel's AI assistant. Ask me about websites, prices or the free demo, or leave your details and Evan will get back to you.";
  // The guided questions on flowxel.com: a few taps, then the details form with the answers filled in. Fixed wording, no AI. Not used on clients' sites.
  var GUIDE = 'Help me work out what I need', STEPS = [
    { k: 'What they want', q: 'What are you after?', o: ['A new website', 'Replace my old website', 'More calls from Google', 'Not sure yet'] },
    { k: 'Business', q: 'What kind of business is it?', o: ['A trade or home service', 'A cafe, shop or salon', 'A professional or health service', 'Something else'] },
    { k: 'Main problem', q: 'What is the biggest problem right now?', o: ['Not enough enquiries', 'People can\u2019t find me on Google', 'My website looks dated', 'I miss calls while I\u2019m working', 'I\u2019m just starting out'] },
    { k: 'When', q: 'When would you like it sorted?', o: ['As soon as I can', 'In the next month or two', 'Just looking for now'] }
  ];
  var STARTERS = ['What does a website cost?', 'How does the free demo work?', 'Can you replace my old website?'];
  var FAIL = 'That did not go through. Please try again, call 0473 953 853 or email team@flowxel.com.';

  var NAME = 'Flowxel', PHONE = '0473 953 853', TEL = '+61473953853', PRIVACY = '/privacy', UNDER = 'AI assistant. Enquiries go straight to Evan.';
  var THANKS = 'Thanks, that has gone straight to Evan, who will get back to you. Anything else you would like to know?';
  if (S) {
    NAME = S.name; PHONE = S.phone; TEL = String(S.phone).replace(/[^\d+]/g, ''); PRIVACY = S.privacy; UNDER = 'AI assistant. It can make mistakes.';
    HELLO = "Hi, I'm the AI assistant for " + NAME + '. Ask me a question, or leave your details and they will get back to you.';
    STARTERS = ['What do you do?', 'What areas do you cover?', 'Can I get a quote?'];
    FAIL = 'That did not go through. Please try again or call ' + PHONE + '.';
    THANKS = 'Thanks, that has gone to ' + NAME + '. Anything else you would like to know?';
  }

  // The chat is kept for this visit, so it carries on from page to page.
  var state = { talk: [], open: false, form: false, fill: {}, sent: false };
  try { var kept = JSON.parse(sessionStorage.getItem(STORE)); if (kept && Array.isArray(kept.talk)) state = kept; } catch (e) {}
  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

  var css = d.createElement('style');
  css.textContent = [
    '.fxc,.fxc *{box-sizing:border-box}',
    '.fxc{--ink:#0A0A0A;--linen:#F2EDE3;--paper:#FBF9F4;--indigo:#2D2DFF;--line:rgba(10,10,10,.32);--rule:rgba(10,10,10,.14);--mute:rgba(10,10,10,.68);--up:0px;position:fixed;right:max(1.25rem,env(safe-area-inset-right));bottom:calc(1.25rem + env(safe-area-inset-bottom,0px) + var(--up));z-index:20;font:400 1rem/1.45 "Inter Tight","Helvetica Neue",Arial,sans-serif;color:var(--ink);transition:bottom .25s}',
    '.fxc.on{z-index:9998}',
    '.fxc [hidden]{display:none!important}',
    '.fxc button,.fxc input,.fxc textarea{font:inherit;color:inherit;margin:0}',
    '.fxc button{cursor:pointer}',
    '.fxc :focus-visible{outline:2px solid var(--indigo);outline-offset:2px}',
    '.fxc-open{display:flex;align-items:center;gap:.55rem;min-height:3rem;padding:.7rem 1.1rem;border:0;border-radius:8px;background:var(--ink);color:#fff!important;font-weight:600!important;box-shadow:0 6px 24px rgba(10,10,10,.22)}',
    '.fxc-open:hover{background:var(--indigo)}',
    '.fxc-panel{display:flex;flex-direction:column;width:min(23.5rem,calc(100vw - 2.5rem));height:min(36rem,calc(100vh - 2.5rem));background:var(--paper);border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 16px 48px rgba(10,10,10,.24)}',
    '.fxc-top{display:flex;align-items:center;gap:.75rem;padding:.8rem .6rem .8rem 1rem;border-bottom:1px solid var(--rule);background:var(--linen)}',
    '.fxc-top p{margin:0 auto 0 0;font-weight:600;line-height:1.2}',
    '.fxc-top small{display:block;font-size:.8125rem;font-weight:400;color:var(--mute);margin-top:.15rem}',
    '.fxc-x{width:2.75rem;height:2.75rem;border:0;background:none;border-radius:8px;font-size:1.5rem!important;line-height:1!important}',
    '.fxc-x:hover{background:var(--rule)}',
    '.fxc-log{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:1rem;display:flex;flex-direction:column;gap:.6rem}',
    '.fxc-log>*{flex:none}',
    '.fxc-m{margin:0;max-width:86%;padding:.6rem .8rem;border-radius:10px;overflow-wrap:anywhere;white-space:pre-line}',
    '.fxc-a{align-self:flex-start;background:var(--linen)}',
    '.fxc-u{align-self:flex-end;background:var(--indigo);color:#fff}',
    '.fxc-wait::after{content:"";animation:fxc-dots 1.2s steps(1) infinite}',
    '@keyframes fxc-dots{0%{content:"."}33%{content:".."}66%{content:"..."}}',
    '.fxc-picks{display:flex;flex-direction:column;align-items:flex-start;gap:.45rem}',
    '.fxc-picks button{min-height:2.75rem;padding:.5rem .85rem;border:1.5px solid var(--line);border-radius:8px;background:none;text-align:left}',
    '.fxc-picks button:hover{border-color:var(--ink)}',
    '.fxc-form{display:grid;gap:.6rem;padding:.9rem;border:1px solid var(--line);border-radius:10px;background:#fff}',
    '.fxc-form label{display:grid;gap:.2rem;font-size:.875rem;font-weight:500}',
    '.fxc-form input,.fxc-form textarea,.fxc-say input{width:100%;min-width:0;min-height:2.75rem;padding:.55rem .7rem;border:1px solid var(--line);border-radius:8px;background:#fff;font-size:1rem!important;font-weight:400}',
    '.fxc-form textarea{resize:vertical;min-height:4.2rem}',
    '.fxc-form small{font-size:.8125rem;line-height:1.4;color:var(--mute)}',
    '.fxc-form .fxc-hp{position:absolute;left:-999em}',
    '.fxc-err{margin:0;font-size:.875rem;color:#B00020}',
    '.fxc-go{min-height:2.75rem;padding:.55rem 1rem;border:0;border-radius:8px;background:var(--indigo);color:#fff!important;font-weight:600!important}',
    '.fxc-go:disabled{opacity:.55;cursor:default}',
    '.fxc-say{display:flex;gap:.5rem;padding:.7rem .7rem .4rem;border-top:1px solid var(--rule)}',
    '.fxc-foot{display:flex;justify-content:space-between;align-items:center;gap:.5rem;padding:0 .9rem .5rem;font-size:.875rem;color:var(--mute)}',
    '.fxc-foot button{min-height:2.5rem;padding:0;border:0;background:none;text-decoration:underline;text-underline-offset:.2em;color:var(--ink)}',
    '.fxc-foot a{color:var(--ink);text-underline-offset:.2em;padding:.5rem 0}',
    '@media (max-width:40rem){.fxc.on{inset:0;bottom:0;right:0}.fxc-panel{position:absolute;inset:auto 0 0 0;width:100%;height:var(--vh,100%);max-height:100%;border:0;border-radius:0}}',
    '@media (prefers-reduced-motion:reduce){.fxc{transition:none}.fxc-wait::after{animation:none;content:"..."}}',
    '@media print{.fxc{display:none}}'
  ].join('\n');
  d.head.appendChild(css);

  function el(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function button(cls, text) { var b = el('button', cls, text); b.type = 'button'; return b; }

  var root = el('div', 'fxc'), open = button('fxc-open', 'Ask a question');
  open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', 'fxc-panel');
  var panel = el('div', 'fxc-panel'); panel.id = 'fxc-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Chat with ' + NAME);
  var top = el('div', 'fxc-top'), title = el('p', '', S ? NAME : 'Ask Flowxel'), close = button('fxc-x', '\u00d7');
  title.appendChild(el('small', '', UNDER)); close.setAttribute('aria-label', 'Close chat');
  top.appendChild(title); top.appendChild(close);
  var log = el('div', 'fxc-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
  var say = el('form', 'fxc-say'), input = el('input'), go = el('button', 'fxc-go', 'Send');
  input.maxLength = 500; input.placeholder = 'Type your question'; input.setAttribute('aria-label', 'Your question'); input.autocomplete = 'off'; input.enterKeyHint = 'send'; go.type = 'submit';
  say.appendChild(input); say.appendChild(go);
  var foot = el('div', 'fxc-foot'), leave = button('', 'Leave my details'), call = el('a', '', 'Call ' + PHONE); call.href = 'tel:' + TEL;
  foot.appendChild(leave); foot.appendChild(call);
  [top, log, say, foot].forEach(function (n) { panel.appendChild(n); });
  root.appendChild(panel); root.appendChild(open); d.body.appendChild(root);
  if (S && S.ink) { root.style.setProperty('--ink', S.ink); root.style.setProperty('--indigo', S.ink); }

  function bubble(who, text) { var p = el('p', 'fxc-m fxc-' + who, text); log.appendChild(p); return p; }
  function down(node) { log.scrollTop = node ? node.offsetTop - log.offsetTop - 12 : log.scrollHeight; }

  function post(data) {
    data.page = location.origin + location.pathname; data.talk = state.talk; if (S) data.site = S.site;
    var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 40000);
    return fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ payload: JSON.stringify(data) }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('refused'); return r.json(); })
      .then(function (r) { clearTimeout(timer); return r || {}; }, function (e) { clearTimeout(timer); throw e; });
  }

  var form = null;
  function showForm() {
    if (form) form.remove();
    form = el('form', 'fxc-form'); form.noValidate = true;
    var f = {};
    [['name', 'Your name', 'text', 'name'], ['phone', 'Phone', 'tel', 'tel'], ['email', S ? 'Email (optional)' : 'Email (optional if you gave a phone number)', 'email', 'email'], ['business', 'Business name (optional)', 'text', 'organization'], ['need', 'What do you need?', 'textarea', 'off']].filter(function (x) { return !S || x[0] !== 'business'; }).forEach(function (x) {
      var label = el('label', '', x[1]), box = el(x[2] === 'textarea' ? 'textarea' : 'input');
      if (x[2] !== 'textarea') box.type = x[2];
      box.name = x[0]; box.autocomplete = x[3]; box.maxLength = x[0] === 'need' ? 1500 : x[0] === 'phone' ? 40 : 120; box.value = state.fill[x[0]] || '';
      box.addEventListener('input', function () { state.fill[x[0]] = box.value; save(); });
      label.appendChild(box); form.appendChild(label); f[x[0]] = box;
    });
    // A box people never see. Only robots fill it in.
    var trap = el('label', 'fxc-hp', 'Leave this empty'), hp = el('input'); hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off'; trap.setAttribute('aria-hidden', 'true'); trap.appendChild(hp); form.appendChild(trap);
    var err = el('p', 'fxc-err'); err.setAttribute('role', 'alert'); err.hidden = true;
    var send = el('button', 'fxc-go', 'Send to ' + (S ? 'us' : 'Flowxel')); send.type = 'submit';
    var fine = el('small', '', 'This chat is sent with your details. By sending it you agree to us calling, emailing or texting you about your enquiry. '), more = el('a', '', 'Privacy policy'); more.href = PRIVACY; fine.appendChild(more);
    form.appendChild(err); form.appendChild(send); form.appendChild(fine);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      function stop(text, box) { err.textContent = text; err.hidden = false; if (box) box.focus(); }
      var phone = f.phone.value.replace(/\D/g, ''), mail = f.email.value.trim(), mailOk = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(mail);
      if (!f.name.value.trim()) return stop('Please add your name.', f.name);
      if (mail && !mailOk) return stop('That email does not look right.', f.email);
      if (phone && phone.length < 8) return stop('That phone number looks too short.', f.phone);
      if (S && !phone) return stop('Please add a phone number.', f.phone);
      if (!phone && !mail) return stop('Please add a phone number or an email.', f.phone);
      err.hidden = true; send.disabled = true; send.textContent = 'Sending...';
      var data = { type: 'enquiry', website: hp.value };
      Object.keys(f).forEach(function (k) { data[k] = f[k].value; });
      post(data).then(function (r) {
        if (!r.ok) { send.disabled = false; send.textContent = 'Send to ' + (S ? 'us' : 'Flowxel'); return stop(r.reply || FAIL); }
        form.remove(); form = null; state.form = false; state.sent = true; state.fill = {};
        var text = THANKS;
        state.talk.push({ r: 'a', t: text }); save(); bubble('a', text); down(); input.focus();
      }).catch(function () { send.disabled = false; send.textContent = 'Send to ' + (S ? 'us' : 'Flowxel'); stop(FAIL); });
    });
    log.appendChild(form); state.form = true; save();
  }

  var busy = false, picks = null;
  // Buttons under the last message. On flowxel.com they start with the guided questions, then the common questions not asked yet.
  function offer() {
    if (picks) { picks.remove(); picks = null; }
    var said = state.talk.map(function (m) { return m.t; }), list = STARTERS.filter(function (q) { return said.indexOf(q) < 0; });
    if (S && state.talk.length) return;
    if (!S && !state.sent) list.unshift(GUIDE);
    if (form || !list.length) return;
    if (!S && STEPS[state.guide]) return step();
    picks = el('div', 'fxc-picks');
    list.forEach(function (q) { var b = button('', q); b.addEventListener('click', function () { if (q === GUIDE) guide(); else { ask(q); input.focus(); } }); picks.appendChild(b); });
    log.appendChild(picks);
  }
  function tell(who, text) { state.talk.push({ r: who, t: text }); state.talk = state.talk.slice(-30); save(); return bubble(who, text); }
  // Where they are up to is kept in state.guide, so a new page, a typed question or an early "Leave my details" loses nothing.
  function guide() {
    if (busy) return;
    tell('u', GUIDE); state.guide = 0; down(tell('a', STEPS[0].q)); step(true);
  }
  function step(focus) {
    var now = STEPS[state.guide];
    if (picks) picks.remove();
    picks = el('div', 'fxc-picks'); picks.tabIndex = -1; picks.setAttribute('role', 'group'); picks.setAttribute('aria-label', now.q);
    now.o.forEach(function (o) { var b = button('', o); b.addEventListener('click', function () { reply(o); }); picks.appendChild(b); });
    log.appendChild(picks); if (focus) picks.focus({ preventScroll: true });
  }
  function reply(text) {
    if (busy) return;
    var now = STEPS[state.guide];
    tell('u', text); if (picks) { picks.remove(); picks = null; }
    state.fill.need = ((state.fill.need ? state.fill.need + '\n' : '') + now.k + ': ' + text).slice(0, 1500);
    state.guide += 1; save();
    if (STEPS[state.guide]) { down(tell('a', STEPS[state.guide].q)); return step(true); }
    delete state.guide;
    var last = tell('a', 'Thanks, that gives Evan a good start. Leave your details below and Evan will get back to you. Your answers are already filled in.');
    showForm(); down(last); if (!small.matches) form.querySelector('input').focus();
  }
  // A short typed reply that is not a question counts as the answer to the guided question.
  function answers(q) { return !S && !form && STEPS[state.guide] && q.length > 1 && q.length <= 80 && !/\?|^(what|how|do|does|can|could|is|are|who|why|when|where|which|will|would)\b/i.test(q); }

  function ask(q) {
    q = (q || '').replace(/\s+/g, ' ').trim();
    if (busy) return;
    if (q.length < 2) { input.focus(); return; }
    if (answers(q)) { input.value = ''; return reply(q); }
    busy = true; go.disabled = true; input.value = '';
    if (picks) { picks.remove(); picks = null; }
    state.talk.push({ r: 'u', t: q.slice(0, 500) }); state.talk = state.talk.slice(-30); save();
    var mine = bubble('u', q), wait = bubble('a', 'One moment'); wait.classList.add('fxc-wait'); down();
    post({ type: 'chat' }).then(function (r) {
      wait.classList.remove('fxc-wait'); wait.textContent = r.reply || FAIL;
      if (!r.ok) { state.talk.pop(); save(); return; }
      state.talk.push({ r: 'a', t: r.reply });
      // Details they typed are filled in for them, but never over something they changed in the form.
      Object.keys(r.fill || {}).forEach(function (k) { if (r.fill[k] && !state.fill[k]) state.fill[k] = r.fill[k]; });
      if ((r.form && !state.sent) || form) showForm();
      save(); if (!S) offer(); down(mine);
    }).catch(function () { wait.classList.remove('fxc-wait'); wait.textContent = FAIL; state.talk.pop(); save(); down(); })
      .then(function () { busy = false; go.disabled = false; });
  }

  bubble('a', HELLO);
  state.talk.forEach(function (m) { bubble(m.r, m.t); });
  if (state.form) showForm();
  offer();

  // On phones the chat fills the space above the keyboard.
  var view = window.visualViewport;
  function fit() { if (view) { root.style.setProperty('--vh', view.height + 'px'); panel.style.bottom = small.matches ? Math.max(0, window.innerHeight - view.height - view.offsetTop) + 'px' : ''; } }
  var small = window.matchMedia('(max-width: 40rem)');
  if (view) { view.addEventListener('resize', fit); view.addEventListener('scroll', fit); }

  function toggle(on, focus) {
    state.open = on; save();
    panel.hidden = !on; open.hidden = on; root.classList.toggle('on', on); open.setAttribute('aria-expanded', String(on));
    d.documentElement.style.overflow = on && small.matches ? 'hidden' : '';
    if (on) { fit(); down(); }
    if (focus) (on ? (small.matches ? close : input) : open).focus();
  }
  open.addEventListener('click', function () { toggle(true, true); });
  close.addEventListener('click', function () { toggle(false, true); });
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false, true); });
  say.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  leave.addEventListener('click', function () { if (!form) { if (picks) { picks.remove(); picks = null; } showForm(); delete state.guide; save(); } down(form); form.querySelector('input').focus(); });
  if (state.open && !small.matches) toggle(true);

  // The Call / Get a demo bar slides up on phones. The chat button sits above it.
  var dock = d.querySelector('.dock'), bar = S && d.querySelector('.mbar');
  function lift() { root.style.setProperty('--up', dock.classList.contains('up') && getComputedStyle(dock).display !== 'none' ? dock.offsetHeight - 8 + 'px' : '0px'); }
  if (dock && window.MutationObserver) { new MutationObserver(lift).observe(dock, { attributes: true, attributeFilter: ['class'] }); window.addEventListener('resize', lift); lift(); }
  // Clients' sites have a Call / Free quote bar at the bottom of the screen on phones.
  function clear() { var r = bar.getBoundingClientRect(); root.style.setProperty('--up', r.height ? Math.max(0, r.height - 4) + 'px' : '0px'); }
  if (bar) { window.addEventListener('resize', clear); clear(); }
})();
