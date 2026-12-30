// Counting on customers' live sites, and a copy of a site to keep.
// Visits and taps on the phone number go to our own Umami (no cookies). It is off until a site is given its Umami website ID.
// Quote requests are counted here by month, always, because they already pass through this worker.
// POST /api/site/numbers      (Bearer key)  { slug } reads.  { slug, id } switches visit counting on, { slug, id: 'none' } switches it off.
//                             -> { name, id, months: [{ month: '2026-12', quotes }] }  this month first, then the five before it
// GET  /api/site/copy/<slug>  (Bearer key)  a zip of the site's pages and pictures, to keep in Dropbox.
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const UMAMI = 'https://analytics.flowxel.com/script.js';
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9-]{1,120}$/;
const site = (env, slug) => (SLUG.test(slug) ? env.DEMOS.get(`livecfg:${slug}`, 'json') : null);

// Months by Sydney time, this one first.
function months(count) {
  const [y, m] = new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' }).split('-').map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
}

// KV can lag, so two requests in the same second may count as one. A missed count must never stop a request reaching the customer.
export async function countQuote(env, slug) {
  const key = `quotes:${slug}:${months(1)[0]}`;
  try { await env.DEMOS.put(key, String((Number(await env.DEMOS.get(key)) || 0) + 1), { expirationTtl: 60 * 60 * 24 * 730 }); } catch (e) { console.log('[quotes] ' + e); }
}

export async function handleNumbers(request, env, authorised) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  let b;
  try { b = await request.json(); } catch (e) { b = null; }
  const slug = String((b && b.slug) || '').trim().toLowerCase(), cfg = await site(env, slug);
  if (!cfg) return json({ error: 'No live site with that name. Make the site live first.' }, 404);
  const id = String(b.id || '').trim().toLowerCase();
  if (id) {
    if (id !== 'none' && !ID.test(id)) return json({ error: 'That is not an Umami website ID. Copy it from the website\'s settings in Umami.' }, 400);
    cfg.visits = id === 'none' ? undefined : id;
    await env.DEMOS.put(`livecfg:${slug}`, JSON.stringify(cfg));
  }
  const list = await Promise.all(months(6).map(async (month) => ({ month, quotes: Number(await env.DEMOS.get(`quotes:${slug}:${month}`)) || 0 })));
  return json({ ok: true, slug, name: cfg.name, id: cfg.visits || '', months: list });
}

// Added as a page is served on the customer's own domain, so our own looks at flowxel.com/site/ are never counted.
export function addCounting(html, cfg, prefix, path) {
  if (!cfg || !cfg.visits || prefix !== '/' || !html.includes('</body>')) return html;
  if (path === 'privacy/') html = html.replace('<h3>Your choices</h3>', () => '<h3>Counting visits</h3><p>We count visits to this website, taps on our phone number and quote requests, to see what is useful. The counting is run by Flowxel, who look after this website. It uses no cookies and we don\'t use it to work out who you are.</p>\n<h3>Your choices</h3>');
  const at = html.lastIndexOf('</body>');
  return html.slice(0, at) + `<script src="${UMAMI}" data-website-id="${cfg.visits}" defer></script><script src="/count.js" defer></script>\n` + html.slice(at);
}

// ---- a zip with nothing squeezed: the pictures are already small
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const nums = (...pairs) => { const v = new DataView(new ArrayBuffer(pairs.reduce((n, [, w]) => n + w, 0))); let at = 0;
  for (const [x, w] of pairs) { if (w === 2) v.setUint16(at, x, true); else v.setUint32(at, x, true); at += w; } return new Uint8Array(v.buffer); };
function zip(files) {
  const enc = new TextEncoder(), parts = [], index = [];
  let at = 0, indexSize = 0;
  for (const [name, data] of files) {
    const n = enc.encode(name), body = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data);
    const common = [[0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc(body), 4], [body.length, 4], [body.length, 4], [n.length, 2], [0, 2]];   // names in UTF-8, stored as is
    const head = nums([0x04034b50, 4], [20, 2], ...common);
    const row = nums([0x02014b50, 4], [20, 2], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]);
    parts.push(head, n, body); index.push(row, n);
    at += head.length + n.length + body.length; indexSize += row.length + n.length;
  }
  return new Blob([...parts, ...index, nums([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [indexSize, 4], [at, 4], [0, 2])], { type: 'application/zip' });
}

export async function handleSiteCopy(request, env, authorised, slug) {
  if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405);
  if (!authorised) return json({ error: 'Not allowed.' }, 401);
  const cfg = await site(env, slug);
  if (!cfg) return json({ error: 'No live site with that name.' }, 404);
  const files = [['site.json', JSON.stringify(cfg, null, 2)]], shown = new Set();
  for (const path of cfg.pages || []) {
    const page = await env.DEMOS.get(`live:${slug}/${path}`);
    if (page == null) continue;
    for (const [, f] of page.matchAll(new RegExp(`/site/${slug}/img/([\\w.-]+)`, 'g'))) shown.add(f);
    files.push([path === '' || path.endsWith('/') ? path + 'index.html' : path, page.split(`/site/${slug}/`).join('/')]);
  }
  for (const f of shown) {
    const { value } = await env.DEMOS.getWithMetadata(`liveimg:${slug}/${f}`, 'arrayBuffer');
    if (value) files.push(['img/' + f, value]);
  }
  return new Response(zip(files), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${slug}.zip"`, 'Cache-Control': 'no-store' } });
}
