// What can happen in a live demo, and what each thing does. Used by the Worker (worker/live-demo.js), which keeps the
// real copy, and by the laptop screen (app.js), which runs the same steps itself while the internet is down.
// apply(state, action) never looks at the clock or makes ids: they come with the action, so replaying gives the same answer.

// Prices as shown on flowxel.com today. tools/live-demo/test.mjs fails if the pricing pages stop matching.
export const PRICES = {
  AU: { cur: '$', tax: 'inc GST', site: { site: 990, google: 1210 }, plan: { hosting: 55, sms: 88, ai: 132 } },
  UK: { cur: '£', tax: '', site: { site: 450, google: 550 }, plan: { hosting: 25, sms: 40, ai: 60 } },
  US: { cur: 'US$', tax: '', site: { site: 1200, google: 1500 }, plan: { hosting: 60, sms: 100, ai: 150 } },
};
export const SITES = { site: 'Comprehensive website', google: 'Website and Google setup' };
export const PLANS = { hosting: 'Hosting', sms: 'Hosting and SMS auto-reply', ai: 'Hosting, SMS auto-reply and AI receptionist' };
// Parts of the job desk that aren't in any Flowxel plan yet. The screen says so beside each one.
// When one is on sale and can be delivered, take it out of this list.
export const NOT_SOLD = ['bookings', 'quotes', 'reviews'];

export const TIMES = ['8am', '10am', '12pm', '2pm', '4pm'];
const LIMIT = { leads: 30, texts: 60, items: 8, done: 400 };

const line = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const note = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').trim().slice(0, n);
const first = (name) => line(name, 80).split(' ')[0];
const cents = (v) => { const n = Math.round(Number(v) * 100); return Number.isFinite(n) && n > 0 && n <= 1e8 ? n : 0; };
export const total = (items) => items.reduce((a, x) => a + x.amount, 0);
export const money = (c, market) => (PRICES[market] || PRICES.AU).cur + (c / 100).toLocaleString('en-AU', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const dayName = (iso, long) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-AU', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });
export const slotName = (slot) => { const [d, t] = String(slot).split(' '); return `${dayName(d, true)} at ${t}`; };

export function newRoom(biz, days) {
  return { rev: 1, biz, days: days.slice(0, 5), leads: [], pack: { site: 'site', plan: 'hosting', shown: false, ok: null }, done: [] };
}

// Who may do what. A guest may also only touch their own enquiry (checked in the Worker, which knows the enquiry's id is a secret).
export const GUEST_CAN = ['lead.new', 'text.cust', 'book', 'quote.accept', 'pack.ok'];
export const HOST_CAN = ['lead.new', 'text.biz', 'book', 'quote.send', 'quote.accept', 'invoice.send', 'job.done', 'pack.set', 'pack.show', 'reset'];

// Returns { state } with the change made, or { error } in words a person can read.
export function apply(state, a) {
  if (state.done.includes(a.id)) return { state };   // sent twice because the first answer got lost
  const s = structuredClone(state), at = Number(a.at) || 0;
  const lead = a.lead ? s.leads.find((x) => x.id === a.lead) : null;
  const say = (from, text, extra) => { if (lead2.texts.length < LIMIT.texts) lead2.texts.push(Object.assign({ id: a.id + ':' + lead2.texts.length, from, text, at }, extra)); };
  let lead2 = lead;
  const need = ['text.cust', 'text.biz', 'book', 'quote.send', 'quote.accept', 'invoice.send', 'job.done'];
  if (need.includes(a.type) && !lead) return { error: 'That enquiry is not in this demo.' };

  switch (a.type) {
    case 'lead.new': {
      if (s.leads.length >= LIMIT.leads) return { error: 'This demo is full. Start a new one.' };
      const name = line(a.name, 80), phone = line(a.phone, 40);
      if (!name || phone.replace(/\D/g, '').length < 8) return { error: 'Please add your name and phone number.' };
      lead2 = { id: a.id, src: a.src === 'chat' ? 'chat' : 'form', sample: !!a.sample, name, phone, job: line(a.job, 120), when: line(a.when, 60), suburb: line(a.suburb, 80), note: note(a.note, 1500), at,
        slot: '', quote: null, invoice: null, finished: 0, texts: [] };
      s.leads.unshift(lead2);
      say('biz', `Hi ${first(name)}, thanks for contacting ${s.biz.name}.${lead2.job ? ` We've got your message about: ${lead2.job}.` : " We've got your message."} We'll ring you on ${phone}. You can reply here.`, { auto: true });
      break;
    }
    case 'text.cust': { const t = line(a.text, 500); if (!t) return { error: 'Type a message first.' }; say('cust', t); break; }
    case 'text.biz': { const t = line(a.text, 900); if (!t) return { error: 'Type a message first.' }; say('biz', t, { auto: !!a.auto }); break; }
    case 'book': {
      const [d, t] = String(a.slot || '').split(' ');
      if (!s.days.includes(d) || !TIMES.includes(t)) return { error: 'Pick one of the times shown.' };
      if (lead.finished) return { error: 'That job is already done.' };
      if (s.leads.some((x) => x !== lead && x.slot === a.slot)) return { error: 'That time has just been taken. Pick another.' };
      const moved = lead.slot && lead.slot !== a.slot;
      if (lead.slot === a.slot) break;
      lead.slot = a.slot;
      say('biz', `${moved ? 'Moved' : 'Booked'}, ${first(lead.name)}. ${s.biz.name} will see you ${slotName(a.slot)}.`, { auto: true });
      break;
    }
    case 'quote.send': {
      if (lead.invoice) return { error: 'This job already has an invoice.' };
      const items = (Array.isArray(a.items) ? a.items : []).slice(0, LIMIT.items).map((x) => ({ what: line(x && x.what, 90), amount: cents(x && x.amount) })).filter((x) => x.what && x.amount);
      if (!items.length) return { error: 'Add at least one line with a price.' };
      lead.quote = { items, sent: at, accepted: 0 };
      say('biz', `Hi ${first(lead.name)}, here's your quote from ${s.biz.name}: ${money(total(items), s.biz.market)}. Tap below to see it.`, { auto: true, card: 'quote' });
      break;
    }
    case 'quote.accept': {
      if (!lead.quote) return { error: 'There is no quote to accept yet.' };
      if (lead.quote.accepted) break;
      lead.quote.accepted = at;
      say('biz', lead.slot ? `Thanks ${first(lead.name)}. You're all set for ${slotName(lead.slot)}.` : `Thanks ${first(lead.name)}. Pick a time that suits you.`, { auto: true, card: lead.slot ? '' : 'book' });
      break;
    }
    case 'invoice.send': {
      if (!lead.quote || !lead.quote.accepted) return { error: 'The quote has to be accepted first.' };
      if (lead.invoice) break;
      lead.invoice = { no: 'INV-' + (1001 + s.leads.filter((x) => x.invoice).length), sent: at };
      say('biz', `Invoice ${lead.invoice.no} from ${s.biz.name}: ${money(total(lead.quote.items), s.biz.market)}.`, { auto: true, card: 'invoice' });
      break;
    }
    case 'job.done': {
      if (lead.finished) break;
      lead.finished = at;
      say('biz', `Thanks for having us, ${first(lead.name)}. If you have a minute, a Google review helps ${s.biz.name} a lot.`, { auto: true, card: 'review' });
      break;
    }
    case 'pack.set': {
      if (!SITES[a.site] || !PLANS[a.plan]) return { error: 'Pick one of the packages shown.' };
      if (s.pack.site !== a.site || s.pack.plan !== a.plan) s.pack = { site: a.site, plan: a.plan, shown: s.pack.shown, ok: null };   // a yes to one package is not a yes to another
      break;
    }
    case 'pack.show': s.pack.shown = a.on !== false; break;
    case 'pack.ok': {
      if (!s.pack.shown) return { error: 'Nothing to confirm yet.' };
      if (a.site !== s.pack.site || a.plan !== s.pack.plan) return { error: 'The package has just changed. Check it again.' };
      if (!s.pack.ok) s.pack.ok = { at, name: lead ? lead.name : '' };
      break;
    }
    case 'reset': s.leads = []; s.pack = newRoom(s.biz, s.days).pack; break;
    default: return { error: 'Not something this demo can do.' };
  }
  s.done.push(a.id); if (s.done.length > LIMIT.done) s.done.shift();
  s.rev = state.rev + 1;
  return { state: s };
}

export function stage(l) {
  if (l.finished) return 'Done';
  if (l.invoice) return 'Invoiced';
  if (l.quote && l.quote.accepted) return 'Quote accepted';
  if (l.quote) return 'Quoted';
  if (l.slot) return 'Booked';
  return 'New';
}
// What one customer's phone may see: the business, the free times, the package if it is being shown, and their own enquiry.
export function guestView(s, leadId) {
  const l = s.leads.find((x) => x.id === leadId) || null;
  return { rev: s.rev, biz: s.biz, days: s.days, taken: s.leads.filter((x) => x.slot && x !== l).map((x) => x.slot), pack: s.pack.shown ? s.pack : null, lead: l };
}
export const dueToday = (pack, market) => { const p = PRICES[market] || PRICES.AU; return { site: p.site[pack.site], plan: p.plan[pack.plan], today: p.site[pack.site] + p.plan[pack.plan], cur: p.cur, tax: p.tax }; };
// The scope of work, in plain lines. Only what flowxel.com says is included.
export function scope(biz, pack) {
  const out = [{ h: 'Your website', li: [`A complete website for ${biz.name}${biz.town ? ' in ' + biz.town : ''}`, biz.services.length ? 'Pages for ' + biz.services.slice(0, 6).join(', ') : 'Your services, areas and photos', 'Built for phones first, with call and text buttons', 'A quote request form that comes straight to you'] }];
  if (pack.site === 'google') out.push({ h: 'Google setup', li: ['Your Google Business Profile set up or tidied', 'Listed on Google Maps'] });
  const p = ['We host your site and keep it secure', 'Small changes when your prices, hours or services move'];
  if (pack.plan !== 'hosting') p.push('Automatic text replies to your customers');
  if (pack.plan === 'ai') p.push('An AI receptionist to answer your calls');
  out.push({ h: 'Every month', li: p });
  return out;
}
