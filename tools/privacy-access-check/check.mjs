// Privacy and accessibility check for a website. Opens each page in a real browser on a phone-sized and a computer-sized screen.
//   cd tools/privacy-access-check && npm install && npx playwright install chromium      (first time only)
//   node check.mjs https://customerdomain.com.au
//   node check.mjs --list sites.txt                          one address per line
//   node check.mjs https://flowxel.com --folder ../..        test a folder on this computer as if it were already live at that address
//   Options: --pages 12 (most pages to open per site)   --json out.json
// RED = fix before it goes live. YELLOW = fix soon or have a reason. GREEN = fine.
// The accessibility rules are axe-core's WCAG 2.2 A and AA tests. A computer finds only part of what a person would, and none of this is legal advice.
import { readFileSync, existsSync, statSync, writeFileSync } from 'fs';
import { join, extname } from 'path';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);

// Other companies' services a page may load. ads and stats need a yes first in the UK and EU when they keep anything on the device.
const SERVICES = [
  ['ads', 'Meta pixel', /connect\.facebook\.net|facebook\.com\/tr/], ['ads', 'Google Ads', /googleadservices|doubleclick\.net|googlesyndication/],
  ['ads', 'TikTok pixel', /analytics\.tiktok\.com/], ['ads', 'LinkedIn Insight', /snap\.licdn\.com|px\.ads\.linkedin/], ['ads', 'OpenAI ads pixel', /bzrcdn\.openai\.com/, 'OpenAI'],
  ['stats', 'Google Analytics', /googletagmanager\.com|google-analytics\.com/], ['stats', 'Hotjar', /hotjar\.com/], ['stats', 'Microsoft Clarity', /clarity\.ms/],
  ['quiet stats', 'PostHog', /posthog\.com/], ['quiet stats', 'Umami', /umami|\/u\/script\.js|\/\/(analytics|stats)\.[^/]+\/script\.js/],
  ['embed', 'Google Maps', /google\.com\/maps|maps\.google|maps\.gstatic/, 'Google'], ['embed', 'YouTube', /youtube\.com\/embed|ytimg/], ['embed', 'Vimeo', /player\.vimeo/], ['embed', 'Calendly', /calendly\.com/],
  ['font', 'Google Fonts', /fonts\.(googleapis|gstatic)\.com/, 'Google'], ['font', 'Fontshare', /fontshare\.com/],
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.mp4': 'video/mp4' };

export async function check(browser, site, { folder = '', max = 12, start = [] } = {}) {
  const origin = new URL(site).origin, found = [], pages = [], used = new Map();
  const add = (grade, name, where) => { const f = found.find((x) => x.name === name && x.grade === grade); if (!f) found.push({ grade, name, where: [where] }); else if (!f.where.includes(where)) f.where.push(where); };
  const file = (path) => [path, path + '.html', join(path, 'index.html')].map((p) => join(folder, decodeURIComponent(p))).find((p) => existsSync(p) && statSync(p).isFile());
  const serve = async (r) => {
      const u = new URL(r.request().url());
      if (folder && u.origin === origin) { const f = file(u.pathname); return f ? r.fulfill({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); }
      if (u.origin !== origin && /^http/.test(u.protocol)) {
        const s = SERVICES.find(([, , re]) => re.test(u.href));
        if (s) { const at = new URL(r.request().frame().url() || site).pathname; used.set(s[1], { kind: s[0], says: s[3] || s[1], at: used.get(s[1])?.at || at }); }
        if (folder || s) return r.abort();   // Never add a visit to anyone's statistics.
      }
      return r.continue();
  };
  const ctx = async (size) => {
    const c = await browser.newContext({ viewport: size, timezoneId: 'Australia/Sydney', locale: 'en-AU', reducedMotion: 'reduce' });
    await c.route('**/*', serve);
    return c;
  };
  const phone = await ctx({ width: 390, height: 844 }), desk = await ctx({ width: 1366, height: 900 });
  const queue = start.length ? [...start] : [new URL(site).pathname], seen = new Set();
  let privacyText = '', privacyUrl = '';
  const visit = async (path) => {
    const p = await desk.newPage();
    try {
      const res = await p.goto(origin + path, { waitUntil: 'load', timeout: 20000 });
      if (!res || res.status() !== 200) { folder ? add('YELLOW', 'A linked page is not in this folder (check it on the live site)', path) : add('RED', 'A linked page does not open', path); return; }
      await p.waitForTimeout(400);
      const info = await p.evaluate(() => {
        const shown = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
        const isPriv = (a) => /privacy/i.test(a.textContent + a.getAttribute('href'));
        const views = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => { const e = h.length > 1 && document.getElementById(h.slice(1)); return e && getComputedStyle(e).display === 'none'; });
        const links = [...document.querySelectorAll('a[href]')].map((a) => [new URL(a.getAttribute('href'), location.href), a]);
        return { views, note: !!document.getElementById('privacy') && getComputedStyle(document.getElementById('privacy')).display !== 'none', text: document.body.innerText + ' ' + document.body.textContent, hrefs: links.map(([u]) => u.href), priv: links.filter(([, a]) => isPriv(a)).map(([u]) => u.href),
          forms: [...document.querySelectorAll('form')].filter((f) => f.querySelector('input[type=tel],input[type=email],input[autocomplete=name],input[name*=name i],textarea'))
            .map((f) => ({ near: [...(f.closest('section,dialog,aside,main') || f.parentElement).querySelectorAll('a[href]')].some(isPriv) || [...f.querySelectorAll('a[href]')].some(isPriv) })),
          ticked: [...document.querySelectorAll('input[type=checkbox]')].filter((b) => b.defaultChecked && /market|offer|news|email|sms|text me/i.test(b.closest('label')?.textContent || '')).length,
          skip: (() => { const f = document.querySelector('a[href],button'); return !!f && /^#/.test(f.getAttribute('href') || '') && /skip/i.test(f.textContent); })(),
          keyless: [...document.querySelectorAll('[onclick],[role=button]')].filter((e) => shown(e) && !/^(A|BUTTON|INPUT|SUMMARY|LABEL)$/.test(e.tagName) && e.tabIndex < 0).length };
      });
      pages.push({ path, ...info });
      if (info.note) { privacyText += info.text; privacyUrl ||= path + '#privacy'; }
      if (/privacy/.test(path)) { privacyText += info.text; privacyUrl ||= path; }
      if (info.forms.length && !info.forms.every((f) => f.near)) add('YELLOW', 'A form asks for personal details with no privacy link beside it', path);
      if (info.ticked) add('RED', 'A marketing box is ticked before the visitor chooses', path);
      if (!info.skip) add('YELLOW', 'No "skip to content" link for keyboard users', path);
      if (info.keyless) add('RED', 'Something can be clicked but not reached with a keyboard', path);
      // Press Tab through the page: every stop needs a visible change (on it, or on the box or label around it), and focus must keep moving.
      await p.evaluate(() => {
        window.__all = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,iframe,[tabindex]')];
        const one = (e) => { const s = getComputedStyle(e); return [s.outlineStyle === 'none' ? '' : s.outlineWidth + s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine].join('|'); };
        window.__look = (e) => [e, e.parentElement, e.nextElementSibling].filter(Boolean).map(one).join('~');
        document.documentElement.insertAdjacentHTML('beforeend', '<style>*{transition:none!important}</style>');
        window.__before = window.__all.map(window.__look);
      });
      let last = -2, stuck = 0;
      for (let i = 0; i < 30; i++) {
        await p.keyboard.press('Tab');
        const l = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const n = window.__all.indexOf(e); return { n, frame: e.tagName === 'IFRAME', same: n >= 0 && window.__look(e) === window.__before[n], html: e.outerHTML.slice(0, 90) }; });
        if (!l) break;
        stuck = l.n === last ? stuck + 1 : 0; last = l.n;
        if (l.frame) continue;
        if (stuck > 2) { add('RED', 'The keyboard gets stuck', `${path}: ${l.html}`); break; }
        if (l.same) add('RED', 'Keyboard focus cannot be seen', `${path}: ${l.html}`);
      }
      for (const [c, size] of [[phone, 'phone'], [desk, 'computer']]) {
        const q = c === desk ? p : await c.newPage();
        if (q !== p) await q.goto(origin + path, { waitUntil: 'load', timeout: 20000 });
        await q.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 15)); } scrollTo(0, 0); });
        await q.waitForTimeout(700);
        await q.evaluate(readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
        const out = await q.evaluate(() => axe.run(document, { iframes: false, resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
        for (const v of out.violations) for (const n of v.nodes) add(/critical|serious/.test(v.impact) && v.id !== 'label-content-name-mismatch' ? 'RED' : 'YELLOW', `Accessibility: ${v.help} [${v.id}]`, `${path} (${size}): ${n.target.join(' ')}${v.id === 'color-contrast' ? ' ' + (n.any[0]?.data?.contrastRatio || '') : ''}`);
        if (q !== p) await q.close();
      }
      for (const h of info.hrefs) { const u = new URL(h); if (u.origin === origin && !/\.\w{2,4}$/.test(u.pathname) && (!start.length || /privacy/.test(u.pathname))) queue[/privacy|accessib|contact/.test(u.pathname) ? 'unshift' : 'push'](u.pathname); }
      for (const v of info.views) if (!path.includes('#') && !start.length) queue.unshift(path + v);
      for (const h of info.priv) if (new URL(h).origin !== origin) privacyUrl ||= h;
    } catch (e) { add('RED', 'A page could not be checked', `${path}: ${String(e.message).split('\n')[0]}`); } finally { await p.close(); }
  };
  while (queue.length && seen.size < max) {
    const batch = [];
    while (queue.length && batch.length < 4 && seen.size < max) { const n = queue.shift(); if (!seen.has(n)) { seen.add(n); batch.push(n); } }
    await Promise.all(batch.map(visit));
  }
  // Open the pages with trackers once more as a visitor in London, where trackers need a yes first.
  const ads = [...used].filter(([, u]) => u.kind === 'ads');
  if (ads.length) {
    const c = await browser.newContext({ timezoneId: 'Europe/London', locale: 'en-GB' });
    await c.route('**/*', serve);
    for (const [name, u] of ads) { used.delete(name); const p = await c.newPage(); await p.goto(origin + u.at, { waitUntil: 'load', timeout: 20000 }).catch(() => {}); await p.waitForTimeout(500); await p.close(); const now = used.get(name); used.set(name, { ...u, uk: !!now }); }
    await c.close();
  }
  await phone.close(); await desk.close();
  const asks = pages.some((p) => p.forms.length);
  if (!privacyUrl) add(asks || used.size ? 'RED' : 'YELLOW', 'There is no privacy page', asks ? 'the site has a form that asks for personal details' : 'site');
  else for (const p of pages) if (!p.priv.length && !p.note && !/privacy/.test(p.path)) add('YELLOW', 'A page has no link to the privacy page', p.path);
  for (const [name, u] of used) {
    if (u.kind === 'ads') add(u.uk ? 'RED' : 'YELLOW', u.uk ? `${name} loads before the visitor agrees` : `${name} loads for visitors in Australia only. The privacy page must say so`, u.at);
    if (u.kind === 'stats') add('RED', `${name} loads before the visitor agrees`, u.at);
    if (u.kind === 'quiet stats') add('GREEN', `${name} counts visits (check it is set to keep nothing on the device)`, u.at);
    if (u.kind === 'embed') add('YELLOW', `${name} loads by itself, which gives it the visitor's address before they use it`, u.at);
    if (u.kind === 'font') add('YELLOW', `${name} is loaded from another company's server`, u.at);
    if (privacyText && !new RegExp(u.says, 'i').test(privacyText)) add('YELLOW', `The privacy page does not mention ${u.says}`, privacyUrl);
  }
  return { site, pages: pages.length, found: found.sort((a, b) => 'RYG'.indexOf(a.grade[0]) - 'RYG'.indexOf(b.grade[0])) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const take = (flag) => { const at = args.indexOf(flag); return at >= 0 ? args.splice(at, 2)[1] || '' : ''; };
  const folder = take('--folder'), max = +take('--pages') || 12, json = take('--json'), list = take('--list'), start = take('--only').split(',').filter(Boolean);
  const sites = [...args, ...(list ? readFileSync(list, 'utf8').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean) : [])].map((a) => (/^https?:/.test(a) ? a : 'https://' + a));
  if (!sites.length) { console.log('node check.mjs https://customerdomain.com.au   (or --list sites.txt)'); process.exit(2); }
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const results = [];
  for (const s of sites) results.push(await check(browser, s, { folder, max, start }));
  await browser.close();
  for (const r of results) {
    const n = (g) => r.found.filter((f) => f.grade === g).length;
    console.log(`\n${r.site}: ${r.pages} pages. ${n('RED')} red, ${n('YELLOW')} yellow.`);
    for (const f of r.found) { console.log(`${f.grade.padEnd(7)}${f.name} (${f.where.length})`); for (const w of f.where.slice(0, 4)) console.log(`         ${w}`); }
  }
  if (json) writeFileSync(json, JSON.stringify(results, null, 1));
  process.exitCode = results.some((r) => r.found.some((f) => f.grade === 'RED')) ? 1 : 0;
}
