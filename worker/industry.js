// Businesses that aren't one of our trades.
// Each one built is sorted into one of four groups (the voices in "SOP - Write wording for any business"), flagged if
// its industry has advertising rules, and written to a list so we can see which kinds of business keep turning up.
// The list lives in the DEMOS store under "x-other/<slug>". A demo's own pages are stored as "<slug>/<page>", and
// /demo/ only ever reads keys that end in "/", so a list entry can never be served as a page.
// GET /api/demo/other (Authorization: Bearer <build key>) returns the list, newest first, with counts by type and group.
//   ?format=csv gives the same rows as a spreadsheet file.

export const GROUPS = {
  trade: 'Trades and outdoor work',
  shop: 'Shops, food and hospitality',
  care: 'Health, beauty, fitness and care',
  professional: 'Professional services',
  other: 'Not sorted yet',
};

// First match wins, so the narrower lists sit above the broader ones.
const SORT = [
  ['professional', /\b(account(ant|ants|ing)|bookkeep\w*|tax agents?|lawyers?|solicitors?|conveyanc\w*|law firms?|legal|notary|mortgage|brokers?|financ\w*|insurance|real estate|estate agents?|property manage\w*|architects?|engineers?|surveyors?|town planners?|consult\w*|recruit\w*|migration agents?|marketing|web design\w*|it support|printers?|signwrit\w*|funeral\w*|travel agents?|driving schools?|tutor\w*|photograph\w*|videograph\w*|celebrants?)\b/],
  ['care', /\b(physio\w*|chiro\w*|osteo\w*|dent(al|ist|ists)|orthodont\w*|doctors?|gp|medical|clinics?|podiatr\w*|optom\w*|psycholog\w*|counsell\w*|speech patholog\w*|occupational therap\w*|dietit\w*|naturopath\w*|acupunctur\w*|massage|pharmac\w*|chemists?|vets?|veterinar\w*|hair\w*|barbers?|beaut\w*|nails?|lash\w*|brows?|spas?|salons?|tattoo\w*|cosmetic\w*|skin\w*|gyms?|fitness|personal train\w*|pilates|yoga|martial arts|dance|swim schools?|child ?care|day ?care|kindergarten|preschool|aged care|disability|ndis|support work\w*|nurs\w*|pet groom\w*|dog groom\w*|dog walk\w*|kennels?|catter\w*|dog train\w*)\b/],
  ['shop', /\b(caf[eé]s?|coffee|restaurants?|bakery|bakeries|bakers?|butchers?|takeaways?|fish and chips|pizza\w*|burgers?|kebabs?|pubs?|bars?|hotels?|motels?|bed and breakfast|accommodation|caravan parks?|brewer\w*|winer\w*|cellar doors?|bottle shops?|cater\w*|food trucks?|delis?|grocer\w*|florists?|flowers?|nurser\w*|garden centres?|bookshops?|book ?stores?|boutiques?|cloth\w*|fashion|shoes?|jewell\w*|gifts?|toys?|newsagen\w*|hardware|furniture|bikes?|bicycles?|surf shops?|tackle|pet shops?|pet stores?|markets?|galler\w*|cinemas?|tyres?|car wash\w*|laundromats?|dry clean\w*|tailors?|alterations|op shops?|antiques?)\b/],
  ['trade', /\b(scaffold\w*|damp proof\w*|insulat\w*|render\w*|brick\w*|stonemason\w*|waterproof\w*|asbestos|demolition|excavat\w*|drill\w*|weld\w*|fabricat\w*|joiner\w*|shopfit\w*|blinds?|awnings?|curtains?|garage doors?|gates?|security|alarms?|cctv|antenna\w*|appliance repair\w*|upholster\w*|chimney\w*|gutter\w*|window clean\w*|septic|plant hire|towing|mobile mechanics?|panel beat\w*|smash repairs?|auto electric\w*|windscreens?|boat\w*|marine|farm\w*|agricultur\w*|contractors?|install\w*|repairs?|maintenance)\b/],
  ['shop', /\b(shops?|stores?|retail\w*)\b/],
];

// Industries where the owner has advertising rules to follow. Evan reads the wording before it is shown.
const REGULATED = [
  ['ask first', /\b(alcohol|bottle shops?|brewer\w*|winer\w*|cellar doors?|gambling|betting|vap\w*|tobacco\w*|weight loss|cosmetic (surg\w*|inject\w*|procedures?)|botox|fillers?)\b/],
  ['health', /\b(physio\w*|chiro\w*|osteo\w*|dent(al|ist|ists)|orthodont\w*|doctors?|gp|medical|podiatr\w*|optom\w*|psycholog\w*|speech patholog\w*|occupational therap\w*|pharmac\w*|chemists?|nurs\w*|acupunctur\w*|chinese medicine)\b/],
  ['finance', /\b(mortgage|brokers?|financ\w*|insurance|account(ant|ants|ing)|tax agents?|financial (advis|plann)\w*)\b/],
  ['legal', /\b(lawyers?|solicitors?|conveyanc\w*|law firms?|legal|migration agents?)\b/],
  ['care services', /\b(ndis|disability|aged care|support work\w*|child ?care|day ?care)\b/],
];

const tidy = (s, max) => String(s == null ? '' : s).replace(/[<>{}\u0000-\u001f]/g, ' ').split(/\s+/).filter(Boolean).join(' ').slice(0, max);

// "Physiotherapist" -> { group: 'care', group_name: 'Health, beauty, fitness and care', regulated: 'health' }
export function sortIndustry(type) {
  const t = tidy(type, 80).toLowerCase();
  const hit = t && SORT.find(([, re]) => re.test(t));
  const reg = t && REGULATED.find(([, re]) => re.test(t));
  const group = hit ? hit[0] : 'other';
  return { group, group_name: GROUPS[group], regulated: reg ? reg[0] : '' };
}

// One line for the wording brief, so the AI writes in the right voice for the group.
const VOICES = {
  trade: 'Voice for this business: the tradesperson talking on the phone. Plain and direct.',
  shop: 'Voice for this business: the person behind the counter. Warm and plain, and people can drop in.',
  care: 'Voice for this business: calm and plain. Never promise or imply a result from a treatment, class or service.',
  professional: 'Voice for this business: plain and exact. No slang, and never promise an outcome.',
};
const CAUTION = {
  health: 'This is a regulated health business. Do not write "cure", "safe", "pain free", before and after claims, or anything that makes a reader expect a result.',
  finance: 'This is a regulated finance business. Do not write about returns, rates, approvals or savings, and nothing that reads as personal advice.',
  legal: 'This is a legal business. Do not promise outcomes and do not call anyone a specialist.',
  'care services': 'This business looks after people. Write nothing about any client, and nothing about funding they will get.',
  'ask first': 'This type of business has strict advertising rules. Say only what it sells and how to get in touch.',
};
export function voiceFor(type) {
  const s = sortIndustry(type);
  return [VOICES[s.group], CAUTION[s.regulated]].filter(Boolean).join('\n');
}

const KEY = 'x-other/';
const slugOk = (s) => typeof s === 'string' && /^[a-z0-9-]{1,120}$/.test(s);

// Write (or refresh) the list entry for a demo that used the general layout. Never stops a build.
export async function noteOther(env, { slug, name, type, town, state, market, website, ai, lead_id }) {
  try {
    if (!env.DEMOS || !slugOk(slug)) return null;
    const s = sortIndustry(type);
    const row = { name: tidy(name, 80), type: tidy(type, 60) || 'Not given', group: s.group, regulated: s.regulated, town: tidy(town, 60), state: tidy(state, 30),
      market: /^(AU|US|UK)$/.test(market) ? market : 'AU', website: tidy(website, 120), ai: !!ai, lead_id: tidy(lead_id, 60), built: new Date().toISOString() };
    if (!row.lead_id && env.DEMOS.getWithMetadata) {   // built again without the CRM's id: keep the one already on the list
      const old = await env.DEMOS.getWithMetadata(KEY + slug).catch(() => null);
      if (old && old.metadata && old.metadata.lead_id) row.lead_id = tidy(old.metadata.lead_id, 60);
    }
    await env.DEMOS.put(KEY + slug, '1', { metadata: row });   // everything is in the metadata, so the list is one call
    return Object.assign({ group_name: s.group_name }, s);
  } catch (e) { console.log('[other] ' + (e && e.message ? e.message : e)); return null; }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };   // a leading = + - @ would run as a formula in a spreadsheet

export async function handleOtherList(request, env, allowed) {
  if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405);
  if (!allowed) return json({ error: 'Not allowed.' }, 401);
  if (!env.DEMOS) return json({ error: 'The DEMOS storage is not connected to the worker.' }, 503);
  const items = [];
  let cursor;
  for (let page = 0; page < 5; page++) {   // up to 5,000 entries
    const r = await env.DEMOS.list({ prefix: KEY, cursor });
    for (const k of r.keys) {
      const m = k.metadata || {}, slug = k.name.slice(KEY.length);
      if (slugOk(slug)) items.push(Object.assign({}, m, { slug, group_name: GROUPS[m.group] || GROUPS.other, url: `https://flowxel.com/demo/${slug}/` }));
    }
    if (r.list_complete || !r.cursor) break;
    cursor = r.cursor;
  }
  items.sort((a, b) => String(b.built || '').localeCompare(String(a.built || '')));
  const tally = (key) => Object.entries(items.reduce((o, i) => { const k = i[key] || 'Not given'; o[k] = (o[k] || 0) + 1; return o; }, {}))
    .map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  if (new URL(request.url).searchParams.get('format') === 'csv') {
    const cols = ['built', 'name', 'type', 'group_name', 'regulated', 'town', 'state', 'market', 'website', 'url', 'lead_id'];
    const csv = [cols.join(',')].concat(items.map((i) => cols.map((c) => cell(i[c])).join(','))).join('\n');
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="other-industries.csv"', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  }
  return json({ ok: true, total: items.length, by_type: tally('type'), by_group: tally('group_name'), items });
}
