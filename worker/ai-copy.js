// Wording written for one business by Claude, for the general layout (a business that isn't one of our trades).
// Demo Studio sends the business type and the "What do they offer?" box; this returns the home page lines, the
// service rows and the FAQs in the shape demo.js build() takes as opts.ai. Needs the ANTHROPIC_API_KEY secret on the
// worker. With no key, or if the call fails or comes back in the wrong shape, it returns null and the demo is
// built with the standard wording, so a build never fails because of this.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';

const str = (max) => ({ type: 'string', description: `At most ${max} characters.` });
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['head', 'sub', 'h1', 'lede', 'words', 'st', 'band', 'q', 'services', 'faq'],
  properties: {
    head: str(48), sub: str(110), h1: str(60), lede: str(120),
    words: { type: 'array', items: str(22) },
    st: str(170),
    band: { type: 'array', items: str(90) },
    q: str(40),
    services: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'blurb', 'inc'],
      properties: { name: str(40), blurb: str(120), inc: { type: 'array', items: str(40) } } } },
    faq: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['q', 'a'], properties: { q: str(70), a: str(200) } } },
  },
};

const SYSTEM = `You write the words for a small local business's website. The site is a preview that a web designer shows the owner on a phone call, so the owner must read it and think "that sounds like us".

Voice: the owner talking. First person plural ("we"), short plain sentences, the words a customer of this kind of business would use. No slogans, no marketing adjectives (premium, bespoke, passionate, seamless, elevate, tailored), no exclamation marks, no dashes, no rhetorical questions in the body text, no lists of three for rhythm. Spell and phrase for the country you are given (Australia, United States or United Kingdom).

Only say what you were told or what is true of any business of this type. The site goes in front of the real owner, and an invented fact makes the designer look careless. So never state or imply: prices, discounts, opening hours, years in business, awards, staff names or numbers, reviews or ratings, guarantees, licences, insurance, delivery areas, brands stocked, or a street address. Do not mention the phone number; the page adds it.

Fields:
- head: a short greeting-style line for the top of inner pages.
- sub: one sentence saying what the business does and how to reach it (call, message or drop in, whichever fits).
- h1: the home page headline. Says what they do, in their words.
- lede: one or two sentences under the headline. Name the town.
- words: exactly 4 short endings for the line "<town> locals, ..." that rotate on the page, each lowercase and ending with a full stop, for example "fed." or "booked in.".
- st: two sentences about being a local business. Wrap the few words that matter most in [[double square brackets]], once.
- band: exactly 2 sentences shown large over a photo. The first invites people in, the second says what happens next.
- q: a short question heading above the contact form, for example "What can we help with?".
- services: one entry for each thing the business offers, in the order given, 2 to 5 entries. Keep the owner's own name for each, tidied up. blurb: one sentence on what the customer gets. inc: exactly 3 short plain points about that service, each true of any business offering it.
- faq: exactly 3 questions a customer of this business would really ask, with answers that stay inside the rules above. If the honest answer depends on something you were not told, say to call or message and they will tell you.`;

const clip = (v, max) => {
  const s = typeof v === 'string' ? v.split(/\s+/).filter(Boolean).join(' ') : '';
  return s && s.length <= max + 20 && !/[<>{}]/.test(s) ? s : '';
};

// Keep only what fits the page. Returns null if the core pieces are missing.
export function tidy(o) {
  if (!o || typeof o !== 'object') return null;
  const out = { copy: {} };
  const head = clip(o.head, 48), sub = clip(o.sub, 110);
  if (head) out.head = head;
  if (sub) out.sub = sub;
  const h1 = clip(o.h1, 60), lede = clip(o.lede, 120), q = clip(o.q, 40);
  if (h1) out.copy.h1 = h1;
  if (lede) out.copy.lede = lede;
  if (q) out.copy.q = q;
  const st = clip(o.st, 170);
  if (st && /\[\[[^\]]+\]\]/.test(st)) out.copy.st = st;
  const words = Array.isArray(o.words) ? o.words.map((w) => clip(w, 22)).filter(Boolean) : [];
  if (words.length === 4) out.copy.words = words;
  const band = Array.isArray(o.band) ? o.band.map((w) => clip(w, 90)).filter(Boolean) : [];
  if (band.length === 2) out.copy.band = band;
  const services = (Array.isArray(o.services) ? o.services : []).map((s) => {
    const inc = Array.isArray(s && s.inc) ? s.inc.map((x) => clip(x, 40)).filter(Boolean).slice(0, 3) : [];
    return { name: clip(s && s.name, 40), blurb: clip(s && s.blurb, 120), inc };
  }).filter((s) => s.name && s.blurb && s.inc.length === 3).slice(0, 5);
  if (services.length >= 2) out.services = services;
  const faq = (Array.isArray(o.faq) ? o.faq : []).map((f) => [clip(f && f.q, 70), clip(f && f.a, 200)]).filter(([a, b]) => a && b).slice(0, 3);
  if (faq.length === 3) out.faq = faq;
  return out.services && out.copy.h1 ? out : null;
}

const COUNTRY = { AU: 'Australia', US: 'United States', UK: 'United Kingdom' };

export async function writeCopy(env, { name, type, town, state, market, offers }) {
  if (!env.ANTHROPIC_API_KEY) return { copy: null, why: 'off' };
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 });
  const brief = [
    `Business name: ${name}`,
    `Type of business: ${type}`,
    `Town: ${town}${state ? ', ' + state : ''}`,
    `Country: ${COUNTRY[market] || COUNTRY.AU}`,
    offers ? `What they offer, in the designer's words: ${offers}` : 'What they offer: not given. Choose the 4 or 5 things a business of this type always offers.',
  ].join('\n');
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: brief }],
    });
    if (response.stop_reason !== 'end_turn') return { copy: null, why: response.stop_reason || 'stopped' };
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const copy = tidy(JSON.parse(text));
    return { copy, why: copy ? 'ok' : 'shape', usage: response.usage };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { copy: null, why: 'key' };
    if (e instanceof Anthropic.RateLimitError) return { copy: null, why: 'busy' };
    if (e instanceof Anthropic.APIError) { console.log('[ai-copy] ' + e.status + ' ' + e.message); return { copy: null, why: 'api' }; }
    console.log('[ai-copy] ' + (e && e.message ? e.message : e));
    return { copy: null, why: 'error' };
  }
}
