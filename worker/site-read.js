// Reads a business's current website, so a demo can be built for a business that isn't one of our trades.
// readSite(url) opens their home page and up to three more pages (services, about, contact) the way any visitor would,
// and returns what the builder needs: the words on the pages (for worker/ai-copy.js), their name, phone, email and town
// when the site states them, their logo, their bigger photos and their main colour.
// POST /api/site/read   (Authorization: Bearer <DEMO_BUILD_KEY or STUDIO_KEY>)   body: { website }
//   -> { ok, site: { url, name, phone, email, town, state, logo, photos: [url], colour, pages, words } }   used by Demo Studio's "Read website".
// It only reads public pages, once, with no sign-in and no forms: the same as looking at the site. It never tests it.

const UA = 'Mozilla/5.0 (compatible; site-preview)';
const MAX_HTML = 600000, MAX_CSS = 300000, PAGE_CHARS = 3500, ALL_CHARS = 10000, MAX_PHOTOS = 8, PROBES = 14;
// Places a business is listed on rather than its own website.
const NOT_OWN = /(^|\.)(facebook|instagram|linkedin|tiktok|youtube|x|twitter|google|goo|yellowpages|yelp|hipages|oneflare|airtasker|serviceseeking|truelocal|localsearch|linktr|tripadvisor|gumtree|checkatrade|trustpilot|houzz|thumbtack|angi|nextdoor)\.[a-z.]+$/i;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});

// The address as typed ("smithbakery.com.au", "www.x.com/about") as a web address we are willing to open, or null.
export function siteUrl(input) {
  let s = String(input == null ? '' : input).trim().slice(0, 300);
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port) return null;
  const h = u.hostname.toLowerCase();
  // a real public name only: no bare machine names, no number addresses, nothing inside a private network
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(h) || /\.(local|localhost|internal|lan|home|corp|test|invalid|example)$/.test(h)) return null;
  u.hash = '';
  return u;
}
export const ownSite = (u) => !!u && !NOT_OWN.test(u.hostname);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', hellip: '...', copy: '', reg: '', trade: '' };
export const decode = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : ' '; }
  return ENT[e.toLowerCase()] ?? ' ';
});
const attr = (tag, k) => { const m = new RegExp('\\s' + k + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(tag); return m ? decode(m[2] ?? m[3] ?? m[4] ?? '') : ''; };
const squash = (s) => String(s).split(/\s+/).filter(Boolean).join(' ');

// The words a visitor reads on a page, one line per block, headings marked with "#".
export function pageText(html) {
  const body = String(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|select|form|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<h[1-3]\b[^>]*>/gi, '\n# ').replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/?(p|div|section|article|header|footer|nav|main|aside|h[1-6]|li|ul|ol|br|tr|td|th|table|blockquote|figure|figcaption|button|a)\b[^>]*>/gi, '\n')
    .replace(/<\/?(b|i|u|em|strong|small|span|sup|sub|mark)\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ');
  return decode(body).split('\n').map(squash).filter((l) => l.replace(/^[#-]\s*/, '').length > 1);
}

const meta = (html, name) => {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    if ((attr(tag, 'name') || attr(tag, 'property')).toLowerCase() === name) return squash(attr(tag, 'content'));
  }
  return '';
};

// What the site says about the business in its structured data (the block Google reads): name, phone, email, town.
export function readLd(html) {
  const out = {};
  const want = (o) => o && typeof o === 'object' && !Array.isArray(o) && (o.telephone || o.address || /Business|Organization|Store|Restaurant|Service|Dentist|Physician|Salon|Contractor/i.test(String(o['@type'])));
  const walk = (o, depth) => {
    if (!o || depth > 4) return;
    if (Array.isArray(o)) { o.slice(0, 30).forEach((x) => walk(x, depth + 1)); return; }
    if (typeof o !== 'object') return;
    if (want(o)) {
      const a = Array.isArray(o.address) ? o.address[0] : o.address;
      const set = (k, v) => { const s = squash(typeof v === 'string' || typeof v === 'number' ? String(v) : ''); if (s && !out[k]) out[k] = s.slice(0, 120); };
      set('name', o.name); set('phone', o.telephone); set('email', String(o.email || '').replace(/^mailto:/i, ''));
      set('kind', Array.isArray(o['@type']) ? o['@type'][0] : o['@type']);
      if (a && typeof a === 'object') { set('town', a.addressLocality); set('state', a.addressRegion); set('country', typeof a.addressCountry === 'object' && a.addressCountry ? a.addressCountry.name : a.addressCountry); }
    }
    if (o['@graph']) walk(o['@graph'], depth + 1);
  };
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim()), 0); } catch (e) { /* a broken block is skipped */ }
  }
  return out;
}

// Error trackers, and the sample addresses website templates ship with (info@mysite.com is Wix's).
const BAD_MAIL = /(sentry|wixpress|example|domain|email|yourname|godaddy|squarespace|wordpress)\.|@(www\.)?(my-?site|your-?(site|website|company|business|email)|company|website|test)\.|\.(png|jpe?g|webp|gif|svg)$/i;
export function contacts(html) {
  const phones = [], emails = [];
  for (const m of html.matchAll(/href\s*=\s*["']?tel:([^"'\s>]+)/gi)) {
    const p = decodeURIComponent(m[1].replace(/%(?![0-9a-f]{2})/gi, '')).replace(/[^\d+() -]/g, '').trim();
    if (p.replace(/\D/g, '').length >= 8 && !phones.includes(p)) phones.push(p);
  }
  for (const m of html.matchAll(/href\s*=\s*["']?mailto:([^"'\s>?]+)/gi)) {
    const e = decode(m[1]).trim().toLowerCase();
    if (/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(e) && !BAD_MAIL.test(e) && !emails.includes(e)) emails.push(e);
  }
  return { phones, emails };
}
// An Australian number the way people write it ("02 6766 7706", "0412 345 678"); anything else is left as found.
export function tidyPhone(p) {
  const raw = squash(String(p || ''));
  let d = raw.replace(/\D/g, '');
  if (/^\+?61/.test(raw.replace(/[^\d+]/g, '')) && d.length === 11) d = '0' + d.slice(2);
  if (/^04\d{8}$/.test(d)) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  if (/^0[2378]\d{8}$/.test(d)) return `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}`;
  if (/^1[38]00\d{6}$/.test(d)) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return raw.slice(0, 24);
}
// A phone number written on the page with no link on it. Australian shapes only, and only the one that appears most.
export function phoneInText(text) {
  const n = new Map();
  for (const m of String(text).matchAll(/(?<![\d.])(?:\+61 ?\(?0?\)?|\(?0)[2-478]\)?(?:[ -]?\d){8}(?!\d)|(?<!\d)1[38]00(?:[ -]?\d){6}(?!\d)/g)) {
    const k = m[0].replace(/\D/g, '').replace(/^61/, '0'); const had = n.get(k); n.set(k, [(had ? had[0] : 0) + 1, had ? had[1] : m[0].trim()]);
  }
  let best = '', c = 0; for (const [, [k, shown]] of n) if (k > c) { c = k; best = shown; }
  return best;
}

// Links in the menu and page that lead to the pages worth reading, best first.
const WANT = [[/service|what-we-|what we |treatment|menu|product|classes|courses|offer|our-work|range|shop|book/i, 3], [/about|our-story|who-we-are|team/i, 2], [/contact|find-us|location|visit/i, 1]];
const SKIP = /\.(pdf|jpe?g|png|webp|gif|zip|docx?|mp4)(\?|$)|\/(cart|checkout|login|account|wp-admin|wp-login|privacy|terms|tag|category|feed|blog|news)\b|[?&](add-to-cart|replytocom)=/i;
export function pickLinks(html, base) {
  const seen = new Set(), found = [], labels = [];
  const home = base.pathname.replace(/\/+$/, '') || '/';
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href = attr('<a' + m[1] + '>', 'href');
    const label = squash(decode(m[2].replace(/<[^>]+>/g, ' '))).slice(0, 60);
    if (!href || /^(#|mailto:|tel:|javascript:|sms:)/i.test(href)) continue;
    let u; try { u = new URL(href, base); } catch (e) { continue; }
    if (u.hostname !== base.hostname || !/^https?:$/.test(u.protocol) || SKIP.test(u.pathname + u.search)) continue;
    u.hash = ''; u.search = '';
    const path = u.pathname.replace(/\/+$/, '') || '/';
    if (path === home || path === '/' || seen.has(path) || path.split('/').length > 4) continue;
    seen.add(path);
    if (label && label.length < 32 && labels.length < 24 && !labels.includes(label)) labels.push(label);
    let score = 0;
    for (const [rx, s] of WANT) if (rx.test(path) || rx.test(label)) { score = s; break; }
    if (score) found.push({ url: u.href, score, kind: score, depth: path.split('/').length });
  }
  found.sort((a, b) => b.score - a.score || a.depth - b.depth);
  const out = [];
  for (const k of [3, 2, 1]) { const hit = found.find((f) => f.kind === k); if (hit) out.push(hit.url); }
  return { links: out, labels };
}

// Their logo, from the home page of their own website. Returns an https address or ''.
export function findLogo(html, base) {
  const abs = (u) => { try { const x = new URL(u.replace(/&amp;/g, '&'), base); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgs) {
    const src = attr(tag, 'src') || attr(tag, 'data-src') || (attr(tag, 'srcset') || attr(tag, 'data-srcset')).split(/[\s,]+/)[0];
    if (!src || /^data:/i.test(src)) continue;
    const hay = [attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'alt'), src].join(' ');
    if (/logo/i.test(hay) && !/(facebook|instagram|google|payment|visa|mastercard|afterpay|hipages|badge|award|partner|member)/i.test(hay)) { const u = abs(src); if (u) return u; }
  }
  const links = html.match(/<link\b[^>]*>/gi) || [];
  const touch = links.find((t) => /apple-touch-icon/i.test(attr(t, 'rel')));
  const icon = touch ? abs(attr(touch, 'href')) : '';
  return /\.jpe?g(\?|$)/i.test(icon) ? '' : icon;   // a site icon saved as a photo is usually a cropped picture, not a logo
}

// ---- photos
const NOT_PHOTO = /logo|icon|favicon|sprite|badge|avatar|placeholder|spinner|loader|pixel|payment|visa|mastercard|afterpay|paypal|facebook|instagram|google|award|partner|member|flag|arrow|star|rating|gravatar|emoji|blank\.|spacer/i;
// The full-size version of a photo address from the common website builders, which hand out small copies by default.
export function fullSize(u) {
  if (/(^|\.)wixstatic\.com$/.test(u.hostname)) { const i = u.pathname.indexOf('/v1/'); if (i > 0) return u.origin + u.pathname.slice(0, i); }
  if (/squarespace-cdn\.com$|squarespace\.com$/.test(u.hostname)) return u.origin + u.pathname + '?format=1500w';
  if (/\/cdn\/shop\//.test(u.pathname) && u.searchParams.has('width')) { const x = new URL(u.href); x.searchParams.set('width', '1600'); return x.href; }
  const wp = /^(.*)-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))$/i.exec(u.pathname);
  if (wp) return u.origin + wp[1] + wp[2];
  return '';
}
export function photoCandidates(html, base) {
  const out = [], seen = new Set();
  const add = (src, hay, front) => {
    if (!src || /^data:/i.test(src)) return;
    let u; try { u = new URL(src.trim(), base); } catch (e) { return; }
    if (u.protocol !== 'https:' || /\.(svg|gif|ico|avif)$/i.test(u.pathname) || NOT_PHOTO.test(hay + ' ' + u.pathname)) return;
    const k = u.hostname + u.pathname.replace(/-\d{2,4}x\d{2,4}(?=\.)/, '').replace(/\/v1\/.*$/, '');
    if (seen.has(k)) return; seen.add(k);
    const item = { url: u.href, full: fullSize(u) };
    if (front) out.unshift(item); else out.push(item);
  };
  for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
    const w = parseInt(attr(tag, 'width'), 10), h = parseInt(attr(tag, 'height'), 10);
    if ((w && w < 300) || (h && h < 200)) continue;
    const set = attr(tag, 'srcset') || attr(tag, 'data-srcset');
    // the widest copy listed, else the plain address
    const widest = set.split(',').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0];
    add((widest && widest[0]) || attr(tag, 'data-src') || attr(tag, 'data-lazy-src') || attr(tag, 'src'), [attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'alt')].join(' '));
  }
  for (const m of html.matchAll(/background(?:-image)?\s*:\s*[^;"'}]*url\(\s*(?:&quot;|["'])?([^"')&]+)/gi)) add(decode(m[1]), '');
  add(meta(html, 'og:image'), '', true);
  return out;
}

// Width and height from the first bytes of a JPEG, PNG or WebP file, or null.
export function imageSize(b) {
  if (!b || b.length < 30) return null;
  const be16 = (i) => (b[i] << 8) | b[i + 1], be32 = (i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { w: be32(16), h: be32(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const mk = b[i + 1];
      if (mk === 0xff) { i++; continue; }
      if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return { w: be16(i + 7), h: be16(i + 5) };
      if (mk === 0xd8 || (mk >= 0xd0 && mk <= 0xd7) || mk === 0x01) { i += 2; continue; }
      i += 2 + be16(i + 2);
    }
    return null;
  }
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (kind === 'VP8 ') return { w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
    if (kind === 'VP8L') { const n = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8X') return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  return null;
}
const bigEnough = (s) => !!s && s.w >= 700 && s.h >= 400 && s.w / s.h >= 0.6 && s.w / s.h <= 3.2;

async function probe(url, fetcher) {
  try {
    const res = await fetcher(url, { headers: { 'User-Agent': UA, Accept: 'image/webp,image/jpeg,image/png,image/*;q=0.8', Range: 'bytes=0-65535' }, signal: AbortSignal.timeout(5000), redirect: 'follow' });
    if (!res.ok || !/^image\/(jpeg|png|webp)/i.test(res.headers.get('Content-Type') || '')) return null;
    const reader = res.body.getReader(); const parts = []; let n = 0;
    while (n < 65536) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; }
    reader.cancel().catch(() => {});
    const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    return imageSize(buf);
  } catch (e) { return null; }
}
// Opens the start of each photo to measure it, and keeps the ones big enough to fill a section, widest first after the lead photo.
export async function pickPhotos(cands, fetcher = fetch) {
  const sized = await Promise.all(cands.slice(0, PROBES).map(async (c) => {
    if (c.full) { const s = await probe(c.full, fetcher); if (bigEnough(s)) return { url: c.full, s }; }
    const s = await probe(c.url, fetcher);
    return bigEnough(s) ? { url: c.url, s } : null;
  }));
  return sized.filter(Boolean).slice(0, MAX_PHOTOS).map((x) => x.url);
}

// ---- their main colour
const hexOf = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
function rgbOf(c) {
  let m = /^#([0-9a-f]{3})$/i.exec(c); if (m) return m[1].split('').map((x) => parseInt(x + x, 16));
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(c); if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/i.exec(c); if (m) return [+m[1], +m[2], +m[3]];
  return null;
}
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const onWhite = (rgb) => 1.05 / (lum(rgb) + 0.05);
function sat([r, g, b]) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
// A colour from their site as a button colour: dark enough for white text, never grey, black or white. '' if it will not do.
export function buttonColour(c) {
  let rgb = rgbOf(String(c || '').trim()); if (!rgb) return '';
  if (sat(rgb) < 0.35 || Math.max(...rgb) < 60) return '';
  for (let i = 0; i < 12 && onWhite(rgb) < 4.5; i++) rgb = rgb.map((v) => v * 0.9);
  return onWhite(rgb) >= 4.5 && sat(rgb) >= 0.3 ? hexOf(...rgb) : '';
}
// The colour the site uses most for its brand: the theme colour, colours named primary/brand/accent, then whichever bright colour appears most.
export function mainColour(html, css = '') {
  const score = new Map();
  const bump = (c, n) => { const k = buttonColour(c); if (k) score.set(k, (score.get(k) || 0) + n); };
  bump(meta(html, 'theme-color'), 6);
  const sheet = (html.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || []).join('\n') + '\n' + css + '\n' + (html.match(/\sstyle\s*=\s*"[^"]*"/gi) || []).join('\n');
  for (const m of sheet.matchAll(/--[\w-]*(primary|brand|accent|main|theme)[\w-]*\s*:\s*(#[0-9a-f]{3,8}\b|rgba?\([^)]*\))/gi)) bump(m[2], 8);
  for (const m of sheet.matchAll(/(background(?:-color)?|color|border(?:-color)?|fill)\s*:\s*(#[0-9a-f]{3,8}\b|rgba?\([^)]*\))/gi)) bump(m[2], /^background/i.test(m[1]) ? 2 : 1);
  let best = '', n = 0;
  for (const [k, v] of score) if (v > n) { best = k; n = v; }
  return n >= 3 ? best : '';
}

async function getText(url, fetcher, max, accept) {
  const res = await fetcher(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: AbortSignal.timeout(7000), redirect: 'follow' });
  if (!res.ok) return { status: res.status };
  const type = res.headers.get('Content-Type') || '';
  return { status: res.status, type, url: res.url || url, text: (await res.text()).slice(0, max) };
}

// Everything the builder takes from a website. Never throws: { ok: false, why } says what stopped it.
export async function readSite(input, fetcher = fetch) {
  const u = siteUrl(input);
  if (!u) return { ok: false, why: 'not a web address' };
  if (!ownSite(u)) return { ok: false, why: 'not their own website' };
  let home;
  try { home = await getText(u.href, fetcher, MAX_HTML, 'text/html'); } catch (e) { return { ok: false, why: 'could not open' }; }
  if (!home.text) return { ok: false, why: 'could not open' + (home.status ? ' (' + home.status + ')' : '') };
  if (!/html/i.test(home.type)) return { ok: false, why: 'not a web page' };
  const base = siteUrl(home.url);   // where it ended up after any redirect; checked again so a redirect cannot lead somewhere private
  if (!base || !ownSite(base)) return { ok: false, why: 'not their own website' };
  const html = home.text;
  const { links, labels } = pickLinks(html, base);
  const sheets = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    if (!/stylesheet/i.test(attr(tag, 'rel'))) continue;
    try { const s = new URL(attr(tag, 'href'), base); if (s.protocol === 'https:' && s.hostname === base.hostname && sheets.length < 2) sheets.push(s.href); } catch (e) { /* skip */ }
  }
  const quiet = (p) => p.catch(() => ({}));
  const [more, css] = await Promise.all([
    Promise.all(links.map((l) => quiet(getText(l, fetcher, MAX_HTML, 'text/html')))),
    Promise.all(sheets.map((s) => quiet(getText(s, fetcher, MAX_CSS, 'text/css,*/*;q=0.5')))),
  ]);
  const docs = [{ url: base.href, html }].concat(more.filter((m) => m.text && /html/i.test(m.type || '')).map((m) => ({ url: m.url, html: m.text })));
  // The words, page by page. A line already seen (menu, footer) is not repeated.
  const seen = new Set(), pages = []; let total = 0;
  for (const d of docs) {
    const lines = [];
    let n = 0;
    for (const l of pageText(d.html)) {
      const k = l.toLowerCase();
      if (seen.has(k)) continue; seen.add(k);
      if (n + l.length > PAGE_CHARS || total + n + l.length > ALL_CHARS) break;
      lines.push(l); n += l.length + 1;
    }
    if (lines.length) { let path = '/'; try { path = new URL(d.url).pathname; } catch (e) { /* keep */ } pages.push({ path, text: lines.join('\n') }); total += n; }
  }
  const words = pages.reduce((s, p) => s + p.text.split(/\s+/).length, 0);
  if (words < 40) return { ok: false, why: 'no words to read' };   // a page drawn entirely by script, or a holding page
  const all = docs.map((d) => d.html).join('\n');
  const ld = readLd(all), ct = contacts(all);
  const title = squash(decode((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '')).slice(0, 140);
  const siteName = meta(html, 'og:site_name');
  // The business name: what the site calls itself, else the first part of the page title.
  const name = (ld.name || siteName || title.split(/\s+[|\u2013\u2014-]\s+|\s*\|\s*/)[0] || '').slice(0, 80);
  const cands = []; const had = new Set();
  for (const d of docs) for (const c of photoCandidates(d.html, new URL(d.url))) if (!had.has(c.url)) { had.add(c.url); cands.push(c); }
  const photos = await pickPhotos(cands, fetcher);
  const logo = findLogo(html, base.href);
  return { ok: true, url: base.origin + '/', host: base.hostname.replace(/^www\./, ''), name, title, description: meta(html, 'description').slice(0, 300),
    phone: tidyPhone(ld.phone || ct.phones[0] || phoneInText(pages.map((p) => p.text).join('\n'))), email: ld.email && !BAD_MAIL.test(ld.email) ? ld.email : ct.emails[0] || '', town: ld.town || '', state: ld.state || '', country: ld.country || '', kind: ld.kind || '',
    logo, photos, colour: mainColour(html, css.map((c) => c.text || '').join('\n')), menu: labels, pages, words };
}

// The part of a read that goes to the model: their own words, cut to size. Text from a website is written by strangers,
// so ai-copy.js hands it over as information only.
export function siteBrief(site) {
  if (!site || !site.ok) return '';
  return [
    `Address: ${site.host}`,
    site.title ? `Home page title: ${site.title}` : '',
    site.description ? `Home page description: ${site.description}` : '',
    site.menu && site.menu.length ? `Menu: ${site.menu.join(' | ')}` : '',
  ].filter(Boolean).join('\n') + '\n' + site.pages.map((p) => `\n--- Page ${p.path} ---\n${p.text}`).join('\n');
}

export async function handleSiteRead(request, env, ok) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!ok) return json({ error: 'Not allowed.' }, 401);
  let body; try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const s = await readSite(body && body.website);
  if (!s.ok) return json({ ok: false, why: s.why, error: SAY[s.why.replace(/ \(\d+\)$/, '')] || 'That website could not be read.' });
  return json({ ok: true, site: { url: s.url, name: s.name, phone: s.phone, email: s.email, town: s.town, state: s.state, logo: s.logo, photos: s.photos, colour: s.colour, pages: s.pages.length, words: s.words } });
}
export const SAY = {
  'not a web address': 'That does not look like a website address.',
  'not their own website': 'That is a listing or social page, not their own website. Use Find on Google for those.',
  'could not open': 'Their website did not open. Check the address, or build without it.',
  'not a web page': 'That address is a file, not a web page.',
  'no words to read': 'Their website opened but has no words we can read (it may be a holding page). Build without it and fill in what they offer.',
};
