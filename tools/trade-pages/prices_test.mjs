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
  assert(main.includes(`data-country="${p.country}"`) && main.includes(p.pay + 'website=page'), `${name}: form or payment link`);

  const num = (s) => Number(s.replace(/[^\d]/g, ''));
  const price = (h) => { const m = main.match(new RegExp(`<h3>${h}</h3><div class="price">([^<]+)`)); assert(m, `${name}: no price for ${h}`); return num(m[1]); };
  const care = price('Website care'), add = (...l) => care + l.reduce((t, h) => t + price(h), 0);
  for (const [bundle, parts] of [['Never Miss a Job', ['AI receptionist']], ['Get Found', ['Google profile management', 'SEO tracking']], ['Everything', ['AI receptionist', 'Google profile management', 'SEO tracking']]]) {
    const card = main.split(`<h3>${bundle}</h3>`)[1].split('class="blurb"')[0], saves = card.match(/Saves ([^ ]+) a month/);
    assert.equal(add(...parts) - price(bundle), saves ? num(saves[1]) : 0, `${name}: ${bundle} saving`);
  }
  if (name === 'AU') for (const m of main.matchAll(/class="price">\+?\$([\d,]+).*?class="exgst">\+?\$([\d,]+)/g)) assert.equal(num(m[1]) * 10, num(m[2]) * 11, 'GST');

  // Every "ask" button picks a choice that is on the form, and nothing says a phone plan is on before it is.
  const choices = [...main.matchAll(/<option>(.*?)<\/option>/g)].map((m) => m[1]);
  for (const m of main.matchAll(/data-want="([^"]+)"/g)) assert(choices.includes(m[1]), `${name}: no choice called ${m[1]}`);
  for (const h of ['SMS text-back', 'AI receptionist', 'Never Miss a Job', 'Everything']) assert(main.split(`<h3>${h}</h3>`)[1].split('class="plan-go"')[0].includes('Not switched on yet'), `${name}: ${h}`);
}
console.log('Price pages: all three pass.');
