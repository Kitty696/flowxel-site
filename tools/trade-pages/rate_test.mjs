// Checks the sums behind /charge-out-rate-calculator.
// Run: node tools/trade-pages/rate_test.mjs
import assert from 'node:assert/strict';
import { workOut, number } from '../../rate-calculator.js';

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
console.log('All checks passed.');
