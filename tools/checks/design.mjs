// Design check for the demo sites: the tells that make a site look made by AI, and the details that make it look expensive.
// Run: node tools/checks/design.mjs   (from the repo root). Exits 1 if anything fails.
// It reads the shared stylesheet, the page templates and the trade wording. It does not look at pictures:
// tools/demo-builder/DESIGN.md has the by-eye list.
import { readFileSync } from 'node:fs';

const css = readFileSync('demo/_/v9/v9.css', 'utf8');
const js = readFileSync('demo/_/v9/v9.js', 'utf8');
const tpl = ['v9_home.html', 'v9_film.html', 'v9_inner.html'].map((f) => readFileSync('tools/demo-builder/' + f, 'utf8'));
const words = ['trades.py', 'voice.py', 'markets.py', 'films.py'].map((f) => readFileSync('tools/demo-builder/' + f, 'utf8')).join('\n');
const pages = tpl.join('\n');

let failed = 0;
const check = (name, ok, more) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !more ? '' : '\n        ' + more)); if (!ok) failed++; };
const count = (s, rx) => (s.match(rx) || []).length;
const found = (s, rx) => [...new Set(s.match(rx) || [])].slice(0, 6).join(', ');

console.log('Looks made by AI');
check('no gradient-filled text', !/background-clip:\s*text/.test(css));
check('no purple or pink gradient washes', !/gradient\([^)]*(purple|violet|magenta|fuchsia|pink)/i.test(css));
check('frosted glass at most once', count(css, /backdrop-filter\s*:/g) <= 1, count(css, /backdrop-filter\s*:/g) + ' uses');
check('no neon glow around boxes or text', !/box-shadow:[^;}]*0 0 (2\d|[3-9]\d|\d{3,})px[^;}]*(var\(--a\)|#[0-9a-f]{3,8})/i.test(css) && !/text-shadow:[^;}]*0 0 \d+px[^;}]*var\(--a\)/.test(css));
check('no pill buttons', !/\.b\{[^}]*border-radius:\s*(999|9999|100)px/.test(css));
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
check('no emoji in the templates or the wording', !found(pages + words, EMOJI), found(pages + words, EMOJI));
const BADGE = /AI[- ]powered|powered by AI|next[- ]gen|revolutionary|world[- ]class|cutting[- ]edge/gi;
check('no "AI-powered" style badges', !found(pages + words, BADGE), found(pages + words, BADGE));
const HYPE = /\b(seamless|elevate[sd]?|unleash|unlock|bespoke|unforgettable|discover your next|transform your|take your .{0,20} to the next level)\b/gi;
check('no hype words in the wording', !found(words, HYPE), found(words, HYPE));
const VAGUE = />\s*(Get started|Learn more|Click here|Submit|Read more|Explore)\s*</gi;
check('buttons say what happens ("Get a free quote", not "Get started")', !found(pages, VAGUE), found(pages, VAGUE));
const SCARCE = /\b(only \d+ (spots?|left)|spots? left|selling fast|limited time|hurry)\b/gi;
check('no made-up scarcity', !found(pages + words, SCARCE), found(pages + words, SCARCE));

console.log('\nLooks expensive');
const heroes = [tpl[0], tpl[1]].map((t) => (t.match(/<div class="ctas">[\s\S]*?<\/div>/) || [''])[0]);
check('one main button in the top section', heroes.every((h) => count(h, /class="b"/g) === 1), heroes.map((h) => count(h, /class="b"/g)).join(' and '));
check('the second action up top is a plain link on computers', /\.ctas \.b\+\.b\.o\{[^}]*border:0/.test(css));
check('headings and paragraphs avoid a lone last word', /text-wrap:\s*balance/.test(css) && /text-wrap:\s*pretty/.test(css));
check('pages change with a transition, not a flash', /@view-transition\s*\{\s*navigation:\s*auto/.test(css));
check('sections arrive with a transition', /animation-timeline:\s*view\(\)/.test(css));
check('things move at different speeds as you scroll', /yPercent/.test(js));
check('text and pictures animate in as you reach them', /SplitText/.test(js) && /IntersectionObserver/.test(js));
check('the pointer does something of its own', /i\.cur/.test(css));
check('films play where you look', /\.play\(\)/.test(js));
check('buttons and links answer a hover and a press', /\.b:hover/.test(css) && /\.b:active/.test(css) && /\.nav a:hover/.test(css));
check('keyboard users can see where they are', /:focus-visible/.test(css));
check('all of it switches off for people who ask for less motion', count(css, /prefers-reduced-motion/g) >= 3 && /prefers-reduced-motion/.test(js));

console.log(failed ? `\n${failed} check(s) failed.` : '\nAll design checks passed.');
process.exit(failed ? 1 : 0);
