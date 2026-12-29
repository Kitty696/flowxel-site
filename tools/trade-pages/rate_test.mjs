// Checks the sums behind /charge-out-rate-calculator.
// Run: node tools/trade-pages/rate_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { workOut, number, compare } from '../../rate-calculator.js';

const start = { pay: 90000, superPct: 12, costs: 30000, hours: 25, off: 8, profit: 10, gst: true };

// Worked by hand: 90,000 + 10,800 super + 30,000 costs = 130,800 to cover. 25 hours x 44 weeks = 1,100 paid hours.
// 130,800 / 1,100 = 118.909. Plus 10% = 130.80, rounded up to 131. GST 13.10.
let r = workOut(start);
assert.equal(r.paidHours, 1100);
assert.equal(r.toCover, 130800);
assert.equal(r.breakEven.toFixed(2), '118.91');
assert.equal(r.rate, 131);
assert.equal(r.gst, 13.1);
assert.equal(r.withGst, 144.1);
assert.equal(r.day, 1048);
assert.equal(r.sales, 144100);
assert.equal(r.wageHour.toFixed(2), '45.55'); // 90,000 over 52 weeks of 38 hours

// The parts of an hour add up to the whole hour, to the cent.
const cents = (n) => Math.round(n * 100);
const adds = (x) => assert.equal(x.parts.reduce((t, p) => t + cents(p.amount), 0), cents(x.withGst));
adds(r);
assert.deepEqual(r.parts.map((p) => p.name), ['Your pay', 'Your super', 'Running costs', 'Profit', 'GST']);

// Not registered for GST: nothing added, and a warning once sales reach $75,000.
r = workOut({ ...start, gst: false });
assert.equal(r.withGst, 131); assert.equal(r.gst, 0); assert.equal(r.gstWarning, true); adds(r);
r = workOut({ ...start, pay: 30000, costs: 10000, gst: false });
assert.equal(r.gstWarning, false);
assert.equal(workOut(start).gstWarning, false);

// A rate that is already whole dollars is not rounded up by a stray fraction. 110,000 / 1,100 x 1.1 = 110.
assert.equal(workOut({ ...start, pay: 110000, superPct: 0, costs: 0 }).rate, 110);

// No profit, no super, no costs still works. Rounding up shows as profit, never as a minus.
r = workOut({ ...start, superPct: 0, costs: 0, profit: 0 });
assert.equal(r.rate, 82); adds(r); assert.ok(r.parts.every((p) => p.amount >= 0));

// Many mixes: always adds up, never a minus, never below break even.
for (let i = 0; i < 5000; i++) {
  const n = (max) => Math.round(Math.random() * max * 100) / 100;
  r = workOut({ pay: n(300000) + 1, superPct: n(30), costs: n(200000), hours: n(59) + 1, off: n(50), profit: n(100), gst: i % 2 === 0 });
  adds(r); assert.ok(r.rate >= r.breakEven - 1e-6 && r.parts.every((p) => p.amount >= 0));
}

// Numbers that can't be right name the box to fix, instead of showing a wrong rate.
const wrong = (change, box) => assert.equal(workOut({ ...start, ...change }).fix, box, JSON.stringify(change));
wrong({ pay: NaN }, 'pay'); wrong({ pay: 0 }, 'pay'); wrong({ pay: -5 }, 'pay');
wrong({ hours: 0 }, 'hours'); wrong({ hours: 200 }, 'hours'); wrong({ off: 52 }, 'off'); wrong({ off: -1 }, 'off');
wrong({ costs: -1 }, 'costs'); wrong({ superPct: 101 }, 'superPct'); wrong({ profit: NaN }, 'profit');

// People type dollar signs, commas and spaces.
assert.equal(number('$90,000'), 90000); assert.equal(number(' 12% '), 12); assert.equal(number('27.5'), 27.5);
assert.ok(Number.isNaN(number(''))); assert.ok(Number.isNaN(number('abc'))); assert.ok(Number.isNaN(number('1.2.3')));
assert.equal(workOut({ ...start, costs: number('0') }).toCover, 100800);

// Trades. The figures are in trade-rates.json, and the page carries the same figures.
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const { trades } = JSON.parse(read('./trade-rates.json'));
const page = read('../../charge-out-rate-calculator.html');
assert.deepEqual(JSON.parse(page.match(/<script type="application\/json" id="trades">(.*?)<\/script>/s)[1]), trades, 'run build.py again');
const trade = (key) => trades.find((t) => t.key === key);

// Plumber, by hand: 103,480 + 12,417.60 + 30,000 = 145,897.60. Over 1,100 hours is 132.634, plus 10% is 145.90, so $146. Sales $160,600.
// Sales of $160,600 sit in the tax office's $150,001 to $600,000 group, where vehicles cost 5% to 7%.
r = workOut({ ...start, pay: trade('plumber').pay.year });
assert.equal(r.rate, 146); assert.equal(r.sales, 160600);
let c = compare(trade('plumber'), r, 30000);
assert.deepEqual([c.from, c.to, c.vehicle, c.vehicleCost, c.materials, c.all, c.yours], [150001, 600000, [5, 7], [8030, 11242], [26, 35], [59, 74], 19]);
// The edges of a group belong to it, and the top group has no end.
assert.equal(compare(trade('plumber'), { sales: 150000 }, 0).to, 150000);
assert.equal(compare(trade('plumber'), { sales: 50000 }, 0).from, 50000);
assert.equal(compare(trade('plumber'), { sales: 9e6 }, 0).to, null);
// Too small for the tax office's groups, or a trade it doesn't list.
assert.deepEqual(compare(trade('plumber'), { sales: 49999 }, 0), { under: 50000 });
assert.equal(compare(trade('mechanic'), r, 0), null);
assert.equal(compare(undefined, r, 0), null);

// Every trade: groups follow on from each other, lows are below highs, pay fits the box.
for (const t of trades) {
  assert.ok(t.pay || t.guide || t.ato, t.key);
  if (t.pay) assert.ok(t.pay.year % 52 === 0 && t.pay.year > 50000 && t.pay.year < 120000, t.key);
  if (t.guide) assert.ok(t.guide.low < t.guide.high, t.key);
  t.ato?.bands.forEach((b, i, all) => {
    assert.equal(b.from, i ? all[i - 1].to + 1 : b.from, t.key);
    for (const k of ['all', 'vehicle', 'materials']) if (b[k]) assert.ok(b[k][0] < b[k][1] && b[k][1] < 100, t.key + k);
  });
  // The table on the page shows what the calculator would.
  if (t.pay) assert.ok(page.includes(`data-trade="${t.key}" data-rate="${workOut({ ...start, pay: t.pay.year }).rate}"`), t.key);
}
console.log('All checks passed.');
