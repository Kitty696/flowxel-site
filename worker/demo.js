// Demo site builder: a JavaScript port of tools/demo-builder/gen.py (Australian masters, with US and UK markets from markets.py).
// The wording, trades and photos come from tools/demo-builder (trades.py, stock.py, audit.py) via demo-packs.js.
// After changing gen.py, change this file to match and run `node tools/demo-builder/parity.mjs` to check they agree.
// build(lead, g) returns { slug, pages: { '': html, 'services/': html, ... }, services: [name], photos, reviews }.
// lead: { Business, Trade, Town, State, Phone, ABN?, 'ABN registered'?, 'Google rating'?, 'Google reviews'?, Licence? }
// g (optional Google profile data): { n?, ph?: [photo ids], q?: [quote], rev?: [[name, text]], tp?: [topic], logo?: https address }
import { PACKS } from './demo-packs.js';
import { cleanDetails, areaNames } from './details.js';

// The heading of the second screen when the page opens on the scroll film (the film carries the H1). Same as gen.py.
const CUR = { drop: 'tap', brush: 'paint-roller' };
const KICK = { urgent: 'Need it sorted <em>today?</em>', craft: 'Built to <em>last.</em>', service: 'Booked in <em>minutes.</em>', outdoor: 'Outside, <em>done right.</em>' };
const { FILM, FILM_CH, FILM_FRAMES, TRADES, ALIASES, PROBLEMS, STOCK, STEPS, I, URG, ICONS, SVC_ICONS, TRADE_ICON, STEP_ICONS, UI, MSTOCK, MK } = PACKS;
const { MARKETS } = MK;

// ---- Markets (port of markets.py): AU masters, US and UK words, phone, licence and photos.
const MRX = {}, MMAP = {};
for (const m of Object.keys(MK.WORDS)) if (MK.PAT[m]) { MRX[m] = new RegExp(MK.PAT[m], 'gi'); MMAP[m] = Object.fromEntries(MK.WORDS[m]); }
export function loc(s, m) {
  if (!MRX[m] || !s) return s;
  return String(s).replace(MRX[m], (w) => {
    const t = MMAP[m][w.toLowerCase()];
    if (m === 'US' && w === 'Reno') return w; // the city in Nevada, not a renovation
    if (w.length > 1 && /[A-Za-z]/.test(w) && w === w.toUpperCase()) return t.toUpperCase();
    if (w.slice(0, 1) !== w.slice(0, 1).toLowerCase()) return t.slice(0, 1).toUpperCase() + t.slice(1);
    return t;
  });
}
export function mpack(key, m) {
  const pk = JSON.parse(JSON.stringify(TRADES[key]));
  if (m === 'AU' || !MARKETS[m]) return pk;
  const L = (x) => loc(x, m);
  for (const f of ['noun', 'plural', 'head', 'sub']) pk[f] = L(pk[f]);
  pk.services = pk.services.map((s) => Object.assign({}, s, { name: L(s.name), blurb: L(s.blurb), inc: s.inc.map(L) }));
  pk.faq = pk.faq.map(([q, a]) => [L(q), L(a)]);
  const o = MK.OVERRIDES[m][key] || {};
  for (const f of ['noun', 'plural', 'head', 'sub', 'faq']) if (f in o) pk[f] = JSON.parse(JSON.stringify(o[f]));
  for (const [i, s] of Object.entries(o.services || {})) pk.services[+i] = Object.assign({}, pk.services[+i], JSON.parse(JSON.stringify(s)));
  return pk;
}
function mproblems(key, m) {
  const o = (MK.OVERRIDES[m] || {})[key] || {};
  if (o.problems) return o.problems;
  return (PROBLEMS[key] || []).map(([lab, si]) => [loc(lab, m), si]);
}
const US_NAMES = Object.values(MK.US_STATES).map((n) => n.toLowerCase());
export function marketOf(lead) {
  const v = String(lead.Market || lead.Country || '').trim().toLowerCase();
  if (['au', 'aus', 'australia'].includes(v)) return 'AU';
  if (['us', 'usa', 'united states', 'united states of america', 'america'].includes(v)) return 'US';
  if (['uk', 'gb', 'gbr', 'united kingdom', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'].includes(v)) return 'UK';
  const st = String(lead.State || '').split(/\s+/).filter(Boolean).join(' ');
  const raw = String(lead.Phone || '').trim();
  const d = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) {
    if (d.startsWith('61')) return 'AU';
    if (d.startsWith('44')) return 'UK';
    if (d.startsWith('1')) return 'US';
  }
  let byPhone = '';
  if (d.length === 11 && ['01', '02', '03', '07'].includes(d.slice(0, 2))) byPhone = 'UK';
  else if (d.length === 10 && d[0] === '0') byPhone = 'AU';
  else if ((d.length === 10 && '23456789'.includes(d[0])) || (d.length === 11 && d[0] === '1')) byPhone = 'US';
  const su = st.toUpperCase(), sl = st.toLowerCase();
  if (su === 'WA') return byPhone || 'AU';
  if (MK.AU_STATES.includes(su)) return 'AU';
  if (MK.UK_PLACES.includes(sl)) return 'UK';
  if (MK.US_STATES[su] || US_NAMES.includes(sl)) return 'US';
  return byPhone || 'AU';
}
function mlicLabel(key, state, m) {
  if (m === 'US') return MK.US_STATE_LIC[String(state).trim().toUpperCase()] || MK.LIC.US[key] || MK.LIC.US['*'];
  return MK.LIC[m][key] || MK.LIC[m]['*'];
}
const LIC_TRADES = new Set(PACKS.LIC_TRADES);
const V9 = PACKS.V9;
const CAT = PACKS.CAT.map(([rx, p]) => [new RegExp(rx), p]);
const POS = new RegExp(PACKS.POS, 'i');
const NEG = new RegExp(PACKS.NEG, 'i');

const E = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

const f1 = (x) => Number(x).toFixed(1);

export function slugify(s) {
  s = String(s).toLowerCase().replace(/&/g, ' and ');
  s = s.replace(/[’'`]/g, '');
  s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.replace(/-+/g, '-');
}

// ---- Trades: the same lookup as trades.resolve() in Python, plus the Google-category patterns from audit.py
const LOWER = {};
for (const k of Object.keys(TRADES)) LOWER[k.toLowerCase()] = k;
for (const [a, v] of Object.entries(ALIASES)) LOWER[a.toLowerCase()] = v;
export function resolveTrade(trade) {
  const t = String(trade == null ? '' : trade).split(/\s+/).filter(Boolean).join(' ').toLowerCase();
  if (!t) return null;
  const hit = LOWER[t] || LOWER[t.replace(/s+$/, '')];
  if (hit) return hit;
  for (const [rx, p] of CAT) if (rx.test(t)) return p;   // e.g. "Plumbing & Gas" -> Plumber
  return null;
}
// Any business that is not one of the trades gets the general layout: its own label ("Bookshop", "Physio") and, when given, its own services.
export const GENERAL = PACKS.GENERAL;
export const pack = (trade) => TRADES[resolveTrade(trade) || GENERAL];
export function generalLabel(trade) {
  const t = String(trade == null ? '' : trade).split(/\s+/).filter(Boolean).join(' ').slice(0, 32).trim();
  if (!t || resolveTrade(t) === GENERAL) return GENERAL;
  return t[0].toUpperCase() + t.slice(1);
}
export function customServices(text) {
  const names = [];
  for (const x of String(text == null ? '' : text).split(/[,;\n]/)) {
    const n = x.split(/\s+/).filter(Boolean).join(' ').slice(0, 40).trim();
    if (n && !names.some((y) => y.toLowerCase() === n.toLowerCase())) names.push(n[0].toUpperCase() + n.slice(1));
  }
  const list = names.slice(0, 5);
  if (list.length < 2) return null;
  const base = TRADES[GENERAL].services;
  return list.map((n, i) => ({ name: n, blurb: PACKS.SVC_BLURBS[i], inc: base[i].inc }));
}
export const knownTrade = (trade) => !!resolveTrade(trade);
export const TRADE_NAMES = Object.keys(TRADES).sort();

// ---- Names and text (ports of audit.clean_name, cap_name, good_quote)
const SMALL = new Set(['and', 'of', 'the', '&', 'n']);
const isUp = (w) => /[A-Za-z]/.test(w) && w === w.toUpperCase();
const isLow = (w) => /[A-Za-z]/.test(w) && w === w.toLowerCase();
const isAlpha = (w) => /^[A-Za-z]+$/.test(w);
export function cleanName(n) {
  n = String(n || '').replace(/麓/g, "'").replace(/’/g, "'").trim();
  n = n.replace(/\s*\((EC|REC)[^)]*\)/gi, '');
  n = n.replace(/\s+REC-?\d+/gi, '');
  n = n.replace(/\s*\((Sam|mobile mechanics?|mobile mechanic)\)/gi, '');
  n = n.replace(/\s+-\s+(by appointment only|electrician|concrete pumping|first rate roofing|carpentry,.*)$/i, '');
  n = n.replace(/\.com(\.au)?$/i, '');
  n = n.replace(/\s+(pty\.?\s*ltd\.?|pty|ltd|pvt\s+ltd|co\.?\s*ltd)\.?$/i, '').trim();
  n = n.replace(/\s+(pty\.?\s*ltd\.?)$/i, '').trim();
  n = n.replace(/(\w)&(\s)/g, '$1 &$2');
  const words = n.split(/\s+/).filter(Boolean);
  const fix = (w, i) => {
    if (SMALL.has(w.toLowerCase()) && i > 0) return w !== '&' ? w.toLowerCase() : w;
    if (isUp(w) && (w.length <= 3 || /[:.0-9]/.test(w))) return w;
    if (isUp(w) || isLow(w)) return w.slice(0, 1).toUpperCase() + w.slice(1).toLowerCase();
    return w;
  };
  const allcaps = isUp(n), alllow = isLow(n);
  const out = [];
  if (allcaps || alllow) {
    words.forEach((w, i) => {
      if (allcaps && w.length <= 3 && isAlpha(w) && !SMALL.has(w.toLowerCase()) && i === 0) out.push(w);
      else if (alllow && i === 0 && w.length <= 3 && isAlpha(w) && !['aj', 'my'].includes(w)) out.push(w.toUpperCase());
      else out.push(fix(w, i));
    });
  } else {
    words.forEach((w, i) => {
      if (isUp(w) && w.length > 3 && !/[:.0-9]/.test(w)) w = w.slice(0, 1) + w.slice(1).toLowerCase();
      else if (isLow(w.slice(0, 1)) && (i === 0 || !SMALL.has(w.toLowerCase()))) w = w.slice(0, 1).toUpperCase() + w.slice(1);
      out.push(w);
    });
  }
  n = out.join(' ').replace(/\s+/g, ' ').trim();
  n = n.replace(/^([A-Z][a-z])(?= )/, (m, g1) => (['my', 'me', 'we', 'go', 'up', 'on'].includes(g1.toLowerCase()) ? g1 : g1.toUpperCase()));
  return n;
}
const capName = (n) => { n = String(n || '').trim(); return n ? n[0].toUpperCase() + n.slice(1) : n; };
const goodQuote = (t) => { t = String(t || '').trim(); return t.length >= 25 && POS.test(t) && !NEG.test(t); };

function initials(n) {
  const w = n.split(/[^A-Za-z0-9]+/).filter((x) => x && !['and', 'the', 'of', 'co', 'services', 'pty', 'ltd', 'group'].includes(x.toLowerCase()));
  if (!w.length) return n.slice(0, 2).toUpperCase();
  if (w.length === 1) return (!isUp(w[0]) || w[0].length > 3) ? w[0].slice(0, 2).toUpperCase() : w[0].slice(0, 3);
  return (w[0][0] + w[1][0]).toUpperCase();
}

// A business that isn't a trade and has its own photos opens on its own photo, not our sample film.
function heroPhoto(html, url, name) {
  const fig = `<div class="stage ph"><div class="fl"><div class="panel"><img class="poster" src="${E(url)}" alt="${E(name)}"></div></div></div>\n</div>`;
  return html.replace(/<div class="stage"[\s\S]*?<script type="application\/json" class="stages">[\s\S]*?<\/script>/, () => fig)
    .replace(/<link rel="preload" as="image" href="[^"]*f72\.webp"[^>]*>\n/g, '');
}
function photo(p, w = 1600, h = 1000) {
  if (p.startsWith('~')) return `https://lh3.googleusercontent.com/gps-cs-s/${p.slice(1)}=w${w}-h${h}-k-no`;
  if (/^https?:\/\//.test(p)) return p;
  return `https://lh3.googleusercontent.com/${p}=w${w}-h${h}-k-no`;
}

// 'px:<id>' is a Pexels photo; the rest are Unsplash IDs (see stock.py).
export const photoUrl = (i, w, h) => i.startsWith('/') ? i : i.startsWith('px:') ? `https://images.pexels.com/photos/${i.slice(3)}/pexels-photo-${i.slice(3)}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${h}`
  : `https://images.unsplash.com/${i}?auto=format&fit=crop&w=${w}&h=${h}&q=70`;
function stock(trade, w = 1600, h = 1000, m = 'AU') {
  const k = resolveTrade(trade) || '';
  const ids = (MSTOCK[m] || {})[k] || STOCK[k] || STOCK[GENERAL];
  return ids.map((i) => photoUrl(i, w, h));
}

function cleanReview(t) {
  t = String(t).replace(/\s+/g, ' ').trim().replace(/…+$/, '').trim();
  if (t.length > 60 && !/[.!?)]$/.test(t)) {
    const m = [...t.matchAll(/[.!?](\s|$)/g)];
    const last = m.length ? m[m.length - 1] : null;
    const end = last ? last.index + last[0].length : 0;
    if (last && end > 50) t = t.slice(0, end).trim();
    else { const k = t.lastIndexOf(' '); t = (k > 0 ? t.slice(0, k) : t) + '…'; }
  }
  return t;
}

// A long Google review is cut down to its best run of sentences, so one stray "but" or "issue" in a five-star
// review doesn't throw the whole thing out. Short reviews that already read well are left alone.
function bestPart(t) {
  if (goodQuote(t) && t.length <= 280) return t;
  const parts = t.split(/(?<=[.!?])\s+/);
  const start = parts.findIndex((x) => POS.test(x) && !NEG.test(x));
  if (start < 0) return '';
  let out = '';
  for (const x of parts.slice(start)) {
    if (NEG.test(x) || (out && out.length + 1 + x.length > 280)) break;
    out = out ? out + ' ' + x : x;
  }
  if (out.length > 280) { const cut = out.slice(0, 280); const k = cut.lastIndexOf(' '); out = (k > 0 ? cut.slice(0, k) : cut) + '…'; }
  return out.length >= 25 ? out : '';
}

function tel(p, m = 'AU') {
  const d = String(p).replace(/\D/g, '');
  if (String(p).trim().startsWith('+')) return '+' + d;
  if (m === 'US') return d.length === 11 && d[0] === '1' ? '+' + d : '+1' + d;
  return d.startsWith('0') ? '+' + MARKETS[m].cc + d.slice(1) : '+' + d;
}

// Small deterministic hash, standing in for md5(slug) % 3 in the Python version (the API passes the real one).
function seedOf(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const STARS = '<span class="stars" aria-hidden="true">' + I.star.repeat(5) + '</span>';

function H1(pk, d, seed) {
  const { rating, reviews: n, town } = d;
  if (rating >= 4.8 && n >= 5) {
    const v = [rating >= 4.95 ? `${E(town)}'s <em>5-star</em> ${E(pk.noun)}.` : `${E(town)}'s <em>${f1(rating)}-star</em> ${E(pk.noun)}.`,
      `Rated <em>${f1(rating)}</em> by ${E(town)} locals.`,
      `The ${E(pk.noun)} ${E(town)} <em>recommends</em>.`];
    return v[seed % 3];
  }
  return E(pk.head);
}

// json.dumps as Python writes it (", " and ": " separators, non-ASCII escaped), so both builders give the same page.
function pyJson(v) {
  if (v && v.__float != null) return Number.isInteger(v.__float) ? v.__float.toFixed(1) : String(v.__float);
  if (Array.isArray(v)) return '[' + v.map(pyJson).join(', ') + ']';
  if (v && typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => pyJson(k) + ': ' + pyJson(x)).join(', ') + '}';
  if (typeof v === 'string') return JSON.stringify(v).replace(/[\u007f-\uffff]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  return JSON.stringify(v);
}
function ld(c) {
  const d = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: c.name, telephone: c.phone,
    address: { '@type': 'PostalAddress', addressLocality: c.town, addressRegion: c.state, addressCountry: MARKETS[c.m].country }, areaServed: c.town };
  if (c.rating && c.reviews) d.aggregateRating = { '@type': 'AggregateRating', ratingValue: { __float: c.rating }, reviewCount: c.reviews };
  return '<script type="application/ld+json">' + pyJson(d).replace(/<\//g, '<\\/') + '</script>';
}

const ASSET = '/demo/_/';

function page(c, title, desc, body, active = '') {
  const L = c.L, M = MARKETS[c.m];
  const nav = [['services', 'services/', 'Services'], ['reviews', 'reviews/', 'Reviews'], ['about', 'about/', 'About'], ['contact', 'contact/', 'Contact']]
    .map(([k, href, lab]) => `<a href="${c.base}${href}"${k === active ? ' aria-current=page' : ''}>${lab}</a>`).join('');
  const svcLinks = c.services.map((s) => `<li><a href="${c.base}services/${s.slug}/">${E(s.name)}</a></li>`).join('');
  const licLine = c.lic ? `<li>${E(c.lic)}</li>` : (c.licNeeded && !c.live ? `<li class="licph">${E(c.licPh)} added before going live</li>` : '');
  const mark = c.logo ? `<span class="mark logo"><img src="${E(c.logo)}" alt=""></span>` : `<span class="mark"><span>${E(c.ini)}</span></span>`;
  return `<!doctype html><html lang="${M.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(title)}</title><meta name="description" content="${E(desc)}"><meta name="robots" content="${c.live ? 'index,follow' : 'noindex,nofollow'}">
<meta name="theme-color" content="${c.ink}"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23${c.ink.slice(1)}'/%3E%3Ccircle cx='52' cy='52' r='16' fill='%23${c.accent.slice(1)}'/%3E%3C/svg%3E">
<meta property="og:title" content="${E(c.name)}"><meta property="og:description" content="${E(desc)}">${c.ph.length ? `<meta property="og:image" content="${c.ph[0]}">` : ''}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${ASSET}site.css?v=9">
<style>:root{--a:${c.accent};--ink:${c.ink}}</style>${ld(c)}</head><body class="g-${c.group}${body.includes('<section class="open"') ? ' has-open' : ''}">
${c.live ? '' : `<div class="fx"><div class="wrap"><span><b>Preview built for ${E(c.name)}</b> <span class="t2">by Flowxel${!c.stock ? (c.fromSite ? ', using your current website' : ', using your public Google profile') : ''}. Your logo, photos and prices go in before it&#39;s live.</span></span><a class="go" href="https://flowxel.com/pay?site=${c.slug}">Make it yours →</a></div></div>`}
<header class="hd"><div class="wrap"><a class="brand" href="${c.base}">${mark}<span>${E(c.name)}<small>${E(c.tradeLabel)} · ${E(c.town)}</small></span></a>
<nav class="nav" id="nav">${nav}</nav><a class="btn" href="tel:${c.tel}">${I.phone}${E(c.phone)}</a>
<button class="burger" aria-label="Menu" aria-controls="nav" aria-expanded="false"><i></i><i></i><i></i></button></div></header>
<main>${body}</main>
<footer class="ft"><div class="wrap"><div class="cols">
<div><a class="brand" href="${c.base}" style="color:#fff">${mark}<span>${E(c.name)}</span></a><p style="margin-top:16px;max-width:320px">${E(c.sub)}</p></div>
<div><h4>Services</h4><ul>${svcLinks}</ul></div>
<div><h4>Company</h4><ul><li><a href="${c.base}about/">About</a></li><li><a href="${c.base}reviews/">Reviews</a></li><li><a href="${c.base}contact/">${L('Free quote')}</a></li>${c.live ? `<li><a href="${c.base}privacy/">Privacy</a></li>` : ''}</ul></div>
<div><h4>Contact</h4><ul><li><a href="tel:${c.tel}">${E(c.phone)}</a></li><li>${E(c.townState)} &amp; ${L('surrounds')}</li>${c.abn && M.abn ? `<li>ABN ${E(c.abn)}</li>` : ''}${licLine}${c.badges.map((b) => `<li>${E(b)}</li>`).join('')}</ul></div>
</div><div class="base"><span>© ${E(c.name)}</span>${c.live ? '<span>Website by <a href="https://flowxel.com" style="text-decoration:underline">Flowxel</a></span>' : `<span>Preview by <a href="https://flowxel.com" style="text-decoration:underline">Flowxel</a>. ${c.stock ? 'Sample photos shown until your own are added.' : c.fromSite ? 'Photos are from this business&#39;s current website.' : 'Photos and reviews are from this business&#39;s Google profile.'}</span>`}</div></div></footer>
<div class="mbar"><a class="c" href="tel:${c.tel}">${I.phone}Call</a><a class="k" href="${c.base}contact/">${L('Free quote')}</a></div>
<div class="lb" role="dialog" aria-label="Photo"><img alt=""></div>
<i class="cur" aria-hidden="true">${c.cur}</i><a class="fcta" href="${c.base}contact/">${L('Get a free quote')} ${I.arr}</a><script src="${ASSET}site.js?v=9" defer></script></body></html>`;
}

function quoteForm(c) {
  const L = c.L, M = MARKETS[c.m];
  const svc = c.services.map((s, i) => `<label class="opt"><input type="radio" name="j" value="${E(s.name)}"${i === 0 ? ' checked' : ''}><span>${E(s.name)}</span></label>`).join('');
  const urg = URG[c.group].map(L).map((u, i) => `<label class="opt"><input type="radio" name="u" value="${E(u)}"${i === 1 ? ' checked' : ''}><span>${E(u)}</span></label>`).join('');
  const live = c.live ? ` data-action="/api/site-lead" data-site="${c.slug}"` : '';
  return `<form class="qf wiz" action="#" novalidate data-step="1"${live}>
<div class="prog"><i></i></div><p class="stepno"><b>1</b> of 3</p>
<fieldset data-s="1"><legend>What do you need?</legend><div class="opts">${svc}<label class="opt"><input type="radio" name="j" value="Something else"><span>Something else</span></label></div></fieldset>
<fieldset data-s="2" hidden><legend>When do you need it?</legend><div class="opts">${urg}</div><label>${M.area}<input name="s" placeholder="${E(c.town)}"></label><label>Anything we should know?<textarea name="d" rows="2" placeholder="A short description helps us quote faster"></textarea></label></fieldset>
<fieldset data-s="3" hidden><legend>Where can we reach you?</legend><label>Name<input name="n" autocomplete="name"></label><label>Phone<input name="p" type="tel" autocomplete="tel" inputmode="tel"></label>${c.live ? '<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>' : ''}</fieldset>
<div class="navs"><button class="btn ghost2" type="button" data-back hidden>Back</button><button class="btn" type="button" data-next>Next ${I.arr}</button><button class="btn" type="submit" hidden>${L('Get my free quote')} ${I.arr}</button></div>
${c.live ? `<p class="note">Goes straight to ${E(c.name)}. Your details are only used to reply to you (<a href="${c.base}privacy/" style="text-decoration:underline">privacy</a>).</p>
<div class="ok"><div class="tickc">${I.check}</div><h3>Thanks, request sent.</h3><p class="note" style="margin-top:8px">${E(c.firstWord)} will be in touch soon. Need it sooner? Call <a href="tel:${c.tel}" style="text-decoration:underline">${E(c.phone)}</a>.</p></div></form>` : `<p class="note">${L('On the live site this goes straight to')} ${E(c.name)} ${L('by SMS and email.')}</p>
<div class="ok"><div class="tickc">${I.check}</div><h3>Thanks, request sent.</h3><p class="note" style="margin-top:8px">This is a preview, so nothing was sent. On the live site ${E(c.firstWord)} gets it instantly.</p></div></form>`}`;
}

function cta(c) {
  const L = c.L;
  return `<section class="s"><div class="wrap"><div class="cta r"><div><span class="eyebrow">${L('Free quote')}</span><h2 style="margin-top:14px">Tell us about the job.</h2>
<p class="lead">Send a few details and we'll get back to you with a time and a clear price. Prefer to talk? Call now.</p>
<div class="ph"><span style="color:rgba(255,255,255,.6);font-size:14px">Call ${E(c.name)}</span><a href="tel:${c.tel}">${E(c.phone)}</a></div></div>${quoteForm(c)}</div></div></section>`;
}

function quotesHtml(quotes, k = 3) {
  return quotes.slice(0, k).map(([name, text]) => {
    const ini = (name.slice(0, 1) || 'G').toUpperCase();
    return `<div class="q r"><p>“${E(text)}”</p><cite><span class="av">${E(ini)}</span>${name ? E(name) : 'Google review'} · ${I.g.replace('<svg', '<svg width=16 height=16')}</cite></div>`;
  }).join('');
}

function licLabel(key, state) {
  if (key === 'Electrician') return { VIC: 'REC', WA: 'EC', QLD: 'Electrical Contractor Licence', SA: 'Licence No.', TAS: 'Electrical Contractor Licence' }[state] || 'Licence No.';
  if (key === 'Air conditioning') return 'ARCtick Licence';
  if (key === 'Locksmith') return 'Security Licence';
  if (key === 'Solar') return 'Electrical Licence';
  if (state === 'QLD') return 'QBCC Licence';
  return 'Licence No.';
}
function licFromName(n) {
  const m = String(n).match(/\b(REC|EC)[\s-]?(\d{4,6})\b/i);
  return m ? [m[1].toUpperCase(), m[2]] : null;
}

const fact = (a, b, k) => `<div class="fact"><span class="ic">${ICONS[UI[k]]}</span><b>${a}</b><span>${b}</span></div>`;

// Home page v9. Mirrors home() in tools/demo-builder/v9.py slot for slot; parity.py compares the two.
const VID9 = (u) => `<video muted loop playsinline preload="none" aria-hidden="true" data-src="${u}"></video>`;
const copyFor = (key, m) => Object.assign({}, V9.COPY[key], (V9.MCOPY[m] || {})[key]);
// Wordmark for a business with no logo: the name on two balanced lines (second in the trade colour) over the town.
function lockup(name, town) {
  const w = name.split(' ');
  let k = 0, best = null;
  for (let i = 1; i < w.length; i++) {
    const m = Math.max(w.slice(0, i).join(' ').length, w.slice(i).join(' ').length);
    if (best === null || m < best) { k = i; best = m; }
  }
  if (!k) return `<span class="lk"><b>${E(name)}</b><small>${E(town)}</small></span>`;
  return `<span class="lk"><b>${E(w.slice(0, k).join(' '))}</b> <i>${E(w.slice(k).join(' '))}</i><small>${E(town)}</small></span>`;
}

function v9Slots(c, key, pk, x) {
  const mk = c.m || 'AU', cp = Object.assign(copyFor(key, mk), pk.v9 || {}), town = c.town;
  let ex = V9.EXTRA[key] || {};
  if (ex.dir && (V9.MKT[mk] || []).includes(ex.dir.split('/').slice(-2)[0])) {
    const d = ex.dir + mk.toLowerCase() + '/';
    ex = Object.assign({}, ex, { svc: [1, 2, 3, 4, 5].map((i) => [d + 's' + i + '.webp', '']), aerial: [d + 'where.webp', ''] });
  }
  if ((ex.rows_own && !c.stock) || (c.live && c.own)) ex = Object.assign({}, ex, { svc: null });   // a live site with the client's own photos shows those on its services
  const Lx = c.L || ((s) => s);   // the market's words (US, UK); Australian text passes through unchanged
  const T = (s) => E(Lx(s.replaceAll('{town}', town).replaceAll('{label}', c.tradeLabel)));
  const ph = c.ph, base = c.base, film = x.film;
  const pick = (k) => (ph.length ? ph[k % ph.length] : '');
  const stages = (ex.stages || x.chapters.map(([a, b, t]) => [a + ' ' + b, t])).map(([a, b]) => [Lx(a), Lx(b)]);
  const ticks = (ex.ticks || x.chapters.map(([a]) => a.replace(/[,.]+$/, ''))).map(Lx), words = cp.words.map(Lx);
  const last = x.frames - 1;
  const pos = [0, Math.floor(last / 3) + 1, Math.floor(last * 2 / 3), last];
  const svc = c.services;   // five on a demo. A live site has every service the customer offers, and its home page shows the first five
  const std = (s) => (ex.svc && s.at != null && s.at < ex.svc.length ? ex.svc[s.at] : null);   // our picture and clip for a standard service
  const simg = svc.map((s, i) => (std(s) ? std(s)[0] : pick(i + 1)));
  const rows = svc.slice(0, 5).map((s, i) => `    <a class="row" href="${base}services/${s.slug}/" data-img="${i}">` + (simg[i] ? `<img class="th" src="${E(simg[i])}" alt="" loading="lazy">` : '')
    + `<h3>${E(s.name)}</h3><p>${E(s.blurb)}</p><span class="ar">${V9.ARROW}</span></a>`).join('\n');
  let flo = simg.every(Boolean) ? simg.map((u) => `<img src="${E(u)}" alt="">`).join('') : '';
  if (flo && ex.svc) flo += svc.map(std).filter((u) => u && u[1]).map((u) => `<video muted loop playsinline preload="none" data-v="${u[1]}"></video>`).join('');
  const [bh, bp] = cp.band;
  const bm = ex.band
    ? `<img src="${ex.band[0]}" alt="" loading="lazy"><video muted loop playsinline preload="none" aria-hidden="true" data-src="${ex.band[1]}" data-scrub="${ex.band[2]}"></video>`
    : `<img src="${film}f72.webp" srcset="${film}m/f72.webp 540w, ${film}f72.webp 1600w" sizes="100vw" alt="" loading="lazy">` + VID9(film + 'hero.mp4');
  const band = `<section class="dive"><div class="dive-m">${bm}</div>\n  <div class="w"><h2>${T(bh)}</h2><p>${T(bp)}</p></div>\n</section>`;
  let reel = '';
  if (ex.reel) {
    const r = ex.reel;
    // an exploded view (r[4]): the film pulls a thing apart, and each part's name sits at its place across the frame
    const parts = r.length > 4 ? '<ol class="reel-p">' + r[4].map(([px, n]) => `<li style="left:${px}%">${E(Lx(n))}</li>`).join('') + '</ol>' : '';
    reel = `  <div class="reel${parts ? ' x' : ''}"><img src="${r[0]}" alt="" loading="lazy"><video muted playsinline preload="none" aria-hidden="true" data-src="${r[1]}" data-scrub="${r[2]}" data-once></video><span class="reel-tag">${E(parts ? Lx(r[3]) : r[3])}</span>${parts}</div>\n`;
  }
  let reviews = '';
  if (x.quotes.length) {
    const qs = x.quotes.slice(0, 3).map(([n, t]) => `<figure><blockquote>${E(t.slice(0, 260))}${t.length > 260 ? '…' : ''}</blockquote><figcaption>${E(n || (c.ownReviews ? 'Customer' : 'Google review'))}</figcaption></figure>`).join('');
    const score = c.rating ? `<p class="rv-s"><b>${f1(c.rating)}</b> on Google, from ${c.reviews} reviews</p>` : c.ownReviews ? '' : '<p class="rv-s">From their Google reviews</p>';
    reviews = `<section class="rv"><div class="w"><div class="rv-h"><h2>What customers say</h2>${score}</div><div class="rv-l">${qs}</div><a class="b o" href="${base}reviews/">All reviews</a></div></section>\n\n`;
  }
  let gallery = '';
  if (x.raw >= 3) gallery = '<section class="gl"><div class="w"><h2>Recent jobs</h2><div class="gl-g">' + x.gal.map(([u, a]) => `<img src="${E(u)}" alt="${E(a)}" loading="lazy">`).join('') + '</div>' + (c.work ? `<a class="b o jl" href="${base}our-work/">See all our work</a>` : '') + '</div></section>\n\n';
  const mine = ex.own && !c.stock;   // a real business's own photos go in the close-up and wide slots
  const vid = (u) => (u ? VID9(u) : '');
  const aerial = ex.aerial && !mine ? `<img src="${ex.aerial[0]}" alt="" loading="lazy">` + vid(ex.aerial[1]) : (ph.length ? `<img src="${E(pick(3))}" alt="" loading="lazy">` : '');
  const stV = ex.st_v && !mine ? `<img src="${ex.st_v[0]}" alt="" loading="lazy">` + vid(ex.st_v[1]) : (ph.length ? `<img src="${E(pick(0))}" alt="" loading="lazy">` : '');
  const faqs = pk.faq.length > 3 ? pk.faq : pk.faq.concat([V9.TOWN_FAQ]);
  const night = ex.night;
  const extraLi = (c.abn && MARKETS[c.m || 'AU'].abn ? `<li>ABN ${E(c.abn)}</li>` : '') + (c.lic ? `<li>${E(c.lic)}</li>` : (c.licNeeded && !c.live ? `<li class="licph">${E(c.licPh || 'Licence no.')} added before going live</li>` : ''))
    + (c.hours ? `<li>${E(c.hours)}</li>` : '') + (c.insured ? '<li>Public liability insurance</li>' : '');   // live sites only
  const v = {
    title: E(x.title), desc: E(x.desc), ink6: c.ink.slice(1), accent6: c.accent.slice(1), accent: c.accent, ink: c.ink,
    deep: key === 'Pools' ? '#062A3A' : c.ink, ld: x.ld, film, frames: String(x.frames), last: String(last),
    cur: c.cur, name: E(c.name), fx_note: c.stock ? '' : c.fromSite ? ', using your current website' : ', using your public Google profile', slug: c.slug, base,
    mark: c.logo ? `<span class="mark logo"><img src="${E(c.logo)}" alt=""></span>` : `<span class="mark tr v${c.slug.length % 3}">${c.cur}</span>`,
    brand: c.logo ? E(c.name) : lockup(c.name, x.townState),
    tel: c.tel, phone: E(c.phone), where: `${E(c.tradeLabel)} in ${E(x.townState)}`, h1: T(cp.h1), lede: T(cp.lede),
    proof: c.rating ? `<p class="hx-r"><b>${f1(c.rating)}</b> on Google, from ${c.reviews} reviews</p>` : '',
    water: ex.water ? ' data-water' : '', hint: E(ex.hint || V9.HINT[0]), hint_m: E(ex.hint_m || V9.HINT[1]),
    panel_label: E(ex.panel || `${c.tradeLabel} job from start to finish. Drag or use the slider below to move through it.`),
    now_h: E(stages[stages.length - 1][0]), now_p: E(stages[stages.length - 1][1]),
    ticks: ticks.map((t, i) => `<li data-f="${pos[i]}">${E(t)}</li>`).join(''),
    stages: JSON.stringify(stages).replace(/</g, '\\u003c'),
    st_lead: T(cp.lead), rot: words.map((w) => `<span>${E(w)}</span>`).join(''),
    rot_sr: E(words.slice(0, -1).map((w) => w.replace(/\.+$/, '')).join(', ') + ' and ' + words[words.length - 1]),
    st_p: T(cp.st).replaceAll('[[', '<mark>').replaceAll(']]', '</mark>'), st_v: stV, rows, float: flo, band, reviews,
    reel, steps: x.steps.map(([a, b]) => `    <li><h3>${E(Lx(a))}</h3><p>${E(Lx(b))}</p></li>`).join('\n'), gallery, aerial, town: E(town),
    faq: faqs.map(([q, a]) => `    <details><summary>${T(q)}</summary><p>${T(a)}</p></details>`).join('\n'),
    q_cls: night ? ' bg' : '',
    q_bg: night ? `  <div class="q-bg" aria-hidden="true"><img src="${night[0]}" alt="" loading="lazy"><video muted loop playsinline preload="none" data-src="${night[1]}"></video></div>\n` : '',
    q_h2: T(cp.q), chips: svc.slice(0, 5).map((s) => `    <a class="chip" href="${base}contact/?j=${enc9(s.name)}">${E(s.name)}</a>`).join('\n'),
    sub: E(c.sub), svc_links: c.services.map((s) => `<li><a href="${base}services/${s.slug}/">${E(s.name)}</a></li>`).join(''),
    town_state: E(x.townState), extra_li: extraLi,
    base_note: c.stock ? 'Sample photos shown until your own are added.' : c.fromSite ? 'Photos are from this business&#39;s current website.' : 'Photos and reviews are from this business&#39;s Google profile.',
  };
  // A business that isn't a trade and has its own photos opens on its own photo (heroPhoto in build), not on our sample film.
  const sc = key === GENERAL && x.rawPh ? null : V9.SCROLL[film];
  v._sc = !!sc;
  if (sc) {
    Object.assign(v, { sf: film + 's/', sfn: String(sc.n), sfnm: String(sc.nm), sfsecs: sc.secs, at2: sc.at[0], at3: sc.at[1], at4: sc.at[2] });
    for (let i = 0; i < 4; i++) { v['t' + (i + 1)] = E(ticks[i]); v['s' + (i + 1) + 'h'] = E(stages[i][0]); v['s' + (i + 1) + 'p'] = E(stages[i][1]); }
  }
  v._simg = simg; v._vids = svc.map((s) => (std(s) ? std(s)[1] : ''));
  return v;
}
const fill9 = (t, v) => t.replace(/\{\{(\w+)\}\}/g, (m, k) => v[k]);
function locTemplate(Lx, tpl) {
  const part = (t) => t.split(/(\{\{\w+\}\})/).map((p) => (p.startsWith('{{') ? p : Lx(p))).join('');
  return tpl.replace(/(<(?!style|script)[^<>]*>)([^<>]+)(?=<)/g, (m, a, b) => a + part(b));
}
// Every page of a demo, by path. Mirrors pages() in tools/demo-builder/v9.py.
function v9Pages(c, key, pk, x) {
  const v = v9Slots(c, key, pk, x);
  const Lx = c.L || ((s) => s);
  const au = (c.m || 'AU') === 'AU';
  const P = {};
  for (const k of Object.keys(V9.INNER)) P[k] = au ? V9.INNER[k] : locTemplate(Lx, V9.INNER[k]);
  const base = c.base, town = c.town, name = c.name, svc = c.services;
  const simg = v._simg, vids = v._vids, quotes = x.quotes;
  const tpl = v._sc ? V9.TEMPLATE_F : V9.TEMPLATE;
  const out = { '': fill9(au ? tpl : locTemplate(Lx, tpl), v) };
  const pg = (part, title, desc, extra) => fill9(P.head + '<main>\n' + P[part] + '</main>' + P.tail, Object.assign({}, v, { title: E(title), desc: E(desc) }, extra));
  const th = (i) => (simg[i] ? `<img class="th" src="${E(simg[i])}" alt="" loading="lazy">` : '');
  const fig = (n, t) => `<figure><blockquote>${E(t)}</blockquote><figcaption>${E(n || (c.ownReviews ? 'Customer' : 'Google review'))}</figcaption></figure>`;
  const hasInc = (s) => s.inc && s.inc.length;
  const pr = (s) => (c.live && s.price ? ` <b class="pr">${E(s.price)}</b>` : '');   // prices only exist on a live site
  const rowsInc = svc.map((s, i) => `    <a class="row" href="${base}services/${s.slug}/" data-img="${i}">${th(i)}<h3>${E(s.name)}</h3><div class="rw"><p>${E(s.blurb)}${pr(s)}</p>`
    + (hasInc(s) ? '<ul>' + s.inc.map((z) => `<li>${E(z)}</li>`).join('') + '</ul>' : '') + `</div><span class="ar">${V9.ARROW}</span></a>`).join('\n');
  out['services/'] = pg('services', `Services | ${name}, ${x.noun} in ${town}`, c.sub, { rows_inc: rowsInc });
  svc.forEach((s, i) => {
    const media = (simg[i] ? `<img src="${E(simg[i])}" alt="${E(s.name)}">` : '') + (simg[i] && vids[i] ? VID9(vids[i]) : '');
    let inc = '';
    if (hasInc(s)) {
      inc = '<section class="inc"><div class="w">\n  <h2>' + E(Lx('What you get')) + '</h2>\n  <div><ul>' + s.inc.map((z) => `<li>${E(z)}</li>`).join('') + '</ul>\n  <p>'
        + E(Lx("Not sure it's what you need? Ring us and tell us what's going on. We'll tell you straight.")) + ` <a href="tel:${c.tel}">${E(c.phone)}</a></p></div>\n</div></section>\n\n`;
    }
    let sq = '';
    if (quotes.length) {
      sq = '<section class="rv"><div class="w"><div class="rv-h"><h2>' + E(Lx('What customers say')) + '</h2></div><div class="rv-l">' + quotes.slice(0, 2).map(([n, t]) => fig(n, t.slice(0, 260) + (t.length > 260 ? '…' : ''))).join('')
        + `</div><a class="b o" href="${base}reviews/">` + E(Lx('All reviews')) + '</a></div></section>\n\n';
    }
    const others = svc.map((o, k) => (k === i ? null : `    <a class="row" href="${base}services/${o.slug}/">${th(k)}<h3>${E(o.name)}</h3><p>${E(o.blurb)}</p><span class="ar">${V9.ARROW}</span></a>`)).filter(Boolean).slice(0, 5).join('\n');
    const done = jobsFor(c, s);
    if (done.length) sq = `<section class="jb"><div class="w"><h2>${E(s.name)} we've done</h2><div class="jobs">${done.map((j) => jobCard(c, j)).join('')}</div></div></section>\n\n` + sq;
    out[`services/${s.slug}/`] = pg('service', `${s.name} in ${town} | ${name}`, s.blurb,
      { s_name: E(s.name), s_blurb: E(s.blurb) + pr(s), s_enc: enc9(s.name), s_media: media, s_inc: inc, s_quotes: sq, s_others: others });
  });
  const licNo = c.lic ? E(c.lic.split(' ').slice(-1)[0]) : '', licLab = c.lic ? E(c.lic.split(' ').slice(0, -1).join(' ')) : '';
  const li = (a, b) => `<li><b>${a}</b><span>${b}</span></li>`;
  const facts = [];
  if (c.rating) facts.push([f1(c.rating), E(Lx('on Google, from')) + ` ${c.reviews} ` + E(Lx('reviews'))]);
  facts.push([E(town), E(Lx('and surrounds'))]);
  if (c.lic) facts.push([licNo, licLab]);
  // Their own answers. Only a live site has them.
  const more = [c.since && ['In business since', c.since], c.insured && ['Insured', 'Public liability insurance'], c.memberships && ['Member of', c.memberships], c.brands && ['Brands we use', c.brands]]
    .filter(Boolean).map(([a, b]) => li(a, E(b))).join('');
  const team = c.team ? `<section class="tm"><div class="w"><img src="${E(c.team)}" alt="The people behind ${E(name)}" loading="lazy"></div></section>\n\n` : '';
  out['about/'] = pg('about', `About | ${name}, ${x.noun} in ${town}`, `${name}, ${x.noun} in ${town}.`,
    { noun: (/^[aeiou]/i.test(x.noun) ? 'an ' : 'a ') + E(x.noun), facts: facts.map(([a, b]) => li(a, b)).join('') + more, gallery_top: team + v.gallery.replace('<section class="gl">', '<section class="gl top">') });
  let rvH1, rvLede;
  if (c.rating) { rvH1 = f1(c.rating) + ' ' + E(Lx('on Google')); rvLede = E(Lx('From')) + ` ${c.reviews} ` + E(Lx("reviews. Here's some of what people wrote.")); }
  else if (quotes.length) { rvH1 = E(Lx('What customers say')); rvLede = E(Lx(c.ownReviews ? 'In their own words.' : 'Straight from their Google reviews.')); }
  else if (c.live) { rvH1 = E(Lx('Reviews')); rvLede = E(Lx('Find us on Google to read what customers say, or to leave a review of your own.')); }
  else { rvH1 = E(Lx('Reviews')); rvLede = E(Lx("This is a preview. Once the site's live, your Google rating and reviews show up here by themselves.")); }
  let rvBody = '';
  if (c.live && !quotes.length) rvBody = `<section class="rv all"><div class="w"><a class="b o" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${x.mapq}">` + E(Lx('See us on Google')) + '</a></div></section>\n\n';
  if (quotes.length) {
    rvBody = '<section class="rv all"><div class="w"><div class="rv-l">' + quotes.map(([n, t]) => fig(n, t)).join('')
      + `</div><a class="b o" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${x.mapq}">` + E(Lx(c.ownReviews ? 'See us on Google' : 'Read them all on Google')) + '</a></div></section>\n\n';
  }
  out['reviews/'] = pg('reviews', `Reviews | ${name}, ${x.noun} in ${town}`, `What customers say about ${name}.`, { rv_h1: rvH1, rv_lede: rvLede, rv_body: rvBody });
  const chip = (n, val, on) => `<label class="chip"><input type="radio" name="${n}" value="${E(val)}"${on ? ' checked' : ''}><span>${E(val)}</span></label>`;
  const ct = [li(E(town), E(Lx('and surrounds')))];
  if (c.lic) ct.push(li(licNo, licLab));
  if (c.hours) ct.push(li('Hours', E(c.hours)));
  if (c.areas) ct.push(li('Areas', E(c.areas)));
  if (c.email) ct.push(`<li><b><a href="mailto:${E(c.email)}">${E(c.email)}</a></b><span>Email</span></li>`);
  out['contact/'] = pg('contact', `Contact | ${name}, ${x.noun} in ${town}`, `Ring ${name} on ${c.phone} or send a message.`,
    { ct_facts: ct.join(''), f_svc: svc.map((s) => chip('j', s.name, false)).join(''), f_when: x.urg.map((u, k) => chip('u', Lx(u), k === 1)).join(''), mapq: x.mapq });
  if (c.live) {   // go-live only (no Python twin): privacy page, then every page loses its preview wording and gets the real form
    out['privacy/'] = pg('about', `Privacy | ${name}`, `How ${name} handles your details.`, {}).replace(/<main>[\s\S]*<\/main>/, () => '<main>\n<section class="ih"><div class="w"><div class="ih-t"><h1>Privacy</h1><p class="lede">'
      + E(Lx('How we handle your details.')) + `</p></div></div></section>\n<section class="pv"><div class="w">${x.privacy}</div></section>\n</main>`);
    if (c.work) out['our-work/'] = pg('about', `Our work | ${name}, ${x.noun} in ${town}`, `Real jobs by ${name} in ${town} and nearby.`, {}).replace(/<main>[\s\S]*<\/main>/, () => '<main>\n<section class="ih"><div class="w"><span class="where"><i></i>Our work</span><h1>Jobs we&#39;ve done</h1>'
      + `<div class="ih-s"><p class="lede">Our own jobs and our own photos.</p><div class="ctas"><a class="b" href="${base}contact/">Get a free quote</a><a class="b o" href="tel:${c.tel}">${E(c.phone)}</a></div></div></div></section>\n`
      + `<section class="jb"><div class="w"><div class="jobs">${c.jobs.map((j) => jobCard(c, j)).join('')}</div></div></section>\n</main>`);
    for (const k of Object.keys(out)) out[k] = liveV9(out[k], c);
  }
  return out;
}
// A job the customer told us about: its photo, what was done, where, and the service it belongs to.
const same = (a, b) => slugify(a) === slugify(b);
const jobsFor = (c, s) => (c.jobs || []).filter((j) => j.service && same(j.service, s.name)).slice(0, 6);
function jobCard(c, j) {
  const s = c.services.find((o) => j.service && same(j.service, o.name));
  const facts = [j.suburb && E(j.suburb), s && `<a href="${c.base}services/${s.slug}/">${E(s.name)}</a>`, j.product && 'Used: ' + E(j.product)].filter(Boolean);
  return `<figure class="job"><img src="${E(j.img)}" loading="lazy" alt="${E(j.what)}"><figcaption><b>${E(j.what)}</b>${facts.length ? `<span>${facts.join(' &middot; ')}</span>` : ''}</figcaption></figure>`;
}
// A live client site in the v9 design: the demo's pages with the preview bar, preview notes and placeholder form taken out.
export function liveV9(h, c) {
  const one = (re, to) => { if (!re.test(h)) throw new Error('live page: missing ' + re); h = h.replace(re, to); };
  one(/<meta name="robots" content="noindex,nofollow">/, '<meta name="robots" content="index,follow">');
  one(/<div class="fx">.*\n/, '');
  h = h.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Newsreader[^>]*>\n?/, '');   // the demo look's typefaces: a live site never uses them
  // what Google reads about the business: its real category, website, logo, a photo and its Google listing
  one(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => '<script type="application/ld+json">' + JSON.stringify(c.ldLive).replace(/</g, '\\u003c') + '</script>');
  if (c.ogImg) one(/<meta property="og:type" content="website">/, `$&<meta property="og:image" content="${E(c.ogImg)}"><meta name="twitter:card" content="summary_large_image">`);
  one(/<span>Preview by <a href="https:\/\/flowxel\.com">Flowxel<\/a>\.[^<]*<\/span>/, '<span>Website by <a href="https://flowxel.com">Flowxel</a></span>');
  one(/<\/ul><\/div>(\s*<div><h4>[^<]*<\/h4><ul><li><a href="tel:)/, `<li><a href="${c.base}privacy/">Privacy</a></li></ul></div>$1`);
  if (c.work) {   // the menu and the footer
    one(/<nav class="nav"><a href="[^"]*services\/">[^<]*<\/a>/, `$&<a href="${c.base}our-work/">Our work</a>`);
    one(/<li><a href="[^"]*about\/">[^<]*<\/a><\/li>/, `<li><a href="${c.base}our-work/">Our work</a></li>$&`);
  }
  if (c.areas) h = h.replace(/(<figcaption><b>[^<]*<\/b><span>)[^<]*(<\/span><\/figcaption><\/figure>\s*<div class="faq">)/, (m, a, b) => a + E(c.areas) + b);
  if (h.includes('class="job"') || h.includes('class="tm"') || h.includes(' jl"')) one(/<\/head>/, '<link rel="stylesheet" href="/demo/_/v9/work.css?v=1">\n</head>');
  if (h.includes('<form class="qf"')) {
    one(/<form class="qf" action="#" novalidate>/, `<form class="qf" action="#" novalidate data-action="/api/site-lead" data-site="${c.slug}">`);
    one(/(\s*)<button class="b" type="submit">/, '$1<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>$&');
    one(/<p class="note">[^<]*<\/p>/, `<p class="note">Goes straight to ${E(c.name)}. Your details are only used to reply to you (<a href="${c.base}privacy/">privacy</a>).</p>`);
    one(/<div class="ok" hidden>.*<\/div>/, `<div class="ok" hidden><h3>Sent. Thanks.</h3><p>${E(c.firstWord)} will be in touch soon. Need it sooner? Ring <a href="tel:${c.tel}">${E(c.phone)}</a>.</p></div>`);
  }
  return h;
}
const enc9 = (s) => encodeURIComponent(s);

export function build(lead, g = {}, opts = {}) {
  g = g || {};
  const key = opts.general ? GENERAL : resolveTrade(lead.Trade) || GENERAL;   // general: someone or something has decided this is not a trade ("Carpet store" would otherwise match a trade's pattern)
  const m = marketOf(lead);
  const Lx = (x) => loc(x, m);
  let pk = mpack(key, m);
  const std = pk.services;
  if (key === GENERAL) {   // not a trade: call it what it is, and list its own services when we were given them
    const label = opts.general ? String(lead.Trade || GENERAL).slice(0, 32) : generalLabel(lead.Trade);
    pk = Object.assign({}, pk, { noun: /^[A-Z]{2}/.test(label) ? label : label[0].toLowerCase() + label.slice(1), services: customServices(lead.Services) || pk.services });
    // Wording written for this one business (worker/ai-copy.js). Already checked there; anything it left out keeps the standard wording.
    const ai = opts.ai;
    if (ai) pk = Object.assign({}, pk, { head: ai.head || pk.head, sub: ai.sub || pk.sub, services: ai.services || pk.services, faq: ai.faq || pk.faq, v9: ai.copy || null });
    // Their own main colour, read from their website (worker/site-read.js makes sure white text reads on it).
    if (/^#[0-9A-Fa-f]{6}$/.test(String(opts.accent || ''))) pk = Object.assign({}, pk, { accent: String(opts.accent).toUpperCase() });
  }
  // A trade whose real services were worked out (worker/infer.js): each one takes the place of the standard service it is closest to, so its picture and icon still fit.
  if (key !== GENERAL && Array.isArray(opts.services)) pk = Object.assign({}, pk, { services: pk.services.map((s, i) => { const x = opts.services.find((y) => y.at === i); return x ? Object.assign({}, s, { name: x.name, blurb: x.blurb, inc: x.inc }) : s; }) });
  const L = opts.live || null;   // go-live build: { domain?, logo?, photos?: [url], prices?: [text per service], and the customer's own answers (details.js) with jobs[].img and team as urls }
  const D = cleanDetails(L);
  const places = areaNames(D.areas), near = L ? places.filter((p) => p.toLowerCase() !== String(lead.Town || '').trim().toLowerCase()).slice(0, 6) : opts.areas;
  if (key !== GENERAL && Array.isArray(near) && near.length && pk.faq.length <= 3) {
    const a = near, list = a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    pk = Object.assign({}, pk, { faq: pk.faq.concat([["I'm out of town. Will you come?", `We're in {town} and get around to ${list} too. Give us a ring and we'll tell you straight.`]]) });
  }
  // A live site lists what the customer really offers, however many. One of our standard services keeps its wording; any other gets one plain line.
  if (D.services.length) pk = Object.assign({}, pk, { services: D.services.map((n) => {
    const at = pk.services.findIndex((s) => slugify(s.name) === slugify(n));
    return at >= 0 ? Object.assign({}, pk.services[at], { at }) : { name: n, blurb: `${n} in ${String(lead.Town || '').trim()} and nearby. You get a price before we start.`, inc: [], at: null };
  }) });
  const name = cleanName(lead.Business);
  const town = String(lead.Town || '').trim(), state = String(lead.State || '').trim();
  const slug = slugify(lead.Business + ' ' + town);
  let rating = parseFloat(lead['Google rating']); if (!isFinite(rating)) rating = 0;
  let reviews = parseInt(parseFloat(lead['Google reviews']), 10); if (!isFinite(reviews)) reviews = 0;
  const raw = Array.isArray(g.ph) ? g.ph.slice() : [];
  const own = L && Array.isArray(L.photos) ? L.photos.filter(Boolean) : [];
  let ph = own.length ? own.slice() : raw.map((p) => photo(p));
  const isStock = !ph.length;
  if (isStock) ph = stock(key, 1600, 1000, m);
  let quotes = (g.q || []).filter(goodQuote).map((q) => ['', cleanReview(q)]);
  for (const r of g.rev || []) {
    const [n, t0] = Array.isArray(r) ? r : [r.n, r.t];
    const t = bestPart(cleanReview(t0 || ''));
    if (goodQuote(t) && quotes.every((x) => t.slice(0, 40) !== x[1].slice(0, 40))) quotes.push([capName(n), t]);
  }
  const ownReviews = !quotes.length && D.reviews.length > 0;   // only reviews they gave us: we can't say those are on Google
  for (const { name: n, text: t } of D.reviews) if (quotes.every((x) => t.slice(0, 40) !== x[1].slice(0, 40))) quotes.push([capName(n), t]);
  quotes = quotes.filter((q) => q[0]).concat(quotes.filter((q) => !q[0]));
  const abnYear = String(lead['ABN registered'] || '').slice(0, 4);
  const seed = opts.seed != null ? opts.seed : seedOf(slug);
  const services = pk.services.map((s, i) => Object.assign({ at: i }, s, { slug: slugify(s.name), icon: SVC_ICONS[key][(s.at == null ? i : s.at) % SVC_ICONS[key].length] },
    L && L.prices && String(L.prices[i] || '').trim() ? { price: String(L.prices[i]).trim().slice(0, 40) } : {}));
  const price = (s) => s.price ? `<span class="price">${E(s.price)}</span>` : '';
  const tradeLabel = pk.noun[0].toUpperCase() + pk.noun.slice(1);
  const phone = String(lead.Phone || '').trim();
  const townState = state ? `${town}, ${state}` : town;
  const ratingOk = rating >= 4.5 && reviews >= 3;
  if (!ratingOk) { rating = 0; reviews = 0; }
  const ln = licFromName(lead.Business) || (String(lead.Licence || '').trim() ? [null, String(lead.Licence).trim()] : null);
  const c = { slug, base: L ? `/site/${slug}/` : `/demo/${slug}/`, live: !!L, logo: (L && L.logo) || (/^https:\/\/[^\s"'<>]+$/.test(String(g.logo || '')) ? String(g.logo) : ''), name, ini: initials(name), firstWord: name.split(/\s+/)[0], town, state,
    phone, tel: tel(phone, m), m, L: Lx, abn: String(lead.ABN || '').trim(), accent: pk.accent, ink: pk.ink, sub: pk.sub,
    services, ph, own: own.length > 0, quotes, tradeLabel, stock: isStock, townState, group: pk.group, rating, reviews,
    cur: ICONS[CUR[pk.emoji] || TRADE_ICON[pk.emoji]],
    ownReviews, areas: D.areas, hours: D.hours, insured: D.insured, since: D.since, brands: D.brands, memberships: D.memberships, team: (L && L.team) || '',
    jobs: (L && Array.isArray(L.jobs) ? L.jobs.slice(0, 10) : []).map((j, i) => Object.assign({}, D.jobs[i], { img: (j && j.img) || '' })).filter((j) => j.img && j.what),
    fromSite: opts.from === 'site', lic: '', licNeeded: m === 'AU' ? LIC_TRADES.has(key) : MK.LIC_TRADES[m].includes(key) };
  c.work = c.jobs.length >= 3;   // one or two jobs would make a thin page, so those only show on their service's page
  const lab = m === 'AU' ? licLabel(key, state) : mlicLabel(key, state, m);
  if (ln && m !== 'AU' && !ln[0] && /[A-Za-z]{2}/.test(ln[1])) c.lic = ln[1];   // "Gas Safe 123456", "CSLB #1012345": shown as given
  else c.lic = ln ? (ln[0] || lab) + ' ' + ln[1] : '';
  c.licPh = m === 'AU' ? MARKETS[m].licno : lab;
  c.badges = String(lead.Accreditations || '').split(/[,;\n]/).map((b) => b.trim()).filter(Boolean).map((b) => b.slice(0, 40)).slice(0, 6);
  const em = String(lead.Email || '').trim();
  c.email = /^[^\s@<>"]+@[^\s@<>"]+\.[a-zA-Z]{2,}$/.test(em) ? em : '';
  const h1 = H1(pk, { rating, reviews, town }, seed);
  const svcH2 = h1 !== E(pk.head) ? E(pk.head) : `Everything we do around ${E(town)}.`;   // never repeat the hero line
  const topics = (g.tp || []).filter((t) => t.length > 4 && t.length < 40 && t.includes(' ')).slice(0, 6);
  const heroBg = ph.length ? `style="background-image:url('${ph[0]}')"` : '';
  const topQ = quotes[0] || null;
  let proof = '';
  if (ratingOk) {
    proof = `<div class="proof r"><div class="top"><span class="num">${f1(rating)}</span><div>${STARS}<div class="cnt">${reviews} Google review${reviews !== 1 ? 's' : ''}</div></div></div>
${topQ ? `<blockquote>“${E(topQ[1].slice(0, 170))}${topQ[1].length > 170 ? '…' : ''}”<cite>${E(topQ[0] || 'Google review')}</cite></blockquote>` : ''}</div>`;
  }
  const tickItems = services.map((s) => s.name).concat([`${town} & ${Lx('surrounds')}`, Lx('Free quotes')], rating ? [`${f1(rating)}★ on Google`] : []);
  const tick = '<span>' + tickItems.map(E).join('</span><span>') + '</span>';
  const card = (i, s) => {
    const pimg = ph.length ? ph[(i + 1) % ph.length] : '';
    const cls = 'card r' + (i < 2 ? ' w' : '') + (pimg ? '' : ' np');
    return `<a class="${cls}" href="${c.base}services/${s.slug}/"><div class="ph" ${pimg ? `style="background-image:url('${pimg}')"` : ''}></div><span class="arr">${I.arr}</span><div class="in"><span class="ic">${ICONS[s.icon]}</span><span class="n">0${i + 1}</span><h3>${E(s.name)}</h3><p>${E(s.blurb)}</p>${price(s)}</div></a>`;
  };
  const cards = services.slice(0, 5).map((s, i) => card(i, s)).join('');
  const steps = STEPS[pk.group].map(([a, b], k) => `<div class="step r"><span class="ic">${ICONS[STEP_ICONS[pk.group][k]]}</span><h3>${E(Lx(a))}</h3><p>${E(Lx(b))}</p></div>`).join('');
  let gal = '';
  if (own.length >= 3) {
    gal = '<section class="s"><div class="wrap"><div class="sh"><div><span class="eyebrow">Recent work</span><h2>Real jobs. Real photos.</h2></div><p class="lead">Some of ' + E(name) + "'s recent work.</p></div><div class=\"gal r\">" +
      own.slice(0, 5).map((p, i) => `<button data-full="${E(p)}" aria-label="Open photo ${i + 1}"><img src="${E(p)}" alt="Job photo ${i + 1} by ${E(name)}" loading="lazy"></button>`).join('') +
      '</div></div></section>';
  } else if (raw.length >= 3) {
    gal = '<section class="s"><div class="wrap"><div class="sh"><div><span class="eyebrow">Recent work</span><h2>Real jobs. Real photos.</h2></div><p class="lead">From ' + E(name) + "'s own Google profile.</p></div><div class=\"gal r\">" +
      raw.slice(0, 5).map((p, i) => `<button data-full="${photo(p, 2000, 1400)}" aria-label="Open photo ${i + 1}"><img src="${photo(p, 900, 700)}" alt="Job photo ${i + 1} by ${E(name)}" loading="lazy"></button>`).join('') +
      '</div></div></section>';
  }
  const facts = [];
  if (rating) facts.push([`<span data-count="${f1(rating)}">${f1(rating)}</span>★`, 'Google rating', 'rating']);
  if (reviews) facts.push([`<span data-count="${reviews}">${reviews}</span>`, 'Google reviews', 'reviews']);
  if (/^\d{4}$/.test(abnYear) && +abnYear <= 2024) facts.push([abnYear, 'In business since', 'since']);
  facts.push([E(town), state ? `Based locally, ${E(state)}` : 'Based locally', 'area']);
  const factsHtml = facts.slice(0, 4).map(([a, b, k]) => fact(a, b, k)).join('');
  const mapq = E(`${lead.Business} ${town} ${state}`).replace(/ /g, '+');
  const faq = pk.faq.map(([q, a]) => `<details><summary>${E(q)}</summary><p>${E(a)}</p></details>`).join('');
  let bigq = '';
  if (quotes.length) {
    bigq = `<section class="s dark"><div class="wrap bigq"><div class="r"><span class="eyebrow">What customers say</span>
<div class="score" style="margin-top:20px">${rating ? `<span data-count="${f1(rating)}">${f1(rating)}</span>` : '★'}<small>${reviews ? `Average from ${reviews} Google reviews.` : 'From Google reviews.'}<br>${STARS}</small></div>
${topics.length ? '<div class="tags">' + topics.map((t) => `<span class="tag">${E(t)}</span>`).join('') + '</div>' : ''}</div>
<div class="qs">${quotesHtml(quotes.length > 3 ? quotes.slice(1) : quotes, 3)}</div></div></section>`;
  }
  let rail = '';
  if (quotes.length >= 4) {
    const items = quotes.map(([n, t]) => `<div class="q"><p>“${E(t)}”</p><cite><span class="av">${E((n || 'G').slice(0, 1).toUpperCase())}</span>${E(n || 'Google review')}</cite></div>`).join('');
    rail = `<section class="s soft" style="padding:64px 0"><div class="wrap"><div class="sh r" style="margin-bottom:28px"><div><span class="eyebrow">Google reviews</span><h2 style="font-size:clamp(28px,3.4vw,40px)">More from happy customers.</h2></div></div></div><div class="rail" aria-label="Customer reviews"><div class="rail-in">${items}${items}</div></div></section>`;
  }
  // Each kind of trade gets its own home page: call-out trades lead with "what's wrong?", craft trades with their work,
  // booked services with a booking card, outdoor trades with big photos. The inner pages are shared.
  const grp = pk.group;
  const badge = `<span class="eyebrow badge">${ICONS[TRADE_ICON[pk.emoji]]}${E(tradeLabel)} · ${E(town)} & ${Lx('surrounds')}</span>`;
  const quoteBtn = `<a class="btn" href="${c.base}contact/">${Lx('Get a free quote')} ${I.arr}</a>`;
  const accr = c.badges.length ? '<div class="accr r">' + c.badges.map((b) => `<span>${I.check}${E(b)}</span>`).join('') + '</div>' : '';
  const callBtn = (cls) => `<a class="btn ${cls}" href="tel:${c.tel}">${I.phone}${E(phone)}</a>`;
  const tickRow = `<div class="tick" aria-hidden="true"><div>${tick}${tick}</div></div>`;
  const svcHead = `<div class="sh r"><div><span class="eyebrow">Services</span><h2>${svcH2}</h2></div><a class="btn dark" href="${c.base}services/">All services ${I.arr}</a></div>`;
  const svcSec = `<section class="s"><div class="wrap">${svcHead}<div class="cards">${cards}</div></div></section>`;
  const stepsSec = `<section class="s"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How it works</span><h2>Simple from the first call.</h2></div></div><div class="steps tl"><span class="tl-line"><i></i></span>${steps}</div></div></section>`;
  const areaSec = `<section class="s${gal ? ' soft' : ''}"><div class="wrap split"><div class="r"><span class="eyebrow">Service area</span><h2 style="margin-top:14px">Local to ${E(town)}.</h2><p class="lead" style="margin-top:16px">Based in ${E(townState)}, and working across the ${Lx('surrounding suburbs')}. Not sure if you're in the area? Just ask.</p><div class="facts">${factsHtml}</div></div>
<div class="map r"><iframe loading="lazy" title="Map of ${E(town)}" src="https://www.google.com/maps?q=${mapq}&output=embed"></iframe></div></div></section>`;
  const faqSec = `<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Questions</span><h2 style="margin-top:14px">Good to know.</h2></div><div class="r">${faq}</div></div></section>`;
  const tail = `${bigq}
${rail}
${stepsSec}
${gal}
${areaSec}
${faqSec}
${cta(c)}`;
  const pick = (k) => ph.length ? ph[k % ph.length] : '';
  // Cinematic layer (v7), same as gen.py: stock-photo previews open on a full-screen scroll film of the job going from
  // before to after, with a video band further down. Live sites with their own photos keep the photo hero and photo film.
  const FV = isStock && FILM[key] ? FILM[key] : '';
  const vid = '';
  const chapters = STEPS[grp].map(([a, b], k) => `<li><span class="n">0${k + 1}</span><span class="ic">${ICONS[STEP_ICONS[grp][k]]}</span><h3>${E(Lx(a))}</h3><p>${E(Lx(b))}</p></li>`).join('');
  const filmSrc = FV ? `data-src="${FV}" data-n="${FILM_FRAMES}"` : `data-ph="${E(ph.slice(0, 4).join('|'))}"`;
  const filmSec = (FV || ph.length) ? `<section class="film" ${filmSrc}><div class="film-stage"><canvas class="film-cv" aria-hidden="true"></canvas><div class="film-shade"></div><div class="wrap film-ui"><div class="film-head"><span class="eyebrow">How it works</span><h2>Simple from the <em>first call.</em></h2></div><ol class="film-ch">${chapters}</ol><div class="film-bar" aria-hidden="true"><i></i></div></div></div></section>` : stepsSec;
  let tailF, opener = '';
  if (FV) {
    const chs = FILM_CH[key] || [];
    const chLi = chs.map(([a, b, t], k) => `<li><span class="n">0${k + 1} <i>/ 0${chs.length}</i></span><h2>${E(a)} <em>${E(b)}</em></h2><p>${E(t)}</p></li>`).join('');
    opener = `<section class="open" data-src="${FV}" data-n="${FILM_FRAMES}"><div class="open-stage" style="background-image:url('${FV}f01.webp')">`
      + `<canvas class="open-cv" aria-hidden="true"></canvas><div class="open-shade"></div><div class="wrap open-ui">`
      + `<div class="open-t"><span class="open-k">${E(tradeLabel)} · ${E(town)}</span><h1>${h1}</h1><p class="sub">${E(pk.sub)}</p>`
      + `<div class="ctas">${quoteBtn}${callBtn('ghost')}</div></div><ol class="open-ch">${chLi}</ol></div>`
      + `<div class="open-rail" aria-hidden="true"><span>Scroll</span><b><i></i></b></div><span class="open-cue" aria-hidden="true">Scroll to watch</span></div></section>`;
    const band = `<section class="band"><video class="bgv" autoplay muted loop playsinline preload="none" aria-hidden="true"><source src="${FV}hero.mp4" type="video/mp4"></video>`
      + `<div class="wrap"><p class="band-q r">Local to ${E(town)}. <em>Proud of every job.</em></p><a class="btn" href="${c.base}contact/">Get a free quote ${I.arr}</a></div></section>`;
    tailF = tail.replace(stepsSec, band + stepsSec);
  } else tailF = tail.replace(stepsSec, filmSec);
  let home;
  if (grp === 'urgent') {
    const probs = mproblems(key, m).map(([lab, si]) => `<a class="prob" href="${c.base}contact/?j=${encodeURIComponent((services[si] || services[0]).name)}&amp;d=${encodeURIComponent(lab)}"><span class="ic">${ICONS[(services[si] || services[0]).icon]}</span><span>${E(lab)}</span>${I.arr}</a>`).join('');
    const lic = (c.lic ? `<div class="ti"><span class="ic">${ICONS[UI.lic]}</span><b>${E(c.lic)}</b><span>${MARKETS[m].licd} ${E(pk.noun)}</span></div>`
      : (c.licNeeded && !c.live ? `<div class="ti licph"><span class="ic">${ICONS[UI.lic]}</span><b>${E(c.licPh)}</b><span>Shown here once it&#39;s added</span></div>` : ''));
    const last = rating ? `<div class="ti"><span class="ic">${ICONS[UI.rating]}</span><b>${f1(rating)} on Google</b><span>From ${reviews} reviews</span></div>`
      : `<div class="ti"><span class="ic">${ICONS[UI.area]}</span><b>Local to ${E(town)}</b><span>And the ${Lx('surrounding suburbs')}</span></div>`;
    home = `<section class="hero hu${ph.length ? '' : ' nophoto'}"><div class="bg" ${heroBg}>${vid}</div><div class="wrap"><div>
${badge}<h1>${h1}</h1><p class="sub">${E(pk.sub)}</p>
<div class="ctas">${callBtn('call')}${quoteBtn.replace('class="btn"', 'class="btn ghost"')}</div>${accr}</div>
<div class="sos r"><span class="k">Tell us what&#39;s wrong</span><h2>What do you need help with?</h2><div class="probs">${probs}</div><p class="fine">Not on the list? <a href="${c.base}contact/">Send a quick request</a> or call <a href="tel:${c.tel}">${E(phone)}</a>.</p></div></div></section>
<section class="trust"><div class="wrap">${lic}<div class="ti"><span class="ic">${ICONS[STEP_ICONS.urgent[1]]}</span><b>Price agreed first</b><span>Before any work starts</span></div><div class="ti"><span class="ic">${ICONS[STEP_ICONS.urgent[3]]}</span><b>Left clean and tidy</b><span>We clean up after ourselves</span></div>${last}</div></section>
${svcSec}
${tailF}`;
  } else if (grp === 'craft') {
    const bento = [0, 1, 2].map((k) => `<div class="b b${k}"${pick(k) ? ` style="background-image:url('${pick(k)}')"` : ''}>${k === 0 ? vid : ''}</div>`).join('');
    home = `<section class="hero hc"><div class="wrap"><div class="hc-t">
${badge}<h1>${h1}</h1><p class="sub">${E(pk.sub)}</p>
<div class="ctas">${quoteBtn}${callBtn('line')}</div>${accr}${proof}</div>
<div class="bento r">${bento}<span class="chip">${ICONS[services[0].icon]}${E(services[0].name)}</span></div></div></section>
${tickRow}
${svcSec}
<section class="s soft"><div class="wrap split"><div class="r"><span class="eyebrow">Your quote</span><h2 style="margin-top:14px">No guesswork. No surprises.</h2><p class="lead" style="margin-top:16px">${Lx('Every quote is written down and itemised')}, so you know exactly what you&#39;re paying for before we start.</p><div class="ctas" style="margin-top:28px">${quoteBtn}</div></div>
<ul class="qinc r"><li>${I.check}<span><b>${Lx('Itemised price')}</b>${Lx('Materials and labour, line by line.')}</span></li><li>${I.check}<span><b>Start date and timeframe</b>When we can start and how long it takes.</span></li><li>${I.check}<span><b>Exactly what&#39;s included</b>And what isn&#39;t, in plain English.</span></li><li>${I.check}<span><b>${c.licNeeded ? Lx('Licence and insurance') : 'Insurance'}</b>Details on the quote, ready to check.</span></li></ul></div></section>
${tailF}`;
  } else if (grp === 'service') {
    const opts = services.map((s) => `<option>${E(s.name)}</option>`).join('');
    const when = URG.service.map(Lx).map((u, i) => `<label class="opt"><input type="radio" name="u" value="${E(u)}"${i === 0 ? ' checked' : ''}><span>${E(u)}</span></label>`).join('');
    const inc = services.map((s) => `<a class="ig r" href="${c.base}services/${s.slug}/"><span class="ic">${ICONS[s.icon]}</span><h3>${E(s.name)}</h3><ul>${s.inc.map((x) => `<li>${I.check}${E(x)}</li>`).join('')}</ul>${price(s)}<span class="more">Details ${I.arr}</span></a>`).join('');
    home = `<section class="hero hs"><div class="bg" ${heroBg}>${vid}</div><div class="wrap"><div class="hs-t">
${badge}<h1>${h1}</h1><p class="sub">${E(pk.sub)}</p>
<div class="ctas">${callBtn('line')}</div>${accr}${proof}</div>
<form class="book r" action="${c.base}contact/" method="get"><span class="k">Book in</span><h2>Find a time that suits.</h2>
<label>What do you need?<select name="j">${opts}</select></label><label>${Lx('Your suburb')}<input name="s" placeholder="${E(town)}"></label>
<fieldset><legend>When?</legend><div class="opts">${when}</div></fieldset><button class="btn" type="submit">Check a time ${I.arr}</button><p class="fine">Or call <a href="tel:${c.tel}">${E(phone)}</a></p></form></div></section>
${tickRow}
<section class="s"><div class="wrap">${svcHead}<div class="incg">${inc}</div></div></section>
${tailF}`;
  } else {
    const strip = services.map((s, i) => `<a class="st r" href="${c.base}services/${s.slug}/"><div class="ph"${pick(i + 1) ? ` style="background-image:url('${pick(i + 1)}')"` : ''}></div><div class="in"><span class="n">0${i + 1}</span><h3>${E(s.name)}</h3><p>${E(s.blurb)}</p>${price(s)}</div></a>`).join('');
    home = `<section class="hero ho${ph.length ? '' : ' nophoto'}"><div class="bg" ${heroBg}>${vid}</div><div class="wrap"><div>
${badge}<h1>${h1}</h1><p class="sub">${E(pk.sub)}</p>
<div class="ctas">${quoteBtn}${callBtn('ghost')}</div>${accr}</div>${proof}</div><span class="cue" aria-hidden="true"></span></section>
<section class="s strip"><div class="wrap">${svcHead}</div><div class="strip-in">${strip}</div></section>
${tailF}`;
  }
  if (FV) home = opener + home.replace(`<h1>${h1}</h1>`, `<h2 class="kick">${KICK[grp]}</h2>`).replace('<section class="hero ', '<section class="hero after ');
  const pages = {};
  // v9: demos get the "flagship" home for every trade (same slots and data as tools/demo-builder/v9.py). A live client site
  // keeps the v8 home above, which shows their own photos instead of our demo film.
  const v9x = { film: FILM[key] || '', frames: FILM_FRAMES, chapters: FILM_CH[key] || [], steps: (pk.v9 || {}).steps || STEPS[grp], quotes, raw: own.length || raw.length, rawPh: raw.length,
    gal: (own.length ? own.slice(0, 5) : raw.slice(0, 5).map((p) => photo(p, 900, 700))).map((u, i) => [u, (c.jobs.find((j) => j.img === u) || {}).what || `Job photo ${i + 1} by ${name}`]), ld: ld(c), title: `${name} | ${tradeLabel} in ${townState}`,
    desc: Lx(((pk.v9 || {}).lede || copyFor(key, m).lede).replaceAll('{town}', town) + ` Ring ${phone}.`), townState, urg: URG[grp], mapq, noun: pk.noun };
  if (L) pages[''] = page(c, `${name} | ${tradeLabel} in ${townState}`, `${pk.sub} Call ${phone}.`, home);
  const innerBg = (k) => ph.length ? `style="background-image:url('${ph[k % ph.length]}')"` : '';
  const pv = FV ? ` data-v="${FV}hero.mp4"` : '';
  const liImg = (i) => ph.length ? ` data-img="${ph[(i + 2) % ph.length]}"` : '';
  const phHero = (k, eyebrow, h, leadTxt, crumb = '') =>
    `<section class="ph-hero"${pv}><div class="bg" ${innerBg(k)}></div><div class="wrap"><div class="crumb"><a href="${c.base}">Home</a>${crumb}</div><h1>${h}</h1><p class="lead" style="color:rgba(255,255,255,.8)">${leadTxt}</p></div></section>`;
  const lst = services.map((s, i) => `<a href="${c.base}services/${s.slug}/" class="r"${liImg(i)}><span class="k">${ICONS[s.icon]}</span><div><h3>${E(s.name)}</h3><p>${E(s.blurb)}</p>${price(s)}</div><span class="arr" style="background:var(--soft);color:var(--ink);position:static">${I.arr}</span></a>`).join('');
  pages['services/'] = page(c, `Services | ${name}`, pk.sub, phHero(1, 'Services', 'Services', E(pk.sub), ' / Services') + `<section class="s"><div class="wrap"><div class="list">${lst}</div></div></section>` + cta(c), 'services');
  services.forEach((s, i) => {
    const others = services.filter((o) => o !== s).map((o) => `<li><a href="${c.base}services/${o.slug}/" style="text-decoration:underline">${E(o.name)}</a></li>`).join('');
    const pimg = ph.length ? ph[(i + 2) % ph.length] : '';
    const body = phHero(i + 2, '', E(s.name), E(s.blurb), ` / <a href="${c.base}services/">Services</a>`) + `
<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">What's included</span><h2 style="margin-top:14px">${E(s.name)} in ${E(town)}.</h2>${s.price ? `<p style="margin-top:14px">${price(s)}</p>` : ''}
<ul class="inc">${s.inc.map((x) => `<li>${E(x)}</li>`).join('')}</ul><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:32px"><a class="btn" href="${c.base}contact/">${Lx('Get a free quote')} ${I.arr}</a><a class="btn dark" href="tel:${c.tel}">${I.phone}Call ${E(phone)}</a></div></div>
<div class="r">${pimg ? `<div class="photo"><img src="${pimg}" alt="${E(s.name)} by ${E(name)}"></div>` : ''}<div style="margin-top:28px"><h3>Other services</h3><ul style="margin-top:12px;display:grid;gap:8px;padding-left:18px">${others}</ul></div></div></div></section>
${quotes.length ? '<section class="s dark"><div class="wrap"><div class="qs" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));display:grid">' + quotesHtml(quotes, 2) + '</div></div></section>' : ''}${cta(c)}`;
    pages[`services/${s.slug}/`] = page(c, `${s.name} in ${town} | ${name}`, s.blurb, body, 'services');
  });
  const allq = quotes.map(([n, t]) => `<div class="q"><p>“${E(t)}”</p><cite><span class="av">${E((n || 'G').slice(0, 1).toUpperCase())}</span>${E(n || 'Google review')}</cite></div>`).join('');
  const rvLead = rating ? `${f1(rating)} stars from ${reviews} Google reviews.` : 'What customers say on Google.';
  pages['reviews/'] = page(c, `Reviews | ${name}`, rvLead, phHero(0, '', 'Reviews', E(rvLead) + ' ' + STARS, ' / Reviews') + (quotes.length ? `<section class="s soft"><div class="wrap"><div class="rv">${allq}</div><p style="margin-top:20px"><a class="btn dark" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${mapq}">Read them all on Google ${I.arr}</a></p></div></section>` : '') + cta(c), 'reviews');
  const about = `<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">About us</span><h2 style="margin-top:14px">Local ${E(pk.plural)} who do it properly.</h2>
<p class="lead" style="margin-top:18px">${E(name)} is a ${E(pk.noun)} based in ${E(townState)}. ${E(pk.sub)}</p>
<p class="lead" style="margin-top:14px">You deal with the people doing the work, get a clear price up front, and the job is finished the way it was promised.</p>
<div class="facts">${factsHtml}</div></div><div class="r">${ph.length ? `<div class="photo"><img src="${ph[ph.length - 1]}" alt="${E(name)}"></div>` : ''}</div></div></section>
<section class="s soft"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How we work</span><h2>What you can expect.</h2></div></div><div class="steps tl"><span class="tl-line"><i></i></span>${steps}</div></div></section>${cta(c)}`;
  pages['about/'] = page(c, `About | ${name}`, `${name}, ${pk.noun} in ${town}.`, phHero(3, '', `About ${E(name)}`, E(pk.sub), ' / About') + about, 'about');
  const licFact = c.lic ? fact(E(c.lic.split(' ').slice(-1)[0]), E(c.lic.split(' ').slice(0, -1).join(' ')), 'lic') : '';
  const contact = `<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Contact</span><h2 style="margin-top:14px">${Lx('Get a free quote')}.</h2><p class="lead" style="margin-top:16px">Send the form and we'll get back to you, or call now for a faster answer.</p>
<div class="facts">${fact(`<a href="tel:${c.tel}">${E(phone)}</a>`, 'Call or text', 'call')}${fact(E(town), state ? E(state) + ' &amp; ' + Lx('surrounds') : Lx('And surrounds'), 'area')}${licFact}${c.email ? fact(`<a href="mailto:${E(c.email)}">${E(c.email)}</a>`, 'Email', 'mail') : ''}</div>
<div class="map" style="margin-top:20px"><iframe loading="lazy" title="Map" src="https://www.google.com/maps?q=${mapq}&output=embed"></iframe></div></div><div class="r">${quoteForm(c)}</div></div></section>`;
  pages['contact/'] = page(c, `${Lx('Free quote')} | ${name}`, `${Lx('Get a free quote')} from ${name}.`, phHero(4, '', Lx('Free quote'), 'Usually a reply the same day.', ' / Contact') + contact, 'contact');
  // v9 for every page, demo or live: these replace the v8 pages built above. A live site (no Python twin) also gets its privacy page, real form, sitemap.
  if (L) {
    const origin = L.domain ? 'https://' + L.domain : 'https://flowxel.com' + c.base.replace(/\/$/, '');
    const abs = (u) => (/^https?:/.test(u) ? u : origin.replace(/(\/site\/.*)$/, '') + u);
    const d = { '@context': 'https://schema.org', '@type': LD_TYPE[key] || 'LocalBusiness', name, url: origin + '/', telephone: phone,
      address: { '@type': 'PostalAddress', addressLocality: town, addressRegion: state, addressCountry: MARKETS[m].country }, areaServed: near && near.length ? [town, ...places.filter((p) => p.toLowerCase() !== town.toLowerCase())] : town,
      hasMap: `https://www.google.com/maps?q=${encodeURIComponent(`${lead.Business} ${town} ${state}`)}`,
      makesOffer: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, url: `${origin}/services/${s.slug}/` } })) };
    if (D.since) d.foundingDate = D.since;
    if (c.email) d.email = c.email;
    if (c.logo) d.logo = abs(c.logo);
    if (own.length || raw.length) d.image = abs(ph[0]);
    if (rating && reviews) d.aggregateRating = { '@type': 'AggregateRating', ratingValue: rating, reviewCount: reviews };
    c.ldLive = d; c.ogImg = own.length || raw.length ? abs(ph[0]) : '';
  }
  if (L) v9x.privacy = privacyHtml(c, { name, phone, townState, abn: c.abn });
  Object.assign(pages, v9Pages(c, key, pk, v9x));
  if (L) livePages(pages, L, m);
  if (key === GENERAL && raw.length && pages[''] != null) pages[''] = heroPhoto(pages[''], photo(raw[0], 1600, 1000), name);
  if (key === GENERAL) for (const k of Object.keys(pages)) for (const [x, y] of PACKS.GEN_SWAPS) pages[k] = pages[k].split(x).join(y);
  const named = key !== GENERAL || pk.services !== std;   // the general layout's stand-in services say nothing about this business
  return { slug, name, trade: key, knownTrade: knownTrade(lead.Trade), services: named ? services.map((s) => s.name) : [], pages, photos: raw.length, reviews: quotes.length, stock: isStock, logo: !!c.logo, market: m };
}

// schema.org business types Google knows, by trade. Anything else is a LocalBusiness.
const LD_TYPE = { Electrician: 'Electrician', Painter: 'HousePainter', 'Builder and carpenter': 'GeneralContractor', Plumber: 'Plumber', Roofing: 'RoofingContractor',
  Mechanic: 'AutoRepair', 'Air conditioning': 'HVACBusiness', Removalist: 'MovingCompany', Locksmith: 'Locksmith', 'Car detailing': 'AutoWash',
  'Handyman and maintenance': 'HomeAndConstructionBusiness', 'Bathroom and tiling': 'HomeAndConstructionBusiness', Concreter: 'HomeAndConstructionBusiness',
  Fencing: 'HomeAndConstructionBusiness', 'Cabinet maker': 'HomeAndConstructionBusiness', Landscaping: 'HomeAndConstructionBusiness', Sheds: 'HomeAndConstructionBusiness',
  'Flooring and coatings': 'HomeAndConstructionBusiness', 'Plastering and rendering': 'HomeAndConstructionBusiness', Earthmoving: 'HomeAndConstructionBusiness',
  Solar: 'HomeAndConstructionBusiness', 'Paving and driveways': 'HomeAndConstructionBusiness', Glazier: 'HomeAndConstructionBusiness', Pools: 'HomeAndConstructionBusiness' };
// Go-live: the privacy wording, and with a domain, canonical links, sitemap.xml and robots.txt.
function privacyHtml(c, x) {
  const contactLine = `${E(x.name)}, ${E(x.townState)}${x.abn && c.m === 'AU' ? `, ABN ${E(x.abn)}` : ''}. Phone <a href="tel:${c.tel}">${E(x.phone)}</a>.`;
  return `<p>This website belongs to ${contactLine}</p>
<h3>What we collect</h3><p>When you send a quote request we receive the details you type in: your name, phone number, ${c.m === 'AU' ? 'suburb' : c.m === 'US' ? 'city or ZIP code' : 'town or postcode'} and a description of the job. Like most websites, our host also keeps basic technical logs (such as browser type) to keep the site running and secure.</p>
<h3>How we use it</h3><p>Only to reply to your ${c.m === 'US' ? 'inquiry' : 'enquiry'}, quote and do the work you ask for. We don't sell your details or use them for unrelated marketing.</p>
<h3>Who sees it</h3><p>${E(x.name)}, and the service providers that run this website and deliver your message to us. They may only use it for that purpose. Some of them store information outside ${{ AU: 'Australia', UK: 'the UK', US: 'your state' }[c.m]}, including in the United States.</p>
<h3>Maps and lettering</h3><p>This website shows a Google map and uses lettering (fonts) from Google. Google receives your internet address when they load${c.m === 'UK' ? '. The map only loads when you press the button' : ''}. We don't use advertising trackers.</p>
<h3>Your choices</h3><p>You can ask us what we hold about you, ask us to correct it or to delete it, by calling ${E(x.phone)}. ${{ AU: "If you're not happy with how we handled your information, you can contact the Office of the Australian Information Commissioner (oaic.gov.au).", UK: 'If you&#39;re not happy with how we handled your information, you can complain to the Information Commissioner&#39;s Office (ico.org.uk).', US: 'Depending on the state you live in, you may have further rights over your personal information. Call us and we&#39;ll help.' }[c.m]}</p>`;
}
function livePages(pages, L, m) {
  // In the UK a Google map may only be loaded once the visitor asks for it. demo/_/site.js and v9.js swap the button for the map.
  if (m === 'UK') for (const k of Object.keys(pages)) pages[k] = pages[k].replace(/<iframe [^>]*src="(https:\/\/www\.google\.com\/maps[^"]*)"[^>]*><\/iframe>/g, '<button class="mapb" type="button" data-map="$1">Show the map (loads from Google)</button>');
  if (!L.domain) return;
  const origin = 'https://' + L.domain;
  for (const k of Object.keys(pages)) {
    pages[k] = pages[k].replace('<meta name="robots" content="index,follow">', `<meta name="robots" content="index,follow"><link rel="canonical" href="${origin}/${k}">`);
  }
  pages['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    Object.keys(pages).filter((k) => k === '' || k.endsWith('/')).map((k) => `<url><loc>${origin}/${k}</loc></url>`).join('') + '</urlset>\n';
  pages['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;
}
