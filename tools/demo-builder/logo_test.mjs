// Offline checks for worker/logo.js: which picture on a home page is taken as the business's logo.
// Run: node tools/demo-builder/logo_test.mjs
import { logoCandidates, pickLogo } from '../../worker/logo.js';

let n = 0, bad = 0;
const is = (what, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`FAIL ${what}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); } };
const B = 'https://www.example.com.au/';
const first = (html) => logoCandidates(html, B)[0] || '';

is('picture named logo in the header', first('<header><a href="/"><img class="site-logo" src="/img/mark.png"></a></header>'), B + 'img/mark.png');
is('header logo beats one further down', first('<img src="/footer-logo.png"><header><img alt="Acme logo" src="/a.svg"></header>'), B + 'a.svg');
is('lazy-loaded logo: the real address, not the placeholder', first('<header><img class="logo" src="data:image/gif;base64,R0lGOD" data-src="/real-logo.webp"></header>'), B + 'real-logo.webp');
is('home link picture with no "logo" anywhere', first('<div><a href="https://www.example.com.au/"><img src="/uploads/933-1920w.png" alt="Acme Plumbing"></a></div>'), B + 'uploads/933-1920w.png');
is('home link marked as the brand wins over a banner that links home', logoCandidates('<a href="/"><img src="/banner.jpg"></a><a class="navbar-brand" href="/"><img src="/acme.png"></a>', B).slice(0, 2), [B + 'acme.png', B + 'banner.jpg']);
is('logo named in structured data', first('<script type="application/ld+json">{"@graph":[{"@type":"Plumber","logo":{"@type":"ImageObject","url":"https://cdn.example.com/brand.png"}}]}</script>'), 'https://cdn.example.com/brand.png');
is('structured data that is broken is skipped', first('<script type="application/ld+json">{oops</script><img id="logo" src="/l.png">'), B + 'l.png');
is('payment and partner marks are not theirs', logoCandidates('<img src="/visa-logo.png"><img class="partner-logo" src="/p.png"><img alt="Google logo" src="/g.png"><a href="/"><img src="/img/afterpay.svg"></a>', B), []);
is('a link to another page is not the home link', logoCandidates('<a href="/services/"><img src="/van.jpg"></a>', B), []);
is('phone icon as a last resort', first('<link rel="apple-touch-icon" href="/apple-touch-icon.png">'), B + 'apple-touch-icon.png');
is('a phone icon saved as a photo is left out', logoCandidates('<link rel="apple-touch-icon" href="/wp-content/cropped-IMG_3321-180x180.jpg">', B), []);
is('only https addresses', logoCandidates('<img class="logo" src="http://insecure.example.com/l.png">', B), []);
is('nothing on the page', logoCandidates('<p>Hello</p>', B), []);

// pickLogo opens the candidates and keeps the first that is really a picture
const web = (map) => async (u) => { const r = map[u]; if (!r) throw new Error('down'); return new Response('x', { status: r[0], headers: { 'Content-Type': r[1], 'Content-Length': String(r[2] ?? 5000) } }); };
const two = '<header><img class="logo" src="/gone.png"></header><a class="brand" href="/"><img src="/ok.svg"></a>';
is('a logo that will not open is passed over', await pickLogo(two, B, web({ [B + 'gone.png']: [404, 'text/html'], [B + 'ok.svg']: [200, 'image/svg+xml'] })), B + 'ok.svg');
is('a page served in place of the picture is passed over', await pickLogo(two, B, web({ [B + 'gone.png']: [200, 'text/html; charset=utf-8'], [B + 'ok.svg']: [200, 'image/svg+xml'] })), B + 'ok.svg');
is('an empty file is not a logo', await pickLogo(two, B, web({ [B + 'gone.png']: [200, 'image/png', 43], [B + 'ok.svg']: [200, 'image/svg+xml'] })), B + 'ok.svg');
is('nothing opens: no logo, the demo keeps the name', await pickLogo(two, B, web({})), '');

console.log(bad ? `${bad} of ${n} failed` : `${n} passed`);
process.exit(bad ? 1 : 0);
