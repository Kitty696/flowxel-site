// Checks the three price pages: each has its own money, phone number and address, and the adding up is right.
// Run: node tools/trade-pages/prices_test.mjs   It rings, texts and emails nobody.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const pages = {
  AU: { file: 'pricing.html', path: '/pricing', lang: 'en-AU', tel: '+61473953853', sign: '$', country: 'Australia', pay: '/pay?' },
  UK: { file: 'pricing/uk.html', path: '/pricing/uk', lang: 'en-GB', tel: '+442045717439', sign: '£', country: 'United Kingdom', pay: '/pay/uk?' },
  US: { file: 'pricing/us.html', path: '/pricing/us', lang: 'en-US', tel: '+16464753818', sign: '$', country: 'United States', pay: '/pay/us?' },
};
const titles = new Set();

for (const [name, p] of Object.entries(pages)) {
  const page = readFileSync(new URL(p.file, root), 'utf8'), main = page.match(/<main[\s\S]*<\/main>/)[0];
  const title = page.match(/<title>(.*?)<\/title>/)[1];
  assert(!titles.has(title), `${name}: title is used twice`); titles.add(title);
  assert(page.includes(`<html lang="${p.lang}">`) && page.includes(`<link rel="canonical" href="https://flowxel.com${p.path}">`), `${name}: language or address`);
  for (const other of Object.values(pages)) assert(page.includes(`hreflang="${other.lang}" href="https://flowxel.com${other.path}"`), `${name}: country tag for ${other.lang}`);
  assert.equal((main.match(/<h1>/g) || []).length, 1);

  // One currency and one phone number on each page.
  assert(!main.includes(p.sign === '£' ? '$' : '£'), `${name}: shows another country's money`);
  assert.deepEqual([...new Set([...page.matchAll(/href="tel:([^"]+)"/g)].map((m) => m[1]))], [p.tel], `${name}: phone number`);
  assert.equal(/GST/.test(main), name === 'AU', `${name}: GST belongs on the Australian page only`);
  assert(main.includes(`data-country="${p.country}"`), `${name}: form`);

  const num = (s) => Number(s.replace(/[^\d]/g, ''));
  const price = (h) => { const m = main.match(new RegExp(`<h3>${h}</h3><div class="price">([^<]+)`)); assert(m, `${name}: no price for ${h}`); return num(m[1]); };
  const care = price('Website care'), add = (...l) => care + l.reduce((t, h) => t + price(h), 0);
  for (const [bundle, parts] of [['Never Miss a Job', ['AI receptionist']], ['Get Found', ['Google profile management', 'SEO tracking']], ['Everything', ['AI receptionist', 'Google profile management', 'SEO tracking']]]) {
    const card = main.split(`<h3>${bundle}</h3>`)[1].split('class="blurb"')[0], saves = card.match(/Saves ([^ ]+) a month/);
    assert.equal(add(...parts) - price(bundle), saves ? num(saves[1]) : 0, `${name}: ${bundle} saving`);
  }
  // A "Pay online" link is only allowed once the payment page charges the same prices.
  if (/href="\/pay/.test(main)) {
    const payPage = readFileSync(new URL(p.pay.slice(1, -1) + '.html', root), 'utf8'), cents = (key) => Number(payPage.match(new RegExp(`"${key}": (\\d+)`))[1]);
    assert(main.includes(p.pay + 'website=page') && main.includes(p.pay + 'website=google'), `${name}: links to another country's payment page`);
    for (const [key, h] of [['page', 'Comprehensive website'], ['google', 'Website and Google setup'], ['host', 'Website care']]) assert.equal(cents(key), price(h) * 100, `${name}: the payment page charges another price for ${h}`);
    // It opens on the first half of the website plus the first month of care, and offers only the plans that are switched on.
    const shown = (sum) => p.sign + (sum / 100).toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    assert(payPage.includes(`data-pay-today>${shown(cents('page') / 2 + cents('host'))}<`) && payPage.includes(`You pay the other ${shown(cents('page') / 2)} when your website goes live. The plan is ${shown(cents('host'))} a month.`), `${name}: what the payment page says before anything is picked`);
    for (const key of ['page', 'google', 'host']) assert(payPage.includes(`value="${key}"`) && payPage.includes(`<b>${shown(cents(key))}</b>`), `${name}: the price beside ${key}`);
    assert(payPage.includes('Paying your second half?'), `${name}: someone paying their second half must be sent to their own link, not a new order`);
    const links = JSON.parse(payPage.match(/C = (\{"checkout".*?\});/)[1]).checkout;
    // These are the links made for these prices. When a price changes, make new ones in Stripe and put them here too.
    assert.deepEqual(links, { 'page|host': 'https://buy.stripe.com/4gMfZh2G09q1eFW3UO9oc0L', 'google|host': 'https://buy.stripe.com/14A14n80kau5cxO9f89oc0M', 'none|host': 'https://buy.stripe.com/14A00j5ScdGhapGfDw9oc0N' }, `${name}: Stripe links`);
    assert(payPage.includes(`data-pay-go href="${links['page|host']}"`), `${name}: the button before anything is picked`);
  }
  // The chat assistant turns the page into text and drops repeated lines (n8n "Flowxel - Website chatbot"). Every price and status must survive that.
  const lines = [...new Set(page.replace(/<(script|style|header|footer|form|nav)[\s\S]*?<\/\1>/gi, '\n').replace(/<\/(p|li|h1|h2|h3|div|section|summary|figcaption|small|b)>/gi, '\n').replace(/<[^>]+>/g, ' ').split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean))].join('\n');
  assert(lines.length < 12000, `${name}: the chat assistant reads only the first 12,000 characters`);
  for (const h of ['SMS text-back', 'AI receptionist', 'Google profile management', 'SEO tracking', 'Never Miss a Job', 'Get Found', 'Everything']) {
    assert(new RegExp(`\\d a month for ${h}$`, 'm').test(lines), `${name}: the chat assistant can't see the price of ${h}`);
    assert(new RegExp(`${h}: (not switched on yet|taking our first customers)`).test(lines), `${name}: the chat assistant can't see if ${h} is on`);
  }
  if (name === 'AU') for (const m of main.matchAll(/class="price">\+?\$([\d,]+).*?class="exgst">\+?\$([\d,]+)/g)) assert.equal(num(m[1]) * 10, num(m[2]) * 11, 'GST');

  // Every "ask" button picks a choice that is on the form, and nothing says a phone plan is on before it is.
  const choices = [...main.matchAll(/<option>(.*?)<\/option>/g)].map((m) => m[1]);
  for (const m of main.matchAll(/data-want="([^"]+)"/g)) assert(choices.includes(m[1]), `${name}: no choice called ${m[1]}`);
  for (const h of ['SMS text-back', 'AI receptionist', 'Never Miss a Job', 'Everything']) assert(main.split(`<h3>${h}</h3>`)[1].split('class="plan-go"')[0].includes('not switched on yet'), `${name}: ${h}`);
}
console.log('Price pages: all three pass.');
