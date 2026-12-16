// Demo site builder: a JavaScript port of tools/demo-builder/gen.py (v2, Australian masters).
// build(lead, g) returns { slug, pages: { '': html, 'services/': html, ... }, photos, reviews }.
// lead: { Business, Trade, Town, State, Phone, ABN?, 'ABN registered'?, 'Google rating'?, 'Google reviews'? }
// g (optional Google profile data): { n?, ph?: [photo ids], q?: [quote], rev?: [[name, text]], tp?: [topic] }
import { PACKS } from './demo-packs.js';

const { TRADES, ALIASES, STOCK, STEPS, I } = PACKS;

const E = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
const f1 = (x) => Number(x).toFixed(1);

export function slugify(s) {
  s = String(s).toLowerCase().replace(/&/g, ' and ');
  s = s.replace(/[’'`]/g, '');
  s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.replace(/-+/g, '-');
}

function isUpper(s) { return /[A-Z]/.test(s) && s === s.toUpperCase(); }

function tidyName(n) {
  n = String(n).trim();
  if (isUpper(n) && n.length > 4) {
    n = n.split(/\s+/).map((w) => (w.length <= 3 && /^[A-Za-z]+$/.test(w) && !['AND', 'THE', 'OF'].includes(w)) ? w : cap(w)).join(' ');
    n = n.replace(/ And /g, ' and ');
  }
  n = n.replace(/\s+(pty\.?\s*ltd\.?|pty|ltd|pvt\s+ltd)\.?$/i, '').trim();
  n = n.replace(/\s*\((EC|REC)[^)]*\)\s*/g, ' ').trim();
  return n;
}

function initials(n) {
  const w = n.split(/[^A-Za-z0-9]+/).filter((x) => x && !['and', 'the', 'of', 'co', 'services', 'pty', 'ltd', 'group'].includes(x.toLowerCase()));
  if (!w.length) return n.slice(0, 2).toUpperCase();
  if (w.length === 1) return (!isUpper(w[0]) || w[0].length > 3) ? w[0].slice(0, 2).toUpperCase() : w[0].slice(0, 3);
  return (w[0][0] + w[1][0]).toUpperCase();
}

function photo(p, w = 1600, h = 1000) {
  if (p.startsWith('~')) return `https://lh3.googleusercontent.com/gps-cs-s/${p.slice(1)}=w${w}-h${h}-k-no`;
  if (/^https?:\/\//.test(p)) return p;
  return `https://lh3.googleusercontent.com/${p}=w${w}-h${h}-k-no`;
}

function stock(trade, w = 1600, h = 1000) {
  const ids = STOCK[ALIASES[trade] || trade] || STOCK['Handyman and maintenance'];
  return ids.map((i) => `https://images.unsplash.com/${i}?auto=format&fit=crop&w=${w}&h=${h}&q=70`);
}

export function pack(trade) {
  return TRADES[ALIASES[trade] || trade] || TRADES['Handyman and maintenance'];
}
export function knownTrade(trade) { return !!TRADES[ALIASES[trade] || trade]; }
export const TRADE_NAMES = Object.keys(TRADES);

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

function tel(p) {
  const d = String(p).replace(/\D/g, '');
  return d.startsWith('0') ? '+61' + d.slice(1) : '+' + d;
}

// Small deterministic hash, standing in for md5(slug) % 3 in the Python version.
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

const ASSET = 'https://flowxel.com/demo/_/';

function page(c, title, desc, body, active = '') {
  const nav = [['services', 'services/', 'Services'], ['reviews', 'reviews/', 'Reviews'], ['about', 'about/', 'About'], ['contact', 'contact/', 'Contact']]
    .map(([k, href, lab]) => `<a href="${c.base}${href}"${k === active ? ' aria-current=page' : ''}>${lab}</a>`).join('');
  const svcLinks = c.services.map((s) => `<li><a href="${c.base}services/${s.slug}/">${E(s.name)}</a></li>`).join('');
  return `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(title)}</title><meta name="description" content="${E(desc)}"><meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="${c.ink}"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23${c.ink.slice(1)}'/%3E%3Ccircle cx='52' cy='52' r='16' fill='%23${c.accent.slice(1)}'/%3E%3C/svg%3E">
<meta property="og:title" content="${E(c.name)}"><meta property="og:description" content="${E(desc)}">${c.ph.length ? `<meta property="og:image" content="${c.ph[0]}">` : ''}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${ASSET}site.css?v=2">
<style>:root{--a:${c.accent};--ink:${c.ink}}</style></head><body>
<div class="fx"><div class="wrap"><span><b>Preview built for ${E(c.name)}</b> <span class="t2">by Flowxel${!c.stock ? ', using your public Google profile' : ''}. Your logo, photos and prices go in before it&#39;s live.</span></span><a class="go" href="https://flowxel.com/pay?site=${c.slug}">Make it yours →</a></div></div>
<header class="hd"><div class="wrap"><a class="brand" href="${c.base}"><span class="mark"><span>${E(c.ini)}</span></span><span>${E(c.name)}<small>${E(c.tradeLabel)} · ${E(c.town)}</small></span></a>
<nav class="nav" id="nav">${nav}</nav><a class="btn" href="tel:${c.tel}">${I.phone}${E(c.phone)}</a>
<button class="burger" aria-label="Menu" aria-controls="nav" aria-expanded="false"><i></i><i></i><i></i></button></div></header>
<main>${body}</main>
<footer class="ft"><div class="wrap"><div class="cols">
<div><a class="brand" href="${c.base}" style="color:#fff"><span class="mark"><span>${E(c.ini)}</span></span><span>${E(c.name)}</span></a><p style="margin-top:16px;max-width:320px">${E(c.sub)}</p></div>
<div><h4>Services</h4><ul>${svcLinks}</ul></div>
<div><h4>Company</h4><ul><li><a href="${c.base}about/">About</a></li><li><a href="${c.base}reviews/">Reviews</a></li><li><a href="${c.base}contact/">Free quote</a></li></ul></div>
<div><h4>Contact</h4><ul><li><a href="tel:${c.tel}">${E(c.phone)}</a></li><li>${E(c.townState)} &amp; surrounds</li>${c.abn ? `<li>ABN ${E(c.abn)}</li>` : ''}</ul></div>
</div><div class="base"><span>© ${E(c.name)}</span><span>Preview by <a href="https://flowxel.com" style="text-decoration:underline">Flowxel</a>. ${c.stock ? 'Sample photos shown until your own are added.' : 'Photos and reviews are from this business&#39;s Google profile.'}</span></div></div></footer>
<div class="mbar"><a class="c" href="tel:${c.tel}">${I.phone}Call</a><a class="k" href="${c.base}contact/">Free quote</a></div>
<div class="lb" role="dialog" aria-label="Photo"><img alt=""></div>
<script src="${ASSET}site.js?v=2" defer></script></body></html>`;
}

function quoteForm(c) {
  const opts = c.services.map((s) => `<option>${E(s.name)}</option>`).join('');
  return `<form class="qf" action="#" novalidate>
<div class="two"><label>Name<input name="n" autocomplete="name" required></label><label>Phone<input name="p" type="tel" autocomplete="tel" required></label></div>
<label>Suburb<input name="s" placeholder="${E(c.town)}"></label>
<label>What do you need?<select name="j">${opts}<option>Something else</option></select></label>
<label>Details<textarea name="d" rows="3" placeholder="A short description, and the best time to call"></textarea></label>
<button class="btn" type="submit">Get my free quote ${I.arr}</button>
<p class="note">On the live site this goes straight to ${E(c.name)} by SMS and email.</p>
<div class="ok"><div class="tickc">${I.check}</div><h3>Thanks, request sent.</h3><p class="note" style="margin-top:8px">This is a preview, so nothing was sent. On the live site ${E(c.firstWord)} gets it instantly.</p></div></form>`;
}

function cta(c) {
  return `<section class="s"><div class="wrap"><div class="cta r"><div><span class="eyebrow">Free quote</span><h2 style="margin-top:14px">Tell us about the job.</h2>
<p class="lead">Send a few details and we'll get back to you with a time and a clear price. Prefer to talk? Call now.</p>
<div class="ph"><span style="color:rgba(255,255,255,.6);font-size:14px">Call ${E(c.name)}</span><a href="tel:${c.tel}">${E(c.phone)}</a></div></div>${quoteForm(c)}</div></div></section>`;
}

function quotesHtml(quotes, k = 3) {
  return quotes.slice(0, k).map(([name, text]) => {
    const ini = (name.slice(0, 1) || 'G').toUpperCase();
    return `<div class="q r"><p>“${E(text)}”</p><cite><span class="av">${E(ini)}</span>${name ? E(name) : 'Google review'} · ${I.g.replace('<svg', '<svg width=16 height=16')}</cite></div>`;
  }).join('');
}

export function build(lead, g = {}, opts = {}) {
  g = g || {};
  const pk = pack(lead.Trade);
  const gName = g.n && g.n !== 'Results' && g.n.length < 70 ? g.n : lead.Business;
  const name = tidyName(gName);
  const town = String(lead.Town || '').trim(), state = String(lead.State || '').trim();
  const slug = slugify(lead.Business + ' ' + town);
  let rating = parseFloat(lead['Google rating']); if (!isFinite(rating)) rating = 0;
  let reviews = parseInt(parseFloat(lead['Google reviews']), 10); if (!isFinite(reviews)) reviews = 0;
  const raw = Array.isArray(g.ph) ? g.ph.slice() : [];
  let ph = raw.map((p) => photo(p));
  const isStock = !ph.length;
  if (isStock) ph = stock(lead.Trade);
  let quotes = (g.q || []).filter((q) => String(q).length > 20).map((q) => ['', cleanReview(q)]);
  for (const r of g.rev || []) {
    const [n, t0] = Array.isArray(r) ? r : [r.n, r.t];
    const t = cleanReview(t0 || '');
    if (t.length > 30 && quotes.every((x) => t.slice(0, 40) !== x[1].slice(0, 40))) quotes.push([n || '', t]);
  }
  quotes = quotes.filter((q) => q[0]).concat(quotes.filter((q) => !q[0]));
  const abnYear = String(lead['ABN registered'] || '').slice(0, 4);
  const seed = opts.seed != null ? opts.seed : seedOf(slug);
  const services = pk.services.map((s) => Object.assign({}, s, { slug: slugify(s.name) }));
  const tradeLabel = pk.noun[0].toUpperCase() + pk.noun.slice(1);
  const phone = String(lead.Phone || '').trim();
  const townState = state ? `${town}, ${state}` : town;
  const c = { slug, base: `/demo/${slug}/`, name, ini: initials(name), firstWord: name.split(/\s+/)[0], town, state,
    phone, tel: tel(phone), abn: String(lead.ABN || '').trim(), accent: pk.accent, ink: pk.ink, sub: pk.sub,
    services, ph, quotes, tradeLabel, stock: isStock, townState };
  const h1 = H1(pk, { rating, reviews, town }, seed);
  const topics = (g.tp || []).filter((t) => t.length > 4 && t.length < 40 && t.includes(' ')).slice(0, 6);
  const heroBg = ph.length ? `style="background-image:url('${ph[0]}')"` : '';
  const topQ = quotes[0] || null;
  let proof = '';
  if (rating && reviews) {
    proof = `<div class="proof r"><div class="top"><span class="num">${f1(rating)}</span><div>${STARS}<div class="cnt">${reviews} Google review${reviews !== 1 ? 's' : ''}</div></div></div>
${topQ ? `<blockquote>“${E(topQ[1].slice(0, 170))}${topQ[1].length > 170 ? '…' : ''}”<cite>${E(topQ[0] || 'Google review')}</cite></blockquote>` : ''}</div>`;
  }
  const tickItems = services.map((s) => s.name).concat([`${town} & surrounds`, 'Free quotes'], rating ? [`${f1(rating)}★ on Google`] : []);
  const tick = '<span>' + tickItems.map(E).join('</span><span>') + '</span>';
  const card = (i, s) => {
    const pimg = ph.length ? ph[(i + 1) % ph.length] : '';
    const cls = 'card r' + (i < 2 ? ' w' : '') + (pimg ? '' : ' np');
    return `<a class="${cls}" href="${c.base}services/${s.slug}/"><div class="ph" ${pimg ? `style="background-image:url('${pimg}')"` : ''}></div><span class="arr">${I.arr}</span><div class="in"><span class="n">0${i + 1}</span><h3>${E(s.name)}</h3><p>${E(s.blurb)}</p></div></a>`;
  };
  const cards = services.slice(0, 5).map((s, i) => card(i, s)).join('');
  const steps = STEPS[pk.group].map(([a, b]) => `<div class="step r"><h3>${E(a)}</h3><p>${E(b)}</p></div>`).join('');
  let gal = '';
  if (raw.length >= 3) {
    gal = '<section class="s"><div class="wrap"><div class="sh"><div><span class="eyebrow">Recent work</span><h2>Real jobs. Real photos.</h2></div><p class="lead">From ' + E(name) + "'s own Google profile.</p></div><div class=\"gal r\">" +
      raw.slice(0, 5).map((p, i) => `<button data-full="${photo(p, 2000, 1400)}" aria-label="Open photo ${i + 1}"><img src="${photo(p, 900, 700)}" alt="Job photo ${i + 1} by ${E(name)}" loading="lazy"></button>`).join('') +
      '</div></div></section>';
  }
  const facts = [];
  if (rating) facts.push([`<span data-count="${f1(rating)}">${f1(rating)}</span>★`, 'Google rating']);
  if (reviews) facts.push([`<span data-count="${reviews}">${reviews}</span>`, 'Google reviews']);
  if (/^\d{4}$/.test(abnYear) && +abnYear <= 2024) facts.push([abnYear, 'In business since']);
  facts.push([E(town), state ? `Based locally, ${E(state)}` : 'Based locally']);
  const factsHtml = facts.slice(0, 4).map(([a, b]) => `<div class="fact"><b>${a}</b><span>${b}</span></div>`).join('');
  const mapq = E(`${lead.Business} ${town} ${state}`.trim()).replace(/ /g, '+');
  const faq = pk.faq.map(([q, a]) => `<details><summary>${E(q)}</summary><p>${E(a)}</p></details>`).join('');
  let bigq = '';
  if (quotes.length) {
    bigq = `<section class="s dark"><div class="wrap bigq"><div class="r"><span class="eyebrow">What customers say</span>
<div class="score" style="margin-top:20px">${rating ? `<span data-count="${f1(rating)}">${f1(rating)}</span>` : '★'}<small>${reviews ? `Average from ${reviews} Google reviews.` : 'From Google reviews.'}<br>${STARS}</small></div>
${topics.length ? '<div class="tags">' + topics.map((t) => `<span class="tag">${E(t)}</span>`).join('') + '</div>' : ''}</div>
<div class="qs">${quotesHtml(quotes.length > 3 ? quotes.slice(1) : quotes, 3)}</div></div></section>`;
  }
  const home = `<section class="hero${ph.length ? '' : ' nophoto'}"><div class="bg" ${heroBg}></div><div class="wrap"><div>
<span class="eyebrow">${E(tradeLabel)} · ${E(town)} & surrounds</span><h1>${h1}</h1><p class="sub">${E(pk.sub)}</p>
<div class="ctas"><a class="btn" href="${c.base}contact/">Get a free quote ${I.arr}</a><a class="btn ghost" href="tel:${c.tel}">${I.phone}${E(phone)}</a></div></div>${proof}</div></section>
<div class="tick" aria-hidden="true"><div>${tick}${tick}</div></div>
<section class="s"><div class="wrap"><div class="sh r"><div><span class="eyebrow">Services</span><h2>${E(pk.head)}</h2></div><a class="btn dark" href="${c.base}services/">All services ${I.arr}</a></div><div class="cards">${cards}</div></div></section>
${bigq}
<section class="s soft"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How it works</span><h2>Simple from the first call.</h2></div></div><div class="steps">${steps}</div></div></section>
${gal}
<section class="s${gal ? ' soft' : ''}"><div class="wrap split"><div class="r"><span class="eyebrow">Service area</span><h2 style="margin-top:14px">Local to ${E(town)}.</h2><p class="lead" style="margin-top:16px">Based in ${E(townState)}, and working across the surrounding suburbs. Not sure if you're in the area? Just ask.</p><div class="facts">${factsHtml}</div></div>
<div class="map r"><iframe loading="lazy" title="Map of ${E(town)}" src="https://www.google.com/maps?q=${mapq}&output=embed"></iframe></div></div></section>
<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Questions</span><h2 style="margin-top:14px">Good to know.</h2></div><div class="r">${faq}</div></div></section>
${cta(c)}`;
  const pages = {};
  pages[''] = page(c, `${name} | ${tradeLabel} in ${townState}`, `${pk.sub} Call ${phone}.`, home);
  const innerBg = (k) => ph.length ? `style="background-image:url('${ph[k % ph.length]}')"` : '';
  const phHero = (k, eyebrow, h, leadTxt, crumb = '') =>
    `<section class="ph-hero"><div class="bg" ${innerBg(k)}></div><div class="wrap"><div class="crumb"><a href="${c.base}">Home</a>${crumb}</div><h1>${h}</h1><p class="lead" style="color:rgba(255,255,255,.8)">${leadTxt}</p></div></section>`;
  const lst = services.map((s, i) => `<a href="${c.base}services/${s.slug}/" class="r"><span class="k">0${i + 1}</span><div><h3>${E(s.name)}</h3><p>${E(s.blurb)}</p></div><span class="arr" style="background:var(--soft);color:var(--ink);position:static">${I.arr}</span></a>`).join('');
  pages['services/'] = page(c, `Services | ${name}`, pk.sub, phHero(1, 'Services', 'Services', E(pk.sub), ' / Services') + `<section class="s"><div class="wrap"><div class="list">${lst}</div></div></section>` + cta(c), 'services');
  services.forEach((s, i) => {
    const others = services.filter((o) => o !== s).map((o) => `<li><a href="${c.base}services/${o.slug}/" style="text-decoration:underline">${E(o.name)}</a></li>`).join('');
    const pimg = ph.length ? ph[(i + 2) % ph.length] : '';
    const body = phHero(i + 2, '', E(s.name), E(s.blurb), ` / <a href="${c.base}services/">Services</a>`) + `
<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">What's included</span><h2 style="margin-top:14px">${E(s.name)} in ${E(town)}.</h2>
<ul class="inc">${s.inc.map((x) => `<li>${E(x)}</li>`).join('')}</ul><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:32px"><a class="btn" href="${c.base}contact/">Get a free quote ${I.arr}</a><a class="btn dark" href="tel:${c.tel}">${I.phone}Call ${E(phone)}</a></div></div>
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
<section class="s soft"><div class="wrap"><div class="sh r"><div><span class="eyebrow">How we work</span><h2>What you can expect.</h2></div></div><div class="steps">${steps}</div></div></section>${cta(c)}`;
  pages['about/'] = page(c, `About | ${name}`, `${name}, ${pk.noun} in ${town}.`, phHero(3, '', `About ${E(name)}`, E(pk.sub), ' / About') + about, 'about');
  const contact = `<section class="s"><div class="wrap split"><div class="r"><span class="eyebrow">Contact</span><h2 style="margin-top:14px">Get a free quote.</h2><p class="lead" style="margin-top:16px">Send the form and we'll get back to you, or call now for a faster answer.</p>
<div class="facts"><div class="fact"><b><a href="tel:${c.tel}">${E(phone)}</a></b><span>Call or text</span></div><div class="fact"><b>${E(town)}</b><span>${state ? E(state) + ' &amp; surrounds' : 'And surrounding suburbs'}</span></div></div>
<div class="map" style="margin-top:20px"><iframe loading="lazy" title="Map" src="https://www.google.com/maps?q=${mapq}&output=embed"></iframe></div></div><div class="r">${quoteForm(c)}</div></div></section>`;
  pages['contact/'] = page(c, `Free quote | ${name}`, `Get a free quote from ${name}.`, phHero(4, '', 'Free quote', 'Usually a reply the same day.', ' / Contact') + contact, 'contact');
  return { slug, name, trade: ALIASES[lead.Trade] || lead.Trade, knownTrade: knownTrade(lead.Trade), pages, photos: raw.length, reviews: quotes.length, stock: isStock };
}
