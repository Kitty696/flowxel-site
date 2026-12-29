// The sums and the screen for /charge-out-rate-calculator. Nothing typed here is sent or saved anywhere.
// The sums are checked by tools/trade-pages/rate_test.mjs. The page's words are in tools/trade-pages/rate.py.

// The lowest and highest number each box takes.
const LIMITS = { pay: [1, 5e6], superPct: [0, 100], costs: [0, 5e6], hours: [1, 80], off: [0, 51], profit: [0, 500] };
const GST_FROM = 75000; // ATO: register once a year's sales reach this
const round = (n) => Math.round(n * 1e6) / 1e6; // drops stray fractions such as 110.00000000000001

export const number = (text) => {
  const t = String(text).replace(/[$,%\s]/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function workOut(v) {
  for (const [box, [low, high]] of Object.entries(LIMITS)) if (!(v[box] >= low && v[box] <= high)) return { fix: box, low, high };
  const paidHours = v.hours * (52 - v.off);
  const ownSuper = v.pay * v.superPct / 100;
  const toCover = round(v.pay + ownSuper + v.costs);
  const breakEven = toCover / paidHours;
  const rate = Math.ceil(round(breakEven * (1 + v.profit / 100)));
  const gst = v.gst ? Math.round(rate * 10) / 100 : 0;
  // Each part is rounded down to a cent, so what is left over is always profit.
  const part = (yearly) => Math.floor(round(yearly / paidHours * 100)) / 100;
  const pay = part(v.pay), sup = part(ownSuper), costs = part(v.costs);
  const parts = [
    { name: 'Your pay', amount: pay },
    { name: 'Your super', amount: sup },
    { name: 'Running costs', amount: costs },
    { name: 'Profit', amount: Math.round((rate - pay - sup - costs) * 100) / 100 },
    { name: 'GST', amount: gst },
  ];
  const sales = Math.round(rate * paidHours);
  return { paidHours, toCover, breakEven, rate, gst, withGst: Math.round((rate + gst) * 100) / 100, day: rate * 8, sales, parts,
    wageHour: v.pay / 52 / 38, gstWarning: !v.gst && sales >= GST_FROM };
}

if (typeof document !== 'undefined' && document.getElementById('rate')) {
  const form = document.getElementById('rate');
  const out = document.getElementById('rate-out');
  const $ = (name) => out.querySelector(`[data-out="${name}"]`);
  const money = (n) => n.toLocaleString('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  const whole = (n) => Math.round(n).toLocaleString('en-AU');
  const PROBLEM = {
    pay: () => 'Put in what you want to be paid in a year, such as 90000.',
    superPct: () => 'Put in a number from 0 to 100. Use 0 for no super.',
    costs: () => 'Put in what the business costs to run in a year. Use 0 for none.',
    hours: (r) => `Put in a number from ${r.low} to ${r.high}.`,
    off: (r) => `Put in a number from ${r.low} to ${r.high}.`,
    profit: () => 'Put in a percentage, such as 10. Use 0 for none.',
  };

  const show = () => {
    const v = { gst: form.elements.gst.checked };
    for (const box of Object.keys(LIMITS)) v[box] = number(form.elements[box].value);
    const r = workOut(v);
    for (const box of Object.keys(LIMITS)) {
      const input = form.elements[box], note = document.getElementById(box + '-fix');
      input.toggleAttribute('aria-invalid', r.fix === box);
      if (r.fix === box) input.setAttribute('aria-invalid', 'true');
      note.textContent = r.fix === box ? PROBLEM[box](r) : '';
    }
    out.classList.toggle('waiting', Boolean(r.fix));
    if (r.fix) return null;
    const plus = v.gst ? ' plus GST' : '';
    $('rate').textContent = money(r.rate);
    $('per').textContent = v.gst ? `an hour plus GST. That is ${money(r.withGst)} with GST.` : 'an hour. No GST added.';
    $('day').textContent = money(r.day);
    $('even').textContent = money(Math.ceil(round(r.breakEven * 100)) / 100);
    $('sales').textContent = '$' + whole(r.sales);
    $('note').hidden = !v.gst;
    $('hours').textContent = whole(r.paidHours);
    const more = v.hours + 5 <= LIMITS.hours[1] ? workOut({ ...v, hours: v.hours + 5 }).rate : r.rate;
    $('more').textContent = more < r.rate ? `With 5 more paid hours a week, ${money(more)}${plus} would cover the same pay and costs.` : '';
    $('wage').textContent = r.rate <= r.wageHour ? '' : `${money(v.pay)} a year is ${money(Math.round(r.wageHour * 100) / 100)} an hour in a 38-hour-a-week job. You need to charge more because you also pay for the van, the time off and the unpaid hours.`;
    $('warn').hidden = !r.gstWarning;
    const parts = r.parts.map((p, i) => ({ ...p, i })).filter((p) => p.amount > 0);
    $('bar').replaceChildren(...parts.map((p) => Object.assign(document.createElement('i'), { className: 'p' + p.i, style: `flex-grow:${p.amount}` })));
    $('parts').replaceChildren(...parts.map((p) => {
      const li = document.createElement('li');
      li.append(Object.assign(document.createElement('i'), { className: 'p' + p.i }), p.name, Object.assign(document.createElement('b'), { textContent: '$' + p.amount.toFixed(2) }));
      return li;
    }));
    return r;
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', show);
  // Read out once a box is finished, not on every key.
  form.addEventListener('change', () => { const r = show(); document.getElementById('rate-say').textContent = r ? `Charge at least ${money(r.rate)} an hour.` : ''; });
  show();
}
