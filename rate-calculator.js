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

// How a rate sits beside the tax office's figures for one trade in tools/trade-pages/trade-rates.json. Null if it lists none.
export function compare(trade, r, costs) {
  if (!trade?.ato) return null;
  const { bands } = trade.ato;
  if (r.sales < bands[0].from) return { under: bands[0].from };
  const band = bands.find((b) => b.to === null || r.sales <= b.to);
  return { ...band, vehicleCost: band.vehicle.map((p) => Math.round(r.sales * p / 100)), yours: Math.round(costs / r.sales * 100) };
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
    beside(r, v);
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

  // The trade picker, and the panel that sets this trade's figures beside yours.
  const trades = JSON.parse(document.getElementById('trades').textContent);
  const panel = document.getElementById('beside');
  const picked = () => trades.find((t) => t.key === form.elements.trade.value);
  const example = form.elements.pay.value;
  let filled = example; // the last pay we put in, so a number you typed is never replaced
  const beside = (r, v) => {
    const t = picked(), c = r.fix ? null : compare(t, r, v.costs);
    panel.hidden = !t;
    document.getElementById('beside-none').hidden = Boolean(t);
    if (!t) return;
    const range = ([low, high]) => `${low}% to ${high}% of sales`;
    const rows = [];
    if (t.pay) rows.push(['Middle pay as an employee', `${money(t.pay.year)} a year`, `Full-time, before tax, for ${t.pay.of}.`]);
    if (t.guide) rows.push(['What customers are told to expect', `$${t.guide.low} to $${t.guide.high} an hour`, `For ${t.guide.for}.${r.fix ? '' : ` Your rate is ${money(r.rate)}${v.gst ? ' plus GST' : ''}.`}`]);
    if (c && !c.under) {
      rows.push(['Vehicle costs', range(c.vehicle), `On your sales of ${money(r.sales)}, that is ${money(c.vehicleCost[0])} to ${money(c.vehicleCost[1])} a year.`]);
      if (c.materials) rows.push(['Materials', range(c.materials), 'Charge for these on top of your hourly rate.']);
      rows.push(['All costs, with materials and staff', range(c.all), `Your running costs are ${c.yours}% of your sales, before any materials or staff.`]);
    }
    panel.querySelector('dl').replaceChildren(...rows.map((row) => {
      const div = document.createElement('div');
      div.append(...['dt', 'dd', 'dd'].map((tag, i) => Object.assign(document.createElement(tag), { textContent: row[i] })));
      return div;
    }));
    const size = c && !c.under ? (c.to ? `sales of ${money(c.from)} to ${money(c.to)}` : `sales of ${money(c.from)} or more`) : '';
    panel.querySelector('.fine').textContent = !t.ato ? 'The tax office has no cost figures for this trade.'
      : !c ? 'Fix the box marked above to see the cost figures.'
      : c.under ? `The tax office has no cost figures for this trade with sales under ${money(c.under)} a year.`
      : `Cost figures are the tax office's, for ${t.ato.group} businesses with ${size} in 2023–24. Their sales include materials. Yours here don't.`;
  };
  const pick = () => {
    const t = picked(), pay = form.elements.pay, ours = pay.value === filled || !pay.value.trim(), say = document.getElementById('trade-note');
    if (ours) pay.value = filled = t?.pay ? t.pay.year.toLocaleString('en-AU') : example;
    say.textContent = !t ? '' : !t.pay ? `There's no official pay figure for this trade, so your pay ${ours ? 'is still the example' : 'stays as you typed it'}.`
      : ours ? `We've put in ${money(t.pay.year)} as your pay. That's the middle pay for ${t.pay.of}. Change it to suit you.`
      : `The middle pay for ${t.pay.of} is ${money(t.pay.year)}. We've kept the pay you typed.`;
  };
  form.elements.trade.addEventListener('input', pick);
  // The address isn't changed when someone picks a trade, because the visit counters would see it.
  document.querySelector('.by-trade').addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    e.preventDefault();
    form.elements.trade.value = link.hash.slice(1);
    pick(); show();
    form.elements.trade.focus({ preventScroll: true });
    form.scrollIntoView();
  });
  // A link such as /charge-out-rate-calculator#plumber opens with that trade picked.
  const linked = trades.find((t) => '#' + t.key === location.hash);
  if (linked) { form.elements.trade.value = linked.key; pick(); }
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', show);
  // Read out once a box is finished, not on every key.
  form.addEventListener('change', () => { const r = show(); document.getElementById('rate-say').textContent = r ? `Charge at least ${money(r.rate)} an hour.` : ''; });
  show();
}
