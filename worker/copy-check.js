// Reads wording the way Evan would: does a line sound like an advert, or state something we can't know?
// These are the rules in "SOP - Write wording for any business" that a machine can check. ai-copy.js runs every
// AI-written line through it, asks once for a rewrite of the lines that fail, and drops any that still fail, so those
// parts of the page keep the standard wording. A person still reads the result (the Other industries list).

// [what to look for, why it fails, in plain words]
const RULES = [
  [/\b(quality|trusted|premium|bespoke|passionate|passion|seamless(ly)?|tailored|elevate[sd]?|solutions?|world[- ]class|cutting[- ]edge|state[- ]of[- ]the[- ]art|unparalleled|unmatched|unrivalled|exceptional|outstanding|top[- ]notch|hassle[- ]free|stress[- ]free|second to none|one[- ]stop|next level|game[- ]chang\w+|curated|boutique experience|experience the difference|excellence|expertise|professionalism|dedicated|committed|strive[sd]?|delight(ed|ful)?|thrilled|unlock|transform(s|ed|ing|ative)?|journey|vibrant|nestled|haven|oasis|testament|synerg\w+|leverag\w+|holistic|comprehensive|meticulous(ly)?|renowned|discerning)\b/i, 'sounds like an advert'],
  [/\b(look no further|pride ourselves|take pride|we understand that|go the extra mile|peace of mind|your needs|all your \w+ needs|needs and budget|whether you('re| are)|not just|more than just|so much more|welcome to|here at|at the heart of|in today's|when it comes to|rest assured|you deserve|we believe|our mission|our commitment|customer satisfaction|friendly team|friendly and professional|a wide range|wide variety|range of services)\b/i, 'is a stock phrase'],
  [/\b(the best|best in|number one|no\.? ?1|#1|cheapest|lowest prices?|unbeatable|guarantee[sd]?|award[- ]winning|leading|top[- ]rated|five[- ]star|5[- ]star|fully (licensed|insured)|licensed and insured|certified|accredited|qualified|years? of experience|decades?|since (19|20)\d\d|family[- ]owned|locally owned|open (7|seven) days|24\/7|same[- ]day|free (delivery|quote|quotes|consultation))\b/i, 'claims something we were not told'],
  [/!/, 'has an exclamation mark'],
  [/[\u2014\u2013]| - /, 'has a dash'],
  [/\p{Extended_Pictographic}/u, 'has an emoji'],
  [/(^|[\s(])[$£€]?\d[\d,.]*\s?(%|\+|k\b|am\b|pm\b)?(?=$|[\s).,;:?])/i, 'has a number, and numbers are not allowed in a demo'],
  [/\bfrom [\w' ]{2,30} to [\w' ]{2,30}[,.]/i, 'uses "from this to that"'],
  [/\b(cure[sd]?|pain[- ]free|risk[- ]free|100%|proven|clinically|miracle|permanent(ly)? (fix|remov)\w*|results guaranteed)\b/i, 'promises a result'],
];
const QUESTION = [/\?/, 'asks a question for effect'];

const clean = (s) => String(s == null ? '' : s).replace(/\[\[|\]\]/g, '');
// One piece of text -> the first reason it fails, or ''. `body` is running text, where a question mark is also a fail.
export function whyNot(text, body) {
  const t = clean(text);
  for (const [re, why] of body ? RULES.concat([QUESTION]) : RULES) if (re.test(t)) return why;
  return '';
}

// Every piece of a tidied copy object (the shape ai-copy.js tidy() returns), with where it sits.
function pieces(c) {
  const out = [], add = (where, text, body) => { if (typeof text === 'string' && text) out.push({ where, text, body: !!body }); };
  add('head', c.head); add('sub', c.sub, true);
  const k = c.copy || {};
  add('h1', k.h1); add('lede', k.lede, true); add('q', k.q); add('st', k.st, true);
  (k.words || []).forEach((w, i) => add('words.' + i, w));
  (k.band || []).forEach((w, i) => add('band.' + i, w, true));
  (k.steps || []).forEach((s, i) => { add('steps.' + i, s[0]); add('steps.' + i, s[1], true); });
  (c.services || []).forEach((s, i) => { add('services.' + i, s.name); add('services.' + i, s.blurb, true); (s.inc || []).forEach((x) => add('services.' + i, x)); });
  (c.faq || []).forEach((f, i) => { add('faq.' + i, f[0]); add('faq.' + i, f[1], true); });
  return out;
}

// -> [{ where, text, why }] for every line that fails.
// `name` is the business's own name: "Quality Meats" or "Studio 54" must not fail a line just by being named in it.
export function checkCopy(c, name) {
  if (!c || typeof c !== 'object') return [];
  const n = String(name || '').trim(), own = n.length > 2 ? (t) => t.split(n).join('Name') : (t) => t;
  return pieces(c).map((p) => ({ where: p.where, text: p.text, why: whyNot(own(p.text), p.body) })).filter((p) => p.why);
}

// Take the failing parts out. A part that is taken out keeps the page's standard wording. Returns null if nothing useful is left.
export function dropFailing(c, problems) {
  const bad = new Set(problems.map((p) => p.where));
  if (!bad.size) return c;
  const out = Object.assign({}, c, { copy: Object.assign({}, c.copy) });
  for (const k of ['head', 'sub']) if (bad.has(k)) delete out[k];
  for (const k of ['h1', 'lede', 'q', 'st']) if (bad.has(k)) delete out.copy[k];
  for (const k of ['words', 'band', 'steps']) if ([...bad].some((b) => b.startsWith(k + '.'))) delete out.copy[k];   // these only work as a full set
  if (out.services) { out.services = out.services.filter((_, i) => !bad.has('services.' + i)); if (out.services.length < 2) delete out.services; }
  if (out.faq) { out.faq = out.faq.filter((_, i) => !bad.has('faq.' + i)); if (out.faq.length < 3) delete out.faq; }
  return out.services || out.copy.h1 ? out : null;
}

// What to tell the writer when asking for the rewrite.
export const rewriteNote = (problems) => 'Some lines break the rules. Write the whole JSON again with these lines rewritten so they are plain and say only what you were told. Keep everything else as it is.\n'
  + problems.slice(0, 20).map((p) => `- "${p.text}" ${p.why}.`).join('\n');

// Every line of the final wording, flat, for a person to read. -> [{ part, text }]
const PART = { head: 'Page heading', sub: 'Under the heading', h1: 'Headline', lede: 'Opening line', q: 'Contact heading', st: 'About line', words: 'Rotating words', band: 'Photo band', steps: 'How it works', services: 'Service', faq: 'Question' };
export function linesToRead(c) {
  if (!c || typeof c !== 'object') return [];
  const by = new Map();
  for (const p of pieces(c)) { const key = /^(words|band)\./.test(p.where) ? p.where.split('.')[0] : p.where;   // the rotating words and the photo band read as one line each
    by.set(key, (by.get(key) || []).concat(clean(p.text))); }
  return [...by.entries()].map(([where, texts]) => ({ part: PART[where.split('.')[0]] || where, text: texts.join(' · ') }));
}
