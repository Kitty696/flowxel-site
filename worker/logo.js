// Finds a business's logo on the home page of its own website, for the demo's header.
// logoCandidates(html, base) lists every address that could be the logo, best guess first.
// pickLogo(html, base, fetcher) opens them in that order and returns the first that really is a picture, or ''.
// Google has no logo for a business, so this is the only place one comes from until they upload their own.

const attr = (tag, k) => { const m = new RegExp('\\s' + k + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(tag); return m ? (m[2] ?? m[3] ?? m[4] ?? '') : ''; };
// Pictures that carry the word "logo" but belong to someone else: payment marks, review sites, memberships.
const NOT_THEIRS = /(facebook|instagram|linkedin|youtube|tiktok|google|payment|visa|mastercard|amex|afterpay|zip-?pay|paypal|stripe|hipages|oneflare|airtasker|houzz|badge|award|partner|member|association|accredit|certif|sponsor|supplier|brands?[-_/]|client)/i;
// The real address of a picture: lazy loaders park it in data- attributes and leave a blank placeholder in src.
function imgSrc(tag) {
  const set = (v) => String(v || '').split(',')[0].trim().split(/\s+/)[0];
  for (const v of [attr(tag, 'data-src'), attr(tag, 'data-lazy-src'), attr(tag, 'data-original'), set(attr(tag, 'data-srcset')), attr(tag, 'src'), set(attr(tag, 'srcset'))]) {
    if (v && !/^data:/i.test(v)) return v;
  }
  return '';
}

// Logos named in the page's structured data, which is where a site tells Google what its logo is.
function ldLogos(html) {
  const out = [];
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 6) return;
    if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
    const l = o.logo;
    if (typeof l === 'string') out.push(l);
    else if (l && typeof l === 'object') { const u = l.url || l.contentUrl || l['@id']; if (typeof u === 'string') out.push(u); }
    for (const k of Object.keys(o)) if (k !== 'logo') walk(o[k], depth + 1);
  };
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim()), 0); } catch (e) { /* a broken block is skipped */ }
  }
  return out;
}

export function logoCandidates(html, base) {
  html = String(html || '');
  const abs = (u) => { try { const x = new URL(String(u).replace(/&amp;/g, '&').trim(), base); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };
  const out = [];
  const add = (u) => { const a = abs(u); if (a && !out.includes(a)) out.push(a); };
  let home = ''; try { home = new URL(base).origin; } catch (e) { /* no base: links are not compared */ }
  const isHome = (href) => { try { const x = new URL(String(href).replace(/&amp;/g, '&'), base); return x.origin === home && /^\/?(index\.(html?|php))?$/.test(x.pathname) && !x.hash; } catch (e) { return false; } };

  // 1. a picture marked as the logo, the ones in the header first
  const head = (/<header\b[\s\S]*?<\/header>/i.exec(html) || [''])[0];
  const named = (part) => {
    for (const tag of part.match(/<img\b[^>]*>/gi) || []) {
      const src = imgSrc(tag); if (!src) continue;
      const hay = [attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'alt'), src].join(' ');
      if (/logo/i.test(hay) && !NOT_THEIRS.test(hay)) add(src);
    }
  };
  named(head);
  // 2. what the site itself calls its logo
  const ld = ldLogos(html).filter((u) => !/apple-touch-icon|favicon/i.test(u));
  // 3. pictures that link back to the home page: the logo on nearly every site, whatever it is called.
  //    One whose link or picture also says "logo" is as good as certain; the rest wait behind the named ones.
  const sure = [], linked = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]{0,1500}?)<\/a>/gi)) {
    const a = '<a ' + m[1] + '>', href = attr(a, 'href');
    if (!href || !isHome(href)) continue;
    const tag = (/<img\b[^>]*>/i.exec(m[2]) || [''])[0]; if (!tag) continue;
    const src = imgSrc(tag), hay = [attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'alt'), src].join(' ');
    if (!src || NOT_THEIRS.test(hay)) continue;
    (/logo|brand/i.test(hay + ' ' + attr(a, 'class') + ' ' + attr(a, 'id')) ? sure : linked).push(src);
    if (sure.length + linked.length >= 6) break;
  }
  sure.forEach(add);
  ld.forEach(add);
  named(html);
  if (linked[0]) add(linked[0]);
  // 4. last resort, the icon phones use for the site. One saved as a photo is usually a cropped picture, not a logo.
  const links = html.match(/<link\b[^>]*>/gi) || [];
  const touch = links.find((t) => /apple-touch-icon/i.test(attr(t, 'rel')));
  const icon = touch ? attr(touch, 'href') : '';
  if (icon && !/\.jpe?g(\?|$)/i.test(icon)) add(icon);
  return out.slice(0, 6);
}

// True when the address answers with a picture a browser can show as a logo.
async function isPicture(url, fetcher) {
  try {
    const res = await fetcher(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; site-preview)', Accept: 'image/*' }, signal: AbortSignal.timeout(3000), redirect: 'follow' });
    if (!res.ok) return false;
    const type = (res.headers.get('Content-Type') || '').toLowerCase();
    const size = +(res.headers.get('Content-Length') || 0);
    if (res.body && res.body.cancel) res.body.cancel().catch(() => {});
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml|avif|x-icon|vnd\.microsoft\.icon)/.test(type)) return false;
    return !size || size >= 200;   // a tracking pixel or an empty file is not a logo
  } catch (e) { return false; }
}

export async function pickLogo(html, base, fetcher = fetch) {
  const list = logoCandidates(html, base);
  if (!list.length) return '';
  const ok = await Promise.all(list.map((u) => isPicture(u, fetcher)));
  const k = ok.indexOf(true);
  return k < 0 ? '' : list[k];
}
