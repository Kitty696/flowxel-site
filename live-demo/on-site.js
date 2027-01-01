// Added to a business's demo website on the customer's phone during a live demo (worker/live-demo.js, connect()).
// Sends the quote form to the laptop, then shows the text the customer would get.
(function () {
  var d = document, room = d.currentScript.getAttribute('data-room'), API = '/api/live-demo/' + room + '/', STORE = 'fxLive-' + room;
  var get = function () { try { return localStorage.getItem(STORE) || ''; } catch (e) { return ''; } };
  var texts = function (id) { return '/live-demo/p/' + room + '/#' + id; };

  function banner(id, name, text) {
    var old = d.getElementById('fxl'); if (old) old.remove();
    var a = d.createElement('a'), b = d.createElement('b'), s = d.createElement('span'), more = d.createElement('u');
    a.id = 'fxl'; a.href = texts(id); a.setAttribute('role', 'status');
    a.style.cssText = 'position:fixed;z-index:10050;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top,0px));max-width:28rem;margin:0 auto;padding:14px 16px;border-radius:16px;background:#fff;color:#0A0A0A;font:400 16px/1.4 "Inter Tight","Helvetica Neue",Arial,sans-serif;text-decoration:none;box-shadow:0 12px 40px rgba(0,0,0,.3);display:block';
    b.textContent = 'Text from ' + name; b.style.cssText = 'display:block;font-weight:600'; s.textContent = text; s.style.display = 'block';
    more.textContent = 'Open your texts'; more.style.cssText = 'display:block;margin-top:8px;font-weight:600;color:#2D2DFF';
    a.appendChild(b); a.appendChild(s); a.appendChild(more); d.body.appendChild(a);
    if (a.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) a.animate([{ transform: 'translateY(-130%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function arrived(id) {
    try { localStorage.setItem(STORE, id); } catch (e) {}
    fetch(API + 'me?lead=' + id).then(function (r) { return r.json(); }).then(function (j) { var l = j.state && j.state.lead; if (l) banner(id, j.state.biz.name, l.texts[0].text); }).catch(function () {});
  }

  // The quote form, whichever design the site uses: the same boxes have the same names in all of them.
  var val = function (f, n) { var r = f.querySelector('input[type=radio][name=' + n + ']:checked'), x = f.querySelector('[name=' + n + ']:not([type=radio])'); return (r || x || {}).value || ''; };
  var busy = false;
  addEventListener('submit', function (e) {
    var f = e.target, n = f.querySelector && f.querySelector('[name=n]'), p = f.querySelector && f.querySelector('[name=p]');
    if (!n || !p || !p.offsetParent) return;        // not the quote form, or not at its last step yet
    var bad = !n.value.trim() ? n : p.value.replace(/\D/g, '').length < 8 ? p : null;
    if (bad) return;                                // the page's own check says what is missing
    e.preventDefault(); e.stopImmediatePropagation();
    if (busy) return; busy = true;
    var bt = f.querySelector('[type=submit]'), er = f.querySelector('.fxl-err'); if (bt) bt.disabled = true; if (er) er.remove();
    fetch(API + 'me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'lead.new', job: val(f, 'j'), when: val(f, 'u'), suburb: val(f, 's'), note: val(f, 'd'), name: n.value, phone: p.value }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j.lead) throw new Error(j.error || '');
        var ok = f.querySelector('.ok');
        if (ok) { ok.hidden = false; f.classList.add('sent', 'done'); var h = ok.querySelector('h3'), t = ok.querySelector('p'); if (h) h.textContent = 'Sent. Look at the laptop.'; if (t) t.textContent = 'The business has your details already.'; }
        arrived(j.lead);
      }).catch(function (x) {
        var m = d.createElement('p'); m.className = 'fxl-err'; m.setAttribute('role', 'alert'); m.style.cssText = 'margin:12px 0 0;font-weight:600;color:#B3261E'; m.textContent = x.message && !(x instanceof TypeError) ? x.message : "That didn't send. Check your signal and try again."; f.appendChild(m);
      }).then(function () { busy = false; if (bt) bt.disabled = false; });
  }, true);

  // An enquiry left in the chat: /chat.js sends it, and the answer says which enquiry it became.
  var real = window.fetch;
  window.fetch = function (u) {
    var out = real.apply(this, arguments);
    if (typeof u === 'string' && u === API + 'chat') out.then(function (r) { return r.clone().json(); }).then(function (j) { if (j.lead) arrived(j.lead); }).catch(function () {});
    return out;
  };

  function notes() { d.querySelectorAll('form .note').forEach(function (n) { n.textContent = 'This is a live demo. It goes to the laptop in front of you and is deleted within a day.'; }); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { setTimeout(notes); }); else setTimeout(notes);
})();
