const V3_ASSET = 'https://flowxel.com/demo/_/';
const V3_ROOT = '/__site__/';   // the page host swaps this for the site's real address
// Builds the customer's site in the current Flowxel design (the same design as the flowxel.com/demo previews).
// "Build the page" still checks the customer; this step makes the pages.
const PACKS = $('Get design packs').first().json;
const cfg = $('Config').first().json;
const ask = $('Which customer').first().json;
const prev = $('Build the page').first().json;
if (prev._setup) return [{ json: prev }];
const norm = (s) => String(s ?? '').trim().toLowerCase();
const tidy = (v) => String(v ?? '').replace(/\r/g, '').trim();
const yes = (v) => v === true || /^(true|yes|y)$/i.test(String(v ?? '').trim());
const out = { _publish: false, _setup: false, _stop: false, _alert_subject: '', _alert_body: '' };
const stop = (subject, lines) => [{ json: { ...out, _stop: true, _alert_subject: '[Flowxel] SITE NOT BUILT: ' + subject, _alert_body: lines.join('\n') } }];
const host = String(cfg.demo_base_url).trim().replace(/\/+$/, '');
const email = norm(ask.lead_email);
const lead = $('Get all leads').all().map((i) => i.json).find((r) => r && norm(r.email) === email);
if (!email || !lead) return [{ json: prev }];   // "Build the page" has already explained what is wrong
const business = tidy(lead.business_name);
if (!['paid', 'live'].includes(norm(lead.status)) && !yes(ask.allow_unpaid)) return [{ json: prev }];
const demoUrl = tidy(lead.demo_url).replace(/\/+$/, '');
const slug = demoUrl.split('/').pop().toLowerCase();
const bases = [host, 'https://flowxel.com/demo', 'https://www.flowxel.com/demo'].map((b) => b.toLowerCase() + '/');
if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || !bases.some((b) => demoUrl.toLowerCase().startsWith(b))) {
  return stop(business, [business + ' has no demo page address on their Leads row, so there is no page to turn into their site.', 'Put their demo link (flowxel.com/demo/...) in the demo_url box on their Leads row, then run this again.']);
}
let site = null;
try { site = $('Get site details').all().map((i) => i.json).find((r) => r && !r.error && norm(r.email) === email) || null; } catch (e) { site = null; }
const COLS = ['about', 'hours', 'licence', 'insured', 'since', 'abn', 'services', 'areas', 'promo', 'hero_photo', 'photos', 'reviews', 'reviews_url', 'faqs', 'logo', 'jobs', 'brands', 'memberships', 'team_photo'];
const t = {
  business_name: business, trade: tidy(lead.trade_key) || tidy(lead.trade) || tidy(lead.category), trade_key: tidy(lead.trade_key),
  town: tidy(lead.town), state: tidy(lead.state), phone: tidy(lead.phone), slug,
  rating: tidy(lead.rating ?? lead.google_rating), review_count: tidy(lead.review_count ?? lead.reviews_count ?? lead.google_reviews),
  google_url: tidy(site && site.reviews_url) || tidy(lead.google_url ?? lead.google_maps_url ?? lead.maps_url),
};
const used = [];
if (site) for (const k of COLS) { const v = tidy(site[k]); if (!v) continue; t[k] = k === 'insured' ? yes(v) : v; used.push(k); }
if (!t.phone) return stop(business, ['Their Leads row has no phone number. Add it and run this again.']);
const v3 = buildV3(t, PACKS);
const today = $now.setZone('Australia/Sydney').toFormat('yyyy-MM-dd');
const summary = ['Check it here: ' + host + '/' + slug, '',
  site ? 'Filled in from their Sites row: ' + (used.length ? used.join(', ') : 'nothing yet') + '.' : 'There is no row for ' + email + ' on the Sites tab, so the site has only what is on their Leads row.'];
if (v3.warnings.length) { summary.push('', 'Fix before it goes live:'); for (const w of v3.warnings) summary.push('- ' + w); }
summary.push('', 'The site has ' + v3.pageNames.length + ' pages: ' + v3.pageNames.join(', ') + '.',
  'Quote requests from its form are emailed to ' + lead.email + ' (with a copy to you).',
  'If it reads right, the next step is "Flowxel - Put a site live" to point their domain at it. To change anything, edit their Sites row and run this again.');
const oldNotes = tidy(lead.notes);
const note = 'Customer site built on ' + today;
return [{ json: { ...out, _publish: true, slug, html: v3.html, business_name: business, demo_url: host + '/' + slug,
  _alert_subject: (v3.warnings.length ? '[Flowxel] SITE BUILT, CHECK IT: ' : '[Flowxel] SITE BUILT: ') + business,
  _alert_body: summary.join('\n'), email: lead.email, notes: oldNotes.includes(note) ? oldNotes : (oldNotes ? oldNotes + '\n' : '') + note } }];

// ---------- Flowxel site design v3 (same design as the flowxel.com/demo previews) ----------
// buildV3(t) returns every page of a customer's finished site as one piece of text:
// the home page, then each other page after a marker line the page host reads.
function buildV3(t, PACKS) {
  const E = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slugify = (s) => String(s).toLowerCase().replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const lines = (v) => String(v || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const list = (v) => String(v || '').split(/\n|,/).map((x) => x.trim()).filter(Boolean);
  const SMALL = new Set(['and', 'of', 'the', '&', 'n']);
  function cleanName(n) {
    n = String(n).replace(/麓/g, "'").replace(/’/g, "'").trim();
    n = n.replace(/\s*\((EC|REC)[^)]*\)/ig, '').replace(/\s+REC-?\d+/ig, '').replace(/\.com(\.au)?$/i, '');
    n = n.replace(/\s+-\s+.*$/, '').replace(/\s*\([^)]*\)\s*$/, '');
    n = n.replace(/\s+(pty\.?\s*ltd\.?|pty|ltd|pvt\s+ltd|co\.?\s*ltd)\.?$/i, '').trim();
    n = n.replace(/(\w)&(\s)/g, '$1 &$2');
    const allCaps = n === n.toUpperCase(), allLow = n === n.toLowerCase();
    n = n.split(/\s+/).map((w, i) => {
      if (i > 0 && SMALL.has(w.toLowerCase())) return w === '&' ? w : w.toLowerCase();
      if (w === w.toUpperCase() && (w.length <= 3 || /[:.0-9]/.test(w))) return w;
      if (allCaps || allLow || (w === w.toUpperCase() && w.length > 3)) return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
    return n.replace(/^([A-Z][a-z])(?= )/, (m) => (['My', 'Me', 'We', 'Go', 'Up', 'On'].includes(m) ? m : m.toUpperCase()));
  }
  const initials = (n) => { const w = n.split(/[^A-Za-z0-9]+/).filter((x) => x && !['and', 'the', 'of', 'co', 'services', 'group'].includes(x.toLowerCase())); return w.length > 1 ? (w[0][0] + w[1][0]).toUpperCase() : (w[0] || n).slice(0, 2).toUpperCase(); };
  const tel = (p) => { const d = String(p).replace(/\D/g, ''); return d.startsWith('0') ? '+61' + d.slice(1) : '+' + d; };
  const possessive = (n) => (n.endsWith('s') ? n + "'" : n + "'s");
  const KEYS = [[/electri|sparky|solar/, 'Electrician'], [/plumb|drain|gas ?fit|hot ?water/, 'Plumber'], [/air ?con|hvac|refriger|heating|cooling/, 'Air conditioning'],
    [/roof|gutter/, 'Roofing'], [/paint|decorat/, 'Painter'], [/plaster|render|drywall|gyprock/, 'Plastering and rendering'], [/til(e|es|ing|er)|waterproof|bathroom/, 'Bathroom and tiling'],
    [/concret/, 'Concreter'], [/fenc|gate/, 'Fencing'], [/landscap|turf|retic/, 'Landscaping'], [/garden|lawn|mow|hedge/, 'Lawn and garden'], [/cabinet|joiner|kitchen|wardrobe/, 'Cabinet maker'],
    [/mechanic|auto|diesel|motor/, 'Mechanic'], [/detail|car wash/, 'Car detailing'], [/pressure|power ?wash|soft ?wash/, 'Pressure cleaning'], [/clean/, 'Cleaner'], [/groom|pet|dog/, 'Dog groomer'],
    [/pest|termite/, 'Pest control'], [/floor|epoxy|coating/, 'Flooring and coatings'], [/shed|carport|patio/, 'Sheds'], [/remov|moving/, 'Removalist'], [/excavat|earth|bobcat/, 'Earthmoving'],
    [/handy|maintenance/, 'Handyman and maintenance'], [/build|carpent|construct|renovat/, 'Builder and carpenter']];
  const keyOf = (s) => { s = String(s || '').toLowerCase(); for (const [re, k] of KEYS) if (re.test(s)) return k; return ''; };
  const key = (PACKS.TRADES[t.trade_key] && t.trade_key) || keyOf(t.trade) || keyOf(t.business_name) || 'Handyman and maintenance';
  const pk = PACKS.TRADES[key];
  const LIC_TRADES = new Set(['Electrician', 'Plumber', 'Builder and carpenter', 'Air conditioning', 'Roofing', 'Bathroom and tiling', 'Concreter', 'Pest control', 'Fencing', 'Painter', 'Cabinet maker', 'Plastering and rendering']);
  const state = String(t.state || '').toUpperCase();
  const licLabel = key === 'Electrician' ? ({ VIC: 'REC', WA: 'EC', QLD: 'Electrical Contractor Licence', TAS: 'Electrical Contractor Licence' }[state] || 'Licence No.') : key === 'Air conditioning' ? 'ARCtick Licence' : state === 'QLD' ? 'QBCC Licence' : 'Licence No.';
  let lic = String(t.licence || '').trim();
  const m = String(t.business_name).match(/\b(REC|EC)[\s-]?(\d{4,6})\b/i);
  if (!lic && m) lic = m[1].toUpperCase() + ' ' + m[2];
  if (lic && !/[a-z]/i.test(lic)) lic = licLabel + ' ' + lic;
  const warnings = [];
  if (LIC_TRADES.has(key) && !lic) warnings.push('No licence number. Most states require it on a ' + pk.noun + "'s website. Add it in the licence box on their Sites row.");

  const name = cleanName(t.business_name);
  const town = String(t.town || '').trim();
  const rating = parseFloat(t.rating) || 0, reviews = parseInt(t.review_count, 10) || 0;
  const ratingOk = rating >= 4.5 && reviews >= 3;
  let photos = [t.hero_photo].concat(list(t.photos)).filter((u) => /^https:\/\//.test(String(u || '')));
  const stockUsed = !photos.length;
  if (stockUsed) { photos = PACKS.STOCK[key] || PACKS.STOCK['Handyman and maintenance']; warnings.push('No photos of their own yet, so the site uses free-licence trade photos. Add theirs in the photos box.'); }
  const quotes = lines(t.reviews).map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0]).map((p) => [p[1] || '', p[0]]);
  const services = (list(t.services).length ? list(t.services).map((s) => pk.services.find((x) => x.name.toLowerCase() === s.toLowerCase()) || { name: s, blurb: s + ' for homes and businesses in ' + (town || 'your area') + '.', inc: [] }) : pk.services)
    .map((s) => Object.assign({}, s, { slug: slugify(s.name) }));
  // Real jobs, one per line: photo address | what was done | suburb | product used | service. Three or more make an Our work page.
  const jobs = lines(t.jobs).map((l) => l.split('|').map((x) => x.trim())).filter((p) => /^https:\/\//.test(p[0]) && p[1]).slice(0, 10)
    .map(([img, what, suburb, product, service]) => ({ img, what, suburb, product, service: services.find((s) => service && s.slug === slugify(service)) }));
  const work = jobs.length >= 3;
  const faqs = lines(t.faqs).map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0] && p[1]);
  const FAQ = faqs.length ? faqs : pk.faq;
  const STEPS = { urgent: [["Call or send a request", "Tell us what's going on. Photos help."], ["We confirm a time", "A clear arrival window and a price before we start."], ["Fixed properly", "The job done safely, the right way, first time."], ["Cleaned up", "We leave the place the way we found it."]],
    craft: [["Free quote", "We visit, measure and listen to what you want."], ["Clear written price", "An itemised quote, with no surprises later."], ["Quality work", "Done carefully, with updates as we go."], ["Final walk-through", "We check every detail with you before we finish."]],
    outdoor: [["Free quote", "We look at the site and talk through ideas."], ["Clear plan & price", "You know exactly what you're getting."], ["We get to work", "On time, with the right gear."], ["Site left tidy", "Rubbish removed and everything cleaned up."]],
    service: [["Book in", "Call, text or send the form below."], ["Confirm the details", "We confirm a time and price."], ["Job done", "Done properly, without the fuss."], ["Easy to rebook", "Regular customers get looked after."]] }[pk.group];
  const URG = { urgent: ["Urgent, today", "This week", "Just planning"], craft: ["As soon as possible", "In the next month", "Just planning"], outdoor: ["As soon as possible", "In the next month", "Just planning"], service: ["This week", "Next few weeks", "Just looking"] }[pk.group];
  const I = {
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    arr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
    check: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' };
  const STARS = '<span class="stars" aria-hidden="true">' + I.star.repeat(5) + '</span>';
  const phone = String(t.phone || '').trim(), TEL = tel(phone), base = V3_ROOT;
  const label = pk.noun.charAt(0).toUpperCase() + pk.noun.slice(1);
  const ld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name, telephone: phone, address: { '@type': 'PostalAddress', addressLocality: town, addressRegion: state || undefined, addressCountry: 'AU' }, areaServed: town };
  if (ratingOk) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: rating, reviewCount: reviews };
  const nav = (active) => [['services', 'services/', 'Services']].concat(work ? [['our-work', 'our-work/', 'Our work']] : [], quotes.length ? [['reviews', 'reviews/', 'Reviews']] : [], [['about', 'about/', 'About'], ['contact', 'contact/', 'Contact']])
    .map(([k, h, l]) => '<a href="' + base + h + '"' + (k === active ? ' aria-current="page"' : '') + '>' + l + '</a>').join('');
  const svcLinks = services.map((s) => '<li><a href="' + base + 'services/' + s.slug + '/">' + E(s.name) + '</a></li>').join('');
  const logo = /^https:\/\//.test(String(t.logo || '')) ? '<img src="' + E(t.logo) + '" alt="' + E(name) + '" style="height:40px;width:auto">' : '<span class="mark"><span>' + E(initials(name)) + '</span></span>';
  const page = (title, desc, body, active) => '<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + E(title) + '</title><meta name="description" content="' + E(desc) + '"><meta name="theme-color" content="' + pk.ink + '">'
    + '<meta property="og:title" content="' + E(name) + '"><meta property="og:description" content="' + E(desc) + '"><meta property="og:image" content="' + E(photos[0]) + '">'
    + '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="' + V3_ASSET + 'site.css?v=4"><style>:root{--a:' + pk.accent + ';--ink:' + pk.ink + '}</style>'
    + '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script></head><body>'
    + (t.promo ? '<div class="fx"><div class="wrap"><span><b>' + E(lines(t.promo)[0].split('|')[0]) + '</b></span><a class="go" href="' + base + 'contact/">Book now →</a></div></div>' : '')
    + '<header class="hd"><div class="wrap"><a class="brand" href="' + base + '">' + logo + '<span>' + E(name) + '<small>' + E(label) + (town ? ' · ' + E(town) : '') + '</small></span></a><nav class="nav" id="nav">' + nav(active) + '</nav><a class="btn" href="tel:' + TEL + '">' + I.phone + E(phone) + '</a><button class="burger" aria-label="Menu" aria-controls="nav" aria-expanded="false"><i></i><i></i><i></i></button></div></header><main>' + body + '</main>'
    + '<footer class="ft"><div class="wrap"><div class="cols"><div><a class="brand" href="' + base + '" style="color:#fff">' + logo + '<span>' + E(name) + '</span></a><p style="margin-top:16px;max-width:320px">' + E(pk.sub) + '</p></div>'
    + '<div><h4>Services</h4><ul>' + svcLinks + '</ul></div><div><h4>Company</h4><ul>' + (work ? '<li><a href="' + base + 'our-work/">Our work</a></li>' : '') + '<li><a href="' + base + 'about/">About</a></li>' + (quotes.length ? '<li><a href="' + base + 'reviews/">Reviews</a></li>' : '') + '<li><a href="' + base + 'contact/">Free quote</a></li></ul></div>'
    + '<div><h4>Contact</h4><ul><li><a href="tel:' + TEL + '">' + E(phone) + '</a></li>' + (t.hours ? '<li>' + E(t.hours) + '</li>' : '') + '<li>' + E(town) + (state ? ', ' + E(state) : '') + ' &amp; surrounds</li>' + (t.abn ? '<li>ABN ' + E(t.abn) + '</li>' : '') + (lic ? '<li>' + E(lic) + '</li>' : '') + (t.insured ? '<li>Fully insured</li>' : '') + '</ul></div></div>'
    + '<div class="base"><span>© ' + new Date().getFullYear() + ' ' + E(name) + ' &middot; <a href="' + base + 'privacy/" style="text-decoration:underline">Privacy</a></span><span>Website by <a href="https://flowxel.com" style="text-decoration:underline">Flowxel</a></span></div></div></footer>'
    + '<div class="mbar"><a class="c" href="tel:' + TEL + '">' + I.phone + 'Call</a><a class="k" href="' + base + 'contact/">Free quote</a></div><div class="lb" role="dialog" aria-label="Photo"><img alt=""></div>'
    + '<a class="fcta" href="' + base + 'contact/">Get a free quote ' + I.arr + '</a><script src="' + V3_ASSET + 'site.js?v=4" defer></script></body></html>';
  const ACTION = 'https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-site-enquiry';
  const form = () => '<form class="qf wiz" action="#" novalidate data-step="1" data-action="' + ACTION + '" data-site="' + E(t.slug || '') + '" data-sms="' + TEL + '"><div class="prog"><i></i></div><p class="stepno"><b>1</b> of 3</p>'
    + '<fieldset data-s="1"><legend>What do you need?</legend><div class="opts">' + services.map((s, i) => '<label class="opt"><input type="radio" name="j" value="' + E(s.name) + '"' + (i ? '' : ' checked') + '><span>' + E(s.name) + '</span></label>').join('') + '<label class="opt"><input type="radio" name="j" value="Something else"><span>Something else</span></label></div></fieldset>'
    + '<fieldset data-s="2" hidden><legend>When do you need it?</legend><div class="opts">' + URG.map((u, i) => '<label class="opt"><input type="radio" name="u" value="' + E(u) + '"' + (i === 1 ? ' checked' : '') + '><span>' + E(u) + '</span></label>').join('') + '</div><label>Suburb<input name="s" placeholder="' + E(town) + '"></label><label>Anything we should know?<textarea name="d" rows="2" placeholder="A short description helps us quote faster"></textarea></label></fieldset>'
    + '<fieldset data-s="3" hidden><legend>Where can we reach you?</legend><label>Name<input name="n" autocomplete="name"></label><label>Phone<input name="p" type="tel" autocomplete="tel" inputmode="tel"></label><label>Email (optional)<input name="e" type="email" autocomplete="email"></label><input name="w" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px"></fieldset>'
    + '<div class="navs"><button class="btn ghost2" type="button" data-back hidden>Back</button><button class="btn" type="button" data-next>Next ' + I.arr + '</button><button class="btn" type="submit" hidden>Get my free quote ' + I.arr + '</button></div>'
    + '<p class="note">Goes straight to ' + E(name) + '. Your details are only used to reply to you (<a href="' + base + 'privacy/" style="text-decoration:underline">privacy</a>).</p><div class="ok"><div class="tickc">' + I.check + '</div><h3>Thanks, request sent.</h3><p class="note" style="margin-top:8px">' + E(name) + ' will be in touch soon. Anything urgent? Call <a href="tel:' + TEL + '">' + E(phone) + '</a>.</p></div></form>';
  const jobCards = (list) => '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:32px 24px">' + list.map((j) => '<figure class="job" style="margin:0"><img src="' + E(j.img) + '" alt="' + E(j.what) + '" loading="lazy" style="display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:16px"><figcaption style="margin-top:14px"><b>' + E(j.what) + '</b><br>'
    + [j.suburb && E(j.suburb), j.service && '<a href="' + base + 'services/' + j.service.slug + '/" style="text-decoration:underline">' + E(j.service.name) + '</a>', j.product && 'Used: ' + E(j.product)].filter(Boolean).join(' &middot; ') + '</figcaption></figure>').join('') + '</div>';
  const cta = () => '<section class="s"><div class="wrap"><div class="cta r"><div><span class="eyebrow">Free quote</span><h2 style="margin-top:14px">Tell us about the job.</h2><p class="lead">Send a few details and we\'ll get back to you with a time and a clear price. Prefer to talk? Call now.</p><div class="ph"><span style="color:rgba(255,255,255,.6);font-size:14px">Call ' + E(name) + '</span><a href="tel:' + TEL + '">' + E(phone) + '</a></div></div>' + form() + '</div></div></section>';
  const qhtml = (arr, cls) => arr.map(([n, x]) => '<div class="' + (cls || 'q r') + '"><p>“' + E(x) + '”</p><cite><span class="av">' + E((n || 'G').charAt(0).toUpperCase()) + '</span>' + E(n || 'Google review') + '</cite></div>').join('');
  const steps = STEPS.map(([a, b]) => '<div class="step r"><h3>' + E(a) + '</h3><p>' + E(b) + '</p></div>').join('');
  const ph = (i) => photos[i % photos.length];
  const head = ratingOk && reviews >= 5 ? (rating >= 4.95 ? E(town) + "'s <em>5-star</em> " + E(pk.noun) + '.' : 'Rated <em>' + rating.toFixed(1) + '</em> by ' + E(town) + ' locals.') : E(pk.head);
  const proof = ratingOk ? '<div class="proof r"><div class="top"><span class="num">' + rating.toFixed(1) + '</span><div>' + STARS + '<div class="cnt">' + reviews + ' Google reviews</div></div></div>' + (quotes[0] ? '<blockquote>“' + E(quotes[0][1].slice(0, 170)) + '”<cite>' + E(quotes[0][0] || 'Google review') + '</cite></blockquote>' : '') + '</div>' : '';
  const tick = '<span>' + services.map((s) => E(s.name)).concat([E(town) + ' & surrounds', 'Free quotes']).concat(ratingOk ? [rating.toFixed(1) + '★ on Google'] : []).join('</span><span>') + '</span>';
  const cards = services.slice(0, 5).map((s, i) => '<a class="card r' + (i < 2 ? ' w' : '') + '" href="' + base + 'services/' + s.slug + '/"><div class="ph" style="background-image:url(\'' + E(ph(i + 1)) + '\')"></div><span class="arr">' + I.arr + '</span><div class="in"><span class="n">0' + (i + 1) + '</span><h3>' + E(s.name) + '</h3><p>' + E(s.blurb) + '</p></div></a>').join('');
  const facts = [].concat(ratingOk ? [['<span data-count="' + rating.toFixed(1) + '">' + rating.toFixed(1) + '</span>★', 'Google rating'], ['<span data-count="' + reviews + '">' + reviews + '</span>', 'Google reviews']] : [],
    /^\d{4}$/.test(String(t.since || '')) ? [[E(t.since), 'In business since']] : [], lic ? [[E(lic.split(' ').pop()), E(lic.split(' ').slice(0, -1).join(' '))]] : [], [[E(town), 'Based locally' + (state ? ', ' + E(state) : '')]])
    .slice(0, 4).map(([a, b]) => '<div class="fact"><b>' + a + '</b><span>' + b + '</span></div>').join('');
  const mapq = encodeURIComponent([t.business_name, town, state].filter(Boolean).join(' '));
  const faqHtml = FAQ.map(([q, a]) => '<details><summary>' + E(q) + '</summary><p>' + E(a) + '</p></details>').join('');
  const gal = !stockUsed && photos.length >= 3 ? '<section class="s"><div class="wrap"><div class="sh r"><div><span class="eyebrow">Recent work</span><h2>Real jobs. Real photos.</h2></div></div><div class="gal r">' + photos.slice(0, 5).map((p, i) => '<button data-full="' + E(p) + '" aria-label="Open photo ' + (i + 1) + '"><img src="' + E(p) + '" alt="Job photo ' + (i + 1) + ' by ' + E(name) + '" loading="lazy"></button>').join('') + '</div></div></section>' : '';
  const rail = quotes.length >= 4 ? '<section class="s soft" style="padding:64px 0"><div class="wrap"><div class="sh r" style="margin-bottom:28px"><div><span class="eyebrow">Reviews</span><h2 style="font-size:clamp(28px,3.4vw,40px)">More from happy customers.</h2></div></div></div><div class="rail" aria-label="Customer reviews"><div class="rail-in">' + qhtml(quotes, 'q') + qhtml(quotes, 'q') + '</div></div></section>' : '';
  const bigq = quotes.length ? '<section class="s dark"><div class="wrap bigq"><div class="r"><span class="eyebrow">What customers say</span><div class="score" style="margin-top:20px">' + (ratingOk ? '<span data-count="' + rating.toFixed(1) + '">' + rating.toFixed(1) + '</span>' : '★') + '<small>' + (ratingOk ? 'Average from ' + reviews + ' Google reviews.' : 'From our customers.') + '<br>' + STARS + '</small></div></div><div class="qs">' + qhtml(quotes.length > 3 ? quotes.slice(1, 4) : quotes) + '</div></div></section>' : '';
  const heroBg = 'style="background-image:url(\'' + E(photos[0]) + '\')"';
  const home = '<section class="hero"><div class="bg" ' + heroBg + '></div><div class="wrap"><div><span class="eyebrow">' + E(label) + ' · ' + E(town) + ' & surrounds</span><h1>' + head + '</h1><p class="sub">' + E(pk.sub) + '</p><div class="ctas"><a class="btn" href="' + base + 'contact/">Get a free quote ' + I.arr + '</a><a class="btn ghost" href="tel:' + TEL + '">' + I.phone + E(phone) + '</a></div></div>' + proof + '</div><span class="cue" aria-hidden="true"></span></section>'
    + '<div class="tick" aria-hidden="true"><div>' + tick + tick + '</div></div>'
    + '<section class="s"><div class="wrap"><div class="sh r"><div><span class="eyebrow">Services</span><h2>' + E(pk.head) + '</h2></div><a class="btn dark" href="' + base + 'services/">All services ' + I.arr + '</a></div><div class="cards">' + cards + '</div></div></section>'
    + bigq + rail
    + '<section class="s"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How it works</span><h2>Simple from the first call.</h2></div></div><div class="steps tl"><span class="tl-line"><i></i></span>' + steps + '</div></div></section>' + gal
    + '<section class="s soft"><div class="wrap split"><div class="r"><span class="eyebrow">Service area</span><h2 style="margin-top:14px">Local to ' + E(town) + '.</h2><p class="lead" style="margin-top:16px">' + (t.areas ? E(t.areas) : 'Based in ' + E(town) + (state ? ', ' + E(state) : '') + ', and working across the surrounding suburbs. Not sure if you\'re in the area? Just ask.') + '</p><div class="facts">' + facts + '</div></div><div class="map r"><iframe loading="lazy" title="Map of ' + E(town) + '" src="https://www.google.com/maps?q=' + mapq + '&output=embed"></iframe></div></div></section>'
    + '<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Questions</span><h2 style="margin-top:14px">Good to know.</h2></div><div class="r">' + faqHtml + '</div></div></section>' + cta();
  const pages = [['', page(name + ' | ' + label + ' in ' + town, pk.sub + ' Call ' + phone + '.', home, '')]];
  const phero = (k, h, lede, crumb) => '<section class="ph-hero"><div class="bg" style="background-image:url(\'' + E(ph(k)) + '\')"></div><div class="wrap"><div class="crumb"><a href="' + base + '">Home</a>' + crumb + '</div><h1>' + h + '</h1><p class="lead" style="color:rgba(255,255,255,.8)">' + lede + '</p></div></section>';
  // The privacy page. Keep the wording in step with privacyHtml in worker/demo.js.
  const h3 = (x) => '<h3 style="margin-top:28px">' + x + '</h3>', para = (x) => '<p style="margin-top:8px">' + x + '</p>';
  pages.push(['privacy', page('Privacy | ' + name, 'How ' + name + ' handles your details.', phero(0, 'Privacy', 'How we handle your details.', ' / Privacy')
    + '<section class="s"><div class="wrap" style="max-width:760px">' + para('This website belongs to ' + E(name) + ', ' + E(town) + (state ? ', ' + E(state) : '') + (t.abn ? ', ABN ' + E(t.abn) : '') + '. Phone <a href="tel:' + TEL + '" style="text-decoration:underline">' + E(phone) + '</a>.')
    + h3('What we collect') + para('When you send a quote request we receive the details you type in: your name, phone number, email if you give it, suburb and a description of the job. Like most websites, our host also keeps basic technical logs (such as browser type) to keep the site running and secure.')
    + h3('How we use it') + para("Only to reply to your enquiry, quote and do the work you ask for. We don't sell your details or use them for unrelated marketing.")
    + h3('Who sees it') + para(E(name) + ', and the service providers that run this website and deliver your message to us. They may only use it for that purpose. Some of them store information outside Australia, including in the United States.')
    + h3('Maps and lettering') + para("This website shows a Google map and uses lettering (fonts) from Google. Google receives your internet address when they load. We don't use advertising trackers.")
    + h3('Your choices') + para('You can ask us what we hold about you, ask us to correct it or to delete it, by calling ' + E(phone) + ". If you're not happy with how we handled your information, you can contact the Office of the Australian Information Commissioner (oaic.gov.au).")
    + '</div></section>', '')]);
  const lst = services.map((s, i) => '<a href="' + base + 'services/' + s.slug + '/" class="r"><span class="k">0' + (i + 1) + '</span><div><h3>' + E(s.name) + '</h3><p>' + E(s.blurb) + '</p></div><span class="arr" style="background:var(--soft);color:var(--ink);position:static">' + I.arr + '</span></a>').join('');
  pages.push(['services', page('Services | ' + name, pk.sub, phero(1, 'Services', E(pk.sub), ' / Services') + '<section class="s"><div class="wrap"><div class="list">' + lst + '</div></div></section>' + cta(), 'services')]);
  services.forEach((s, i) => {
    const others = services.filter((o) => o !== s).map((o) => '<li><a href="' + base + 'services/' + o.slug + '/" style="text-decoration:underline">' + E(o.name) + '</a></li>').join('');
    const inc = (s.inc && s.inc.length ? s.inc : ['A clear price before we start', 'Done properly, first time', 'Site left clean and tidy']).map((x) => '<li>' + E(x) + '</li>').join('');
    pages.push(['services/' + s.slug, page(s.name + ' in ' + town + ' | ' + name, s.blurb, phero(i + 2, E(s.name), E(s.blurb), ' / <a href="' + base + 'services/">Services</a>')
      + '<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">What\'s included</span><h2 style="margin-top:14px">' + E(s.name) + ' in ' + E(town) + '.</h2><ul class="inc">' + inc + '</ul><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:32px"><a class="btn" href="' + base + 'contact/">Get a free quote ' + I.arr + '</a><a class="btn dark" href="tel:' + TEL + '">' + I.phone + 'Call ' + E(phone) + '</a></div></div>'
      + '<div class="r"><div class="photo"><img src="' + E(ph(i + 2)) + '" alt="' + E(s.name) + ' by ' + E(name) + '"></div><div style="margin-top:28px"><h3>Other services</h3><ul style="margin-top:12px;display:grid;gap:8px;padding-left:18px">' + others + '</ul></div></div></div></section>'
      + (jobs.some((j) => j.service === s) ? '<section class="s soft"><div class="wrap"><h2 style="margin-bottom:28px">' + E(s.name) + ' we\'ve done</h2>' + jobCards(jobs.filter((j) => j.service === s)) + '</div></section>' : '')
      + (quotes.length ? '<section class="s dark"><div class="wrap"><div class="qs" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));display:grid">' + qhtml(quotes.slice(0, 2)) + '</div></div></section>' : '') + cta(), 'services')]);
  });
  if (quotes.length) pages.push(['reviews', page('Reviews | ' + name, ratingOk ? rating.toFixed(1) + ' stars from ' + reviews + ' Google reviews.' : 'What our customers say.', phero(0, 'Reviews', ratingOk ? rating.toFixed(1) + ' stars from ' + reviews + ' Google reviews. ' + STARS : 'What our customers say.', ' / Reviews')
    + '<section class="s soft"><div class="wrap"><div class="rv">' + qhtml(quotes, 'q') + '</div>' + (/^https:\/\//.test(String(t.google_url || '')) ? '<p style="margin-top:20px"><a class="btn dark" target="_blank" rel="noopener" href="' + E(t.google_url) + '">Read them all on Google ' + I.arr + '</a></p>' : '') + '</div></section>' + cta(), 'reviews')]);
  if (work) pages.push(['our-work', page('Our work | ' + name, 'Real jobs by ' + name + ' in ' + town + ' and nearby.', phero(0, 'Our work', 'Our own jobs and our own photos.', ' / Our work') + '<section class="s"><div class="wrap">' + jobCards(jobs) + '</div></section>' + cta(), 'our-work')]);
  const said = [t.memberships && ['Member of', t.memberships], t.brands && ['Brands we use', t.brands], t.insured && ['Insured', 'Public liability insurance']].filter(Boolean)
    .map(([a, b]) => '<p style="margin-top:12px"><b>' + a + ':</b> ' + E(b) + '</p>').join('');
  const teamPic = /^https:\/\//.test(String(t.team_photo || '')) ? t.team_photo : photos[photos.length - 1];
  const aboutText = t.about ? lines(t.about).map((p) => '<p class="lead" style="margin-top:14px">' + E(p) + '</p>').join('') : '<p class="lead" style="margin-top:18px">' + E(name) + ' is a ' + E(pk.noun) + ' based in ' + E(town) + (state ? ', ' + E(state) : '') + '. ' + E(pk.sub) + '</p><p class="lead" style="margin-top:14px">You deal with the people doing the work, get a clear price up front, and the job is finished the way it was promised.</p>';
  pages.push(['about', page('About | ' + name, name + ', ' + pk.noun + ' in ' + town + '.', phero(3, 'About ' + E(name), E(pk.sub), ' / About')
    + '<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">About us</span><h2 style="margin-top:14px">Local ' + E(pk.plural) + ' who do it properly.</h2>' + aboutText + said + '<div class="facts">' + facts + '</div></div><div class="r"><div class="photo"><img src="' + E(teamPic) + '" alt="' + E(name) + '"></div></div></div></section>'
    + '<section class="s soft"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How we work</span><h2>What you can expect.</h2></div></div><div class="steps tl"><span class="tl-line"><i></i></span>' + steps + '</div></div></section>' + cta(), 'about')]);
  pages.push(['contact', page('Free quote | ' + name, 'Get a free quote from ' + name + '.', phero(4, 'Free quote', 'Usually a reply the same day.', ' / Contact')
    + '<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Contact</span><h2 style="margin-top:14px">Get a free quote.</h2><p class="lead" style="margin-top:16px">Send the form or call now for a faster answer.</p><div class="facts"><div class="fact"><b><a href="tel:' + TEL + '">' + E(phone) + '</a></b><span>Call or text</span></div><div class="fact"><b>' + E(town) + '</b><span>' + (state ? E(state) + ' ' : '') + '&amp; surrounds</span></div>' + (t.hours ? '<div class="fact"><b style="font-size:18px">' + E(t.hours) + '</b><span>Hours</span></div>' : '') + (lic ? '<div class="fact"><b>' + E(lic.split(' ').pop()) + '</b><span>' + E(lic.split(' ').slice(0, -1).join(' ')) + '</span></div>' : '') + '</div>'
    + '<div class="map" style="margin-top:20px"><iframe loading="lazy" title="Map" src="https://www.google.com/maps?q=' + mapq + '&output=embed"></iframe></div></div><div class="r">' + form() + '</div></div></section>', 'contact')]);
  const html = pages.map(([n, h], i) => (i ? '\n<!--flowxel:page:' + n + '-->\n' : '') + h).join('');
  return { html, warnings, pageNames: pages.map((p) => p[0] || 'home'), key };
}
