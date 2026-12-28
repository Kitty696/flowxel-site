// Google-ready and AI-ready check for a finished website. Reads the site the way Google first sees it (the HTML, before any scripts run).
//   node tools/google-check/check.mjs https://customerdomain.com.au [--preview https://demo.flowxel.com/their-page] [--speed]
// Many sites at once, one address per line in the file:  node tools/google-check/check.mjs --list sites.txt
// --preview  the Flowxel copy of the same site, which must be hidden from Google once their own domain is live
// --speed    also asks Google PageSpeed Insights (set PSI_KEY if Google says the free limit is used up)
// Ends with exit code 1 if anything must be fixed before go-live. Steps: "SOP - Make a customer website Google-ready".
import { readFileSync } from 'fs';
import { pathToFileURL } from 'url';

const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
const DESK = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const MAX_PAGES = 60;

const decode = (s) => String(s).replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? decode(m[1] ?? m[2] ?? m[3]) : null; };
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || [];
const meta = (html, name) => { const t = tags(html, 'meta').find((x) => (attr(x, 'name') || '').toLowerCase() === name); return t ? attr(t, 'content') || '' : ''; };
const words = (html) => decode(html.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).split(/\s+/).filter(Boolean);
const blocked = (html, res) => /noindex|none/i.test(meta(html, 'robots') + ',' + meta(html, 'googlebot') + ',' + (res.headers.get('x-robots-tag') || ''));
const flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : x && typeof x === 'object' ? [x, ...Object.values(x).flatMap(flat)] : []);

// AI companies' crawlers. The first list fetches pages to answer people's questions; the second collects pages to train AI models.
const AI_ANSWERS = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User'];
const AI_TRAINING = ['GPTBot', 'ClaudeBot', 'Google-Extended'];
// Does robots.txt keep this crawler off the whole site? Its own group wins over the * group, and Allow: / wins over Disallow: /.
export function shutOut(robots, bot) {
  const groups = [];
  let open = null;
  for (const line of robots.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!open || open.rules.length) groups.push(open = { bots: [], rules: [] }); open.bots.push(m[2].toLowerCase()); }
    else if (open && (k === 'allow' || k === 'disallow')) open.rules.push([k, m[2]]);
  }
  const named = groups.filter((g) => g.bots.includes(bot.toLowerCase()));
  const rules = (named.length ? named : groups.filter((g) => g.bots.includes('*'))).flatMap((g) => g.rules);
  return rules.some(([k, v]) => k === 'disallow' && /^\/\*?$/.test(v)) && !rules.some(([k, v]) => k === 'allow' && /^\/\*?$/.test(v));
}

export async function check(site, { preview = '', fetch: get = fetch } = {}) {
  const fails = [], warns = [], passes = [];
  const rule = (name, problems, list = fails) => (problems.length ? list.push({ name, problems }) : passes.push(name));
  const load = async (url, ua = PHONE) => {
    try { const res = await get(url, { redirect: 'manual', headers: { 'user-agent': ua }, signal: AbortSignal.timeout(20000) }); return { res, status: res.status, body: await res.text(), to: res.headers.get('location') }; }
    catch (e) { return { res: new Response(null), status: 0, body: '', to: null, error: String(e.cause?.code || e.message) }; }
  };
  const follow = async (url) => { let at = url, r; for (let i = 0; i < 5; i++) { r = await load(at); if (!(r.status >= 300 && r.status < 400 && r.to)) break; at = new URL(r.to, at).href; } return { ...r, at }; };

  const first = await follow(new URL('/', site).href);
  const home = new URL(first.at);
  if (first.status !== 200) return { fails: [{ name: 'The home page opens', problems: [`${home.href} answered ${first.status || first.error}`] }], warns, passes, pages: 0 };

  // Read every page that can be reached by real links from the home page, plus everything in the sitemap
  const map = await load(new URL('/sitemap.xml', home).href);
  const listed = map.status === 200 ? [...map.body.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decode(m[1])) : [];
  const key = (u) => { const x = new URL(u, home); x.hash = ''; x.search = ''; return x.href; };
  const linked = new Set([home.href]), queue = [home.href], seen = new Set(), pages = [], bad = [], scriptLinks = [];
  for (const u of listed) if (URL.canParse(u) && new URL(u).host === home.host) queue.push(key(u));
  while (queue.length && pages.length < MAX_PAGES) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    const r = await load(url);
    if (r.status >= 300 && r.status < 400 && r.to) { const to = new URL(r.to, url); if (to.host === home.host) { queue.push(key(to.href)); if (linked.has(url)) linked.add(key(to.href)); } continue; }
    if (r.status !== 200) { bad.push(`${url} answered ${r.status || r.error}`); continue; }
    if (!/html/i.test(r.res.headers.get('content-type') || '')) continue;
    pages.push({ url, html: r.body, res: r.res });
    for (const a of tags(r.body, 'a')) {
      const h = attr(a, 'href');
      if (h == null || /^javascript:/i.test(h)) { scriptLinks.push(`${url}: ${a.slice(0, 80)}`); continue; }
      if (/^(mailto|tel|sms):/i.test(h) || !URL.canParse(h, url)) continue;
      const to = new URL(h, url);
      if (to.host === home.host && /^https?:/.test(to.protocol) && !/\.(jpe?g|png|webp|svg|pdf|css|js)$/i.test(to.pathname)) { linked.add(key(to.href)); queue.push(key(to.href)); }
    }
  }
  const each = (fn) => pages.flatMap((p) => { const x = fn(p); return x ? [`${p.url}: ${x}`] : []; });
  const canon = (p) => { const t = tags(p.html, 'link').find((x) => /(^|\s)canonical(\s|$)/i.test(attr(x, 'rel') || '')); return t ? attr(t, 'href') || '' : ''; };
  const repeats = (get1) => { const by = {}; for (const p of pages) { const v = get1(p); if (v) (by[v] ||= []).push(p.url); } return Object.entries(by).filter(([, u]) => u.length > 1).map(([v, u]) => `"${v}" is used on ${u.length} pages: ${u.join(', ')}`); };
  const titleOf = (p) => decode((p.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();

  rule('Words are in the page itself, not added by scripts', each((p) => { const n = words(p.html).length; return n < 80 ? `only ${n} words before scripts run` : ''; }));
  rule('Links are real links', scriptLinks);
  rule('Every linked page opens', bad);
  const robots = await load(new URL('/robots.txt', home).href);
  const isText = robots.status === 200 && !/<html/i.test(robots.body);
  const groups = isText ? robots.body.split(/(?=^user-agent:)/im).filter((g) => /^user-agent:\s*(\*|googlebot)\s*$/im.test(g)) : [];
  rule('robots.txt lets Google in', groups.some((g) => /^disallow:\s*\/\s*$/im.test(g)) ? ['robots.txt blocks the whole site'] : robots.status >= 500 || !robots.status ? [`robots.txt answered ${robots.status || robots.error}`] : []);
  rule('robots.txt points to the sitemap', isText && /^sitemap:\s*https?:/im.test(robots.body) ? [] : ['no Sitemap line in robots.txt'], warns);
  if (isText) {
    rule('AI assistants may read the site (robots.txt)', AI_ANSWERS.filter((b) => shutOut(robots.body, b)).map((b) => `robots.txt turns away ${b}`));
    rule('AI training crawlers may read the site (robots.txt)', AI_TRAINING.filter((b) => shutOut(robots.body, b)).map((b) => `robots.txt turns away ${b}. If the customer wants to be known by AI, set Training to Allow in Cloudflare: Security > Settings > AI Crawler and Agent access policies`), warns);
  }
  const turned = await Promise.all(AI_ANSWERS.map(async (b) => [b, (await load(home.href, `Mozilla/5.0 (compatible; ${b}/1.0)`)).status]));
  rule('AI assistants are not blocked at the door', turned.filter(([, n]) => n !== 200).map(([b, n]) => `a visit named ${b} was answered ${n || 'with nothing'}. Look in Cloudflare's AI Crawl Control: it may only be refusing our imitation of ${b}`), warns);
  rule('There is a facts page', pages.some((p) => /\/facts\/?$/.test(new URL(p.url).pathname)) ? [] : ['no /facts/ page. Build the site again to add it'], warns);
  rule('sitemap.xml lists the pages', !listed.length ? [`no usable sitemap at ${new URL('/sitemap.xml', home).href}`]
    : [...listed.filter((u) => !URL.canParse(u) || new URL(u).origin !== home.origin).map((u) => `${u} is not on ${home.origin}`),
      ...pages.filter((p) => !blocked(p.html, p.res) && !listed.map(key).includes(p.url)).map((p) => `${p.url} is missing from the sitemap`)]);
  rule('Every page can be reached by a link', pages.filter((p) => !linked.has(p.url)).map((p) => `${p.url} is only in the sitemap`), warns);
  rule('No page is hidden from Google (noindex)', each((p) => (blocked(p.html, p.res) ? 'has noindex' : '')));
  const made = new URL('/page-that-does-not-exist-' + Date.now().toString(36) + '/', home).href, gone = await load(made);
  rule('Missing pages answer 404', gone.status === 404 || gone.status === 410 ? [] : [`a made-up address answered ${gone.status || gone.error}`]);
  rule('Each page names its one address (canonical)', each((p) => { const c = canon(p); return !c ? 'no canonical link' : c !== p.url ? `points to ${c}` : ''; }));
  const twin = home.host.startsWith('www.') ? home.host.slice(4) : 'www.' + home.host;
  const other = await follow(`https://${twin}/`);
  if (!other.status) rule('www and non-www agree', [`https://${twin}/ does not open (${other.error})`], warns);
  else rule('www and non-www agree', new URL(other.at).host === home.host || canon({ html: other.body }) === home.href ? [] : [`https://${twin}/ shows its own copy`]);
  const plain = await load(`http://${home.host}/`);
  rule('http goes to https', plain.status >= 300 && plain.status < 400 && /^https:/.test(plain.to || '') ? [] : [`http://${home.host}/ answered ${plain.status || plain.error}`]);
  rule('Each page has its own title', [...each((p) => (titleOf(p) ? '' : 'no title')), ...repeats(titleOf)]);
  rule('Each page has its own description', [...each((p) => (meta(p.html, 'description') ? '' : 'no description')), ...repeats((p) => meta(p.html, 'description'))], warns);
  rule('One main heading per page', each((p) => { const n = tags(p.html, 'h1').length; return n === 1 ? '' : `${n} main headings`; }), warns);
  const desk = await Promise.all(pages.slice(0, 10).map(async (p) => [p, words((await load(p.url, DESK)).body).length]));
  rule('Phones get the same content', [...each((p) => (/width=device-width/.test(meta(p.html, 'viewport')) ? '' : 'not set up for phones')),
    ...desk.filter(([p, n]) => Math.abs(n - words(p.html).length) > n * 0.1).map(([p, n]) => `${p.url}: ${words(p.html).length} words on a phone, ${n} on a computer`)]);
  rule('Images have a description (alt)', each((p) => { const n = tags(p.html, 'img').filter((t) => attr(t, 'src') && attr(t, 'alt') == null && !/\salt(\s|>|\/)/i.test(t)).length; return n ? `${n} images with no alt` : ''; }));

  const broken = [];
  const data = pages.map((p) => ({ url: p.url, items: [...p.html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap((m) => { try { return flat(JSON.parse(m[1])); } catch (e) { broken.push(`${p.url}: structured data can't be read`); return []; } }) }));
  const biz = data.find((d) => d.url === home.href)?.items.find((x) => x.address && x.name);
  rule('Business details are marked up for Google', [...broken, ...(!biz ? ['the home page has no business name and address in structured data'] : ['telephone', 'url'].filter((k) => !biz[k]).map((k) => `structured data has no ${k}`))]);
  rule('No copied star rating in the markup', data.filter((d) => d.items.some((x) => x.aggregateRating && x.address)).map((d) => `${d.url}: Google does not allow a business to mark up its own Google rating`));
  rule('No preview or placeholder wording', each((p) => { const t = words(p.html).join(' '); return (t.match(/lorem ipsum|CHANGE_ME|Preview built for|Preview by Flowxel|added before going live|\[(?:name|town|phone|business)\]/i) || [])[0] || ''; }));
  if (preview) { const r = await follow(preview); rule('The Flowxel preview copy is hidden from Google', r.status === 200 && !blocked(r.body, r.res) && canon({ html: r.body }) !== home.href ? [`${preview} can be listed as a second copy`] : []); }
  if (pages.length >= MAX_PAGES) warns.push({ name: 'Large site', problems: [`only the first ${MAX_PAGES} pages were read`] });
  return { fails, warns, passes, pages: pages.length };
}

// Google's own speed test on a phone. Good: main content within 2.5 seconds, layout shift under 0.1.
async function speed(url) {
  const q = new URLSearchParams({ url, strategy: 'mobile', category: 'performance' });
  if (process.env.PSI_KEY) q.set('key', process.env.PSI_KEY);
  try {
    const r = await fetch('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' + q, { signal: AbortSignal.timeout(120000) });
    const j = await r.json();
    if (!r.ok) return `not measured: ${j.error?.message || r.status}`;
    const a = j.lighthouseResult.audits, lcp = a['largest-contentful-paint'].numericValue / 1000, cls = a['cumulative-layout-shift'].numericValue;
    return `${lcp <= 2.5 && cls <= 0.1 ? 'good' : 'NEEDS WORK'}: main content in ${lcp.toFixed(1)}s (aim 2.5 or less), layout shift ${cls.toFixed(2)} (aim 0.1 or less)`;
  } catch (e) { return 'not measured: ' + e.message; }
}

// Checks many sites, five at a time. One site that fails to load never stops the rest.
export async function checkAll(sites, options = {}) {
  const out = [];
  for (let i = 0; i < sites.length; i += 5) {
    out.push(...await Promise.all(sites.slice(i, i + 5).map(async (site) => {
      try { return { site, ...await check(site, options) }; }
      catch (e) { return { site, pages: 0, passes: [], warns: [], fails: [{ name: 'The check could finish', problems: [e.message] }] }; }
    })));
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const take = (flag) => { const at = args.indexOf(flag); return at >= 0 ? args.splice(at, 2)[1] || '' : ''; };
  const preview = take('--preview'), file = take('--list');
  const listed = file ? readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean) : [];
  const sites = [...args.filter((a) => !a.startsWith('--')), ...listed].map((a) => (/^https?:\/\//.test(a) ? a : 'https://' + a));
  if (!sites.length || sites.some((s) => !URL.canParse(s)) || (preview && sites.length > 1)) {
    console.log('One site:   node tools/google-check/check.mjs https://customerdomain.com.au [--preview <address>] [--speed]\nMany sites: node tools/google-check/check.mjs --list sites.txt [--speed]   (one address per line)');
    process.exit(2);
  }
  const results = await checkAll(sites, { preview });
  const show = (list, mark) => { for (const x of list) { console.log(`${mark} ${x.name}`); for (const p of x.problems.slice(0, 8)) console.log(`     ${p}`); if (x.problems.length > 8) console.log(`     and ${x.problems.length - 8} more`); } };
  for (const r of results) {
    console.log(`\n${r.site}: ${r.pages} pages read\n`);
    show(r.fails, 'FIX  '); show(r.warns, 'LOOK ');
    if (sites.length === 1) for (const p of r.passes) console.log(`ok    ${p}`);
    if (args.includes('--speed')) console.log(`\nSpeed on a phone: ${await speed(r.site)}`);
  }
  if (sites.length > 1) {
    console.log('\nAll sites');
    for (const r of results) console.log(`${r.fails.length ? 'NOT READY' : 'READY    '}  ${r.site}  (${r.fails.length} to fix, ${r.warns.length} to look at)`);
  }
  console.log('\nBy hand: facts checked by the customer, Search Console, Google Business Profile.');
  const bad = results.filter((r) => r.fails.length).length;
  if (sites.length === 1) console.log(bad ? `\nNOT READY: ${results[0].fails.length} to fix.` : '\nREADY for the steps by hand.');
  process.exitCode = bad ? 1 : 0;
}
