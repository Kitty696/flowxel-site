// Offline checks for worker/industry.js and the build API's "other industries" list.
// Run: node tools/demo-builder/industry_test.mjs
import { sortIndustry, voiceFor, noteOther, handleOtherList } from '../../worker/industry.js';
import { handleDemoBuild, serveDemo } from '../../worker/demo-api.js';
import { whyNot, checkCopy, dropFailing, linesToRead } from '../../worker/copy-check.js';
import { writeCopy } from '../../worker/ai-copy.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' -> ' + JSON.stringify(got) : '')); } };

// 1. Sorting
for (const [type, group, reg] of [
  ['Physiotherapist', 'care', 'health'], ['Dentist', 'care', 'health'], ['Yoga studio', 'care', ''], ['Hairdresser', 'care', ''], ['Barber shop', 'care', ''],
  ['Vet', 'care', ''], ['Childcare centre', 'care', 'care services'], ['NDIS provider', 'care', 'care services'],
  ['Cafe', 'shop', ''], ['Florist', 'shop', ''], ['Bakery', 'shop', ''], ['Bookshop', 'shop', ''], ['Bottle shop', 'shop', 'ask first'], ['Gift shop', 'shop', ''],
  ['Accountant', 'professional', 'finance'], ['Mortgage broker', 'professional', 'finance'], ['Solicitor', 'professional', 'legal'], ['Real estate agent', 'professional', ''],
  ['Photographer', 'professional', ''], ['Scaffolding', 'trade', ''], ['Damp proofing', 'trade', ''], ['Garage doors', 'trade', ''], ['Appliance repairs', 'trade', ''],
  ['Cosmetic injectables clinic', 'care', 'ask first'], ['Escape room', 'other', ''], ['', 'other', ''],
]) {
  const s = sortIndustry(type);
  ok(`sort ${type || '(empty)'}`, s.group === group && s.regulated === reg, s);
}
ok('sort survives odd input', sortIndustry({}).group === 'other' && sortIndustry(null).group === 'other' && sortIndustry('<script>alert(1)</script>').group === 'other');
ok('voice for health has the caution', /regulated health/.test(voiceFor('Physio')) && /calm and plain/i.test(voiceFor('Physio')));
ok('voice for unknown is empty', voiceFor('Escape room') === '');

// 2. The list, with pretend storage
function fakeKV() {
  const m = new Map();
  return { m,
    async put(k, v, o) { m.set(k, { v, metadata: o && o.metadata }); },
    async get(k) { return m.has(k) ? m.get(k).v : null; },
    async getWithMetadata(k) { return m.has(k) ? { value: m.get(k).v, metadata: m.get(k).metadata } : { value: null, metadata: null }; },
    async list({ prefix }) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, metadata: m.get(name).metadata })), list_complete: true }; } };
}
const env = { DEMOS: fakeKV(), STUDIO_KEY: 'k'.repeat(24), ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
const get = (path, key) => handleOtherList(new Request('https://flowxel.com' + path, { headers: key ? { Authorization: 'Bearer ' + key } : {} }), env, key === env.STUDIO_KEY);

ok('no key is refused', (await get('/api/demo/other')).status === 401);
ok('wrong key is refused', (await get('/api/demo/other', 'nope')).status === 401);
ok('empty list', (await (await get('/api/demo/other', env.STUDIO_KEY)).json()).total === 0);
ok('bad slug is not written', await noteOther(env, { slug: '../x', name: 'A', type: 'Cafe' }) === null && env.DEMOS.m.size === 0);
await noteOther(env, { slug: 'a-cafe-dubbo', name: '<b>A Cafe</b>', type: 'Cafe', town: 'Dubbo', state: 'NSW', market: 'AU', ai: true });
await noteOther(env, { slug: 'b-physio-dubbo', name: '=cmd()', type: 'Physiotherapist', town: 'Dubbo', market: 'ZZ', lead_id: 'opp-1' });
let j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('two listed', j.total === 2 && j.items.length === 2, j.total);
ok('markup is stripped from the name', !/[<>]/.test(JSON.stringify(j.items)), j.items.map((i) => i.name));
ok('unknown market falls back', j.items.find((i) => i.slug === 'b-physio-dubbo').market === 'AU');
ok('lead id kept', j.items.find((i) => i.slug === 'b-physio-dubbo').lead_id === 'opp-1');
ok('counts by type and group', j.by_type.length === 2 && j.by_group.some((g) => g.name === 'Health, beauty, fitness and care' && g.count === 1), j.by_group);
const csv = await (await get('/api/demo/other?format=csv', env.STUDIO_KEY)).text();
ok('csv has a header and two rows', csv.split('\n').length === 3 && csv.startsWith('built,name,type'));
ok('csv cell cannot run as a formula', csv.includes("'=cmd()"), csv);
ok('DELETE is refused', (await handleOtherList(new Request('https://flowxel.com/api/demo/other', { method: 'DELETE' }), env, true)).status === 405);
const post = (body, allowed = true) => handleOtherList(new Request('https://flowxel.com/api/demo/other', { method: 'POST', body: JSON.stringify(body) }), env, allowed);
ok('marking as read needs the key', (await post({ slug: 'a-cafe-dubbo', by: 'Sam' }, false)).status === 401);
ok('marking as read needs a name', (await post({ slug: 'a-cafe-dubbo' })).status === 400);
ok('unknown business cannot be marked', (await post({ slug: 'nope', by: 'Sam' })).status === 404 && (await post({ slug: '../a', by: 'Sam' })).status === 404);
ok('marked as read', (await (await post({ slug: 'a-cafe-dubbo', by: '<i>Sam</i>' })).json()).read_by === 'i Sam /i');
j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('the list shows who read it and counts what is left', j.items.find((i) => i.slug === 'a-cafe-dubbo').read && j.to_read === 0, j.to_read);
await post({ slug: 'a-cafe-dubbo', read: false });
ok('read can be undone', (await (await get('/api/demo/other', env.STUDIO_KEY)).json()).to_read === 1);
let one = await (await get('/api/demo/other?slug=a-cafe-dubbo', env.STUDIO_KEY)).json();
ok('one business can be opened', one.ok && one.row.name && Array.isArray(one.lines), one);
ok('one unknown business is a 404', (await get('/api/demo/other?slug=zzz', env.STUDIO_KEY)).status === 404);
ok('a list entry is never served as a page', await serveDemo(new Request('https://flowxel.com/demo/x-other/a-cafe-dubbo/'), env, '/demo/x-other/a-cafe-dubbo/') === null
  && await serveDemo(new Request('https://flowxel.com/demo/x-other/a-cafe-dubbo'), env, '/demo/x-other/a-cafe-dubbo') === null);

// 3. Through the real build (no AI key, so standard wording)
const build = async (lead) => (await handleDemoBuild(new Request('https://flowxel.com/api/demo/build', { method: 'POST',
  headers: { Authorization: 'Bearer ' + env.STUDIO_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ lead, site: false }) }), env)).json();
let b = await build({ Business: 'Saltwater Physio', Trade: 'Physiotherapist', Town: 'Coffs Harbour', State: 'NSW', Phone: '0400 000 000', 'Lead id': 'opp-77' });
ok('non-trade build answers with its industry', b.ok && b.trade_known === false && b.industry && b.industry.group === 'care' && b.industry.regulated === 'health' && b.industry.type === 'Physiotherapist', b.industry || b);
b = await build({ Business: 'Banksia Plumbing', Trade: 'Plumber', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 001' });
ok('a trade has no industry and is not listed', b.ok && b.trade_known === true && b.industry === undefined, b.industry);
b = await build({ Business: 'Corner Place', Trade: '', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 002' });
ok('no type given is listed as not sorted', b.ok && b.industry && b.industry.group === 'other' && b.industry.type === 'Not given', b.industry);
j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('list now has four, plumber not among them', j.total === 4 && !j.items.some((i) => /plumb/i.test(i.name)), j.items.map((i) => i.name));
ok('build carried the lead id', j.items.some((i) => i.lead_id === 'opp-77'));
await build({ Business: 'Saltwater Physio', Trade: 'Physiotherapist', Town: 'Coffs Harbour', State: 'NSW', Phone: '0400 000 000' });
j = await (await get('/api/demo/other', env.STUDIO_KEY)).json();
ok('building the same business again does not add a second row', j.total === 4, j.total);
ok('and it keeps the lead id from the first build', j.items.some((i) => i.lead_id === 'opp-77'));

// 4. The wording check
for (const [text, fails] of [
  ['We pride ourselves on quality care', true], ['Your one-stop shop for everything', true], ['Open 7 days from 9am', true], ['Serving Dubbo for 20 years', true],
  ['The best coffee in town', true], ['Fully licensed and insured', true], ['Come in today!', true], ['Coffee \u2014 done properly', true], ['From sprains to surgery, we can help.', true],
  ['Pain free after one visit', true], ['Whether you\'re new or a regular, drop in.', true], ['We look at how you move, sit and work.', false], ['Sprains, strains and the niggle that won\'t go away.', false],
  ['4WD servicing and tyres', false], ['Coffee, breakfast and catering.', false], ['Made here every morning.', false], ['Book online or call the clinic.', false],
]) ok(`check ${text}`, !!whyNot(text, true) === fails, whyNot(text, true));
ok('a question fails in running text only', whyNot('Why wait', true) === '' && whyNot('Why wait?', true) !== '' && whyNot('Do I need a referral?', false) === '');
ok('their own name never fails a line', checkCopy({ copy: { lede: 'Quality Meats is a butcher in Dubbo.' } }, 'Quality Meats').length === 0 && checkCopy({ copy: { lede: 'Quality Meats is a butcher in Dubbo.' } }, '').length === 1);
const S = (name, blurb) => ({ name, blurb, inc: ['One thing', 'Another thing', 'A third thing'] });
const draft = (over = {}) => Object.assign({ head: 'Coffee in Dubbo', sub: 'Coffee and breakfast in Dubbo. Drop in or call.', h1: 'Coffee and breakfast in Dubbo', lede: 'A cafe in Dubbo. Drop in.',
  words: ['fed.', 'sorted.', 'looked after.', 'back again.'], st: 'We are [[locals]] too. You talk to the people who run the place.', band: ['Come in and say hello.', 'We will make you something.'], q: 'What can we get you?',
  services: [S('Coffee', 'Made the way you ask for it.'), S('Breakfast', 'Cooked when you order it.'), S('Catering', 'Food for your office or your party.')],
  steps: [['Drop in', 'Or call ahead.'], ['Order', 'At the counter.'], ['Eat', 'Here or take it with you.'], ['Come back', 'When you like.']].map(([title, text]) => ({ title, text })),
  faq: ['Can I book a table?', 'Do you do takeaway?', 'Can you cater?', 'Is there parking?'].map((q) => ({ q, a: 'Call us and we will tell you.' })) }, over);
const { tidy } = await import('../../worker/ai-copy.js');
let t = tidy(draft({ lede: 'Premium coffee for 20 years!', services: [S('Coffee', 'The best in town.'), S('Breakfast', 'Cooked when you order it.'), S('Catering', 'Food for your office.')] }));
let pr = checkCopy(t, 'Corner Cafe');
ok('finds the two bad lines', pr.length === 2 && pr.some((x) => x.where === 'lede') && pr.some((x) => x.where === 'services.0'), pr);
let d = dropFailing(t, pr);
ok('drops only those and keeps the rest', d && !d.copy.lede && d.copy.h1 && d.services.length === 2 && d.faq.length === 4, d);
ok('too few services left means none', !dropFailing(tidy(draft({ services: [S('Coffee', 'The best!'), S('Breakfast', 'Award-winning.'), S('Catering', 'Fine.')] })), checkCopy(tidy(draft({ services: [S('Coffee', 'The best!'), S('Breakfast', 'Award-winning.'), S('Catering', 'Fine.')] })))).services);
ok('lines to read covers every part', linesToRead(tidy(draft())).length === 19 && linesToRead(tidy(draft())).every((l) => !/\[\[/.test(l.text)), linesToRead(tidy(draft())).length);

// 5. The AI step with a pretend model: a bad first answer is sent back once, and what still fails is left out
const realFetch = globalThis.fetch;
const pretend = (answers) => { const sent = []; globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body));
  return new Response(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 },
    content: [{ type: 'text', text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1]) }] }), { headers: { 'content-type': 'application/json' } }); }; return sent; };
const ask = { name: 'Corner Cafe', type: 'Cafe', town: 'Dubbo', state: 'NSW', market: 'AU' };
let sent = pretend([draft()]);
let w = await writeCopy({ ANTHROPIC_API_KEY: 'test' }, ask);
ok('clean wording passes with one call', w.why === 'ok' && w.check.found === 0 && sent.length === 1, [w.why, w.check, sent.length]);
sent = pretend([draft({ lede: 'Premium coffee, seamless service!' }), draft()]);
w = await writeCopy({ ANTHROPIC_API_KEY: 'test' }, ask);
ok('a bad line is sent back and the rewrite is used', w.why === 'ok' && w.check.found === 1 && w.check.rewritten === 1 && w.check.left_out.length === 0 && w.copy.copy.lede === 'A cafe in Dubbo. Drop in.' && sent.length === 2, [w.check, sent.length]);
ok('the rewrite request names the bad line', /Premium coffee, seamless service!/.test(sent[1].messages[2].content) && sent[1].messages.length === 3);
sent = pretend([draft({ lede: 'Premium coffee!' }), draft({ lede: 'Still the best coffee.' })]);
w = await writeCopy({ ANTHROPIC_API_KEY: 'test' }, ask);
ok('still bad after the rewrite: that line is left out, the rest is used', w.why === 'ok' && !w.copy.copy.lede && w.copy.copy.h1 && w.check.left_out.length === 1 && sent.length === 2, [w.check, sent.length]);
sent = pretend([draft({ h1: 'The best cafe!', services: [S('Coffee', 'Premium.'), S('Food', 'Award-winning.')] })]);
w = await writeCopy({ ANTHROPIC_API_KEY: 'test' }, ask);
ok('nothing usable left: standard wording is used', w.copy === null && w.why === 'check', [w.why, w.check]);
// and through the build, so the list holds the wording and what was left out
pretend([draft({ lede: 'Premium coffee!' }), draft({ lede: 'Still the best coffee.' })]);
env.ANTHROPIC_API_KEY = 'test';
b = await build({ Business: 'ZZ Wording Cafe', Trade: 'Cafe', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 009' });
ok('build reports the wording check', b.ai_wording === true && b.wording_check && b.wording_check.found === 1 && b.wording_check.left_out === 1, b.wording_check || b.ai_status);
one = await (await get('/api/demo/other?slug=' + b.slug, env.STUDIO_KEY)).json();
ok('the wording is kept for a person to read', one.lines.length === 18 && one.left_out.length === 1 && /Premium coffee/.test(one.left_out[0].text) && one.row.ai === true && one.row.read === '', [one.lines.length, one.left_out]);
await post({ slug: b.slug, by: 'Evan' });
pretend([draft()]);
await build({ Business: 'ZZ Wording Cafe', Trade: 'Cafe', Town: 'Dubbo', State: 'NSW', Phone: '0400 000 009' });
one = await (await get('/api/demo/other?slug=' + b.slug, env.STUDIO_KEY)).json();
ok('building again clears the read mark', one.row.read === '' && one.left_out.length === 0, one.row);
delete env.ANTHROPIC_API_KEY; globalThis.fetch = realFetch;

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
