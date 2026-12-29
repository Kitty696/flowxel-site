"""The charge-out rate calculator (/charge-out-rate-calculator): a free tool that shows a tradie what to charge an hour.

Written by build.py, together with the trade pages:  python3 tools/trade-pages/build.py
The sums are in /rate-calculator.js. After changing them, or the example numbers below, run:  node tools/trade-pages/rate_test.mjs
Rates and rules were checked on 29 December 2026 on the pages linked in QUESTIONS. Check them again each July, when they can change.
The figures for each trade, and where they come from, are in trade-rates.json. Check them each April, when the ATO updates its benchmarks.
"""
import json, math
from pathlib import Path

RATES = json.loads((Path(__file__).parent / 'trade-rates.json').read_text(encoding='utf-8'))
TRADES = RATES['trades']
PATH = '/charge-out-rate-calculator'

# box, label, help, example number, sign before, sign after
BOXES = [
    ('pay', 'Your pay for a year', 'Before tax. What you would want from a job.', '90,000', '$', ''),
    ('superPct', 'Super for yourself', 'Employers pay 12%. If you are a sole trader, it is your choice.', '12', '', '%'),
    ('costs', 'Running costs for a year', 'Van, fuel, tools, insurance, licences, phone, accountant. Leave out materials, and any GST you claim back.', '30,000', '$', ''),
    ('hours', 'Paid hours in a week', 'Only hours a customer pays for. Leave out quotes, driving and paperwork.', '25', '', 'hours'),
    ('off', 'Weeks off in a year', 'Holidays, public holidays, sick days and quiet weeks.', '8', '', 'weeks'),
    ('profit', 'Profit on top', 'For new gear, slow months and jobs that go wrong.', '10', '', '%'),
]

ATO_GST = 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst'
ATO_SUPER = 'https://www.ato.gov.au/businesses-and-organisations/super-for-employers/work-out-if-you-have-to-pay-super/super-for-sole-traders-and-partnerships'
ATO_RATE = 'https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee'
FAIR_WORK = 'https://www.fairwork.gov.au/tools-and-resources/fact-sheets/pay-and-employment-conditions/introduction-to-the-national-employment-standards'

ACCOUNTANT = 'https://trinitygroup.com.au/post/how-to-calculate-charge-out-rate-tradie/'

QUESTIONS = [
    ('Is this what other tradies charge?', 'No. It shows what you need to charge to cover your own pay and costs. What customers will pay depends on your trade, your area and the job. If your number is well above what others charge near you, look first at your paid hours and your running costs.'),
    ('Where do the trade numbers come from?', f'Pay is the middle full-time wage in May 2025, a week times 52, from the ABS Survey of Employee Earnings and Hours (<a href="{RATES["pay"]["url"]}">Jobs and Skills Australia</a>, © Commonwealth of Australia, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Costs are the tax office\'s small business benchmarks for 2023–24, its newest (<a href="{RATES["ato"]["url"].rsplit("/in-detail/")[0]}">ATO</a>). What customers are told to expect comes from the <a href="https://www.yellowpages.com.au/articles">Yellow Pages</a> cost guides, which don\'t say if GST is included. We only show it where a second guide roughly agrees. None of them is connected with Flowxel.'),
    ('How many paid hours should I put in?', f'We found no official figure for any trade. One Sydney accounting firm says many trades bill 60% to 85% of their working hours (<a href="{ACCOUNTANT}">Trinity</a>). In a 40-hour week that is 24 to 34 hours. Your own job records are a better guide.'),
    ('How many weeks off should I put in?', f'A full-time employee gets at least 4 weeks of annual leave and 10 days of sick and carer\'s leave a year, plus public holidays (<a href="{FAIR_WORK}">Fair Work</a>). That comes to about 8 weeks. You don\'t get paid leave when you work for yourself, so your rate has to cover it.'),
    ('Do I have to pay myself super?', f'Not if you are a sole trader or in a partnership (<a href="{ATO_SUPER}">ATO</a>). You can still choose to put money in. If you run a company and pay yourself a wage, ask your accountant. The rate employers pay is 12% (<a href="{ATO_RATE}">ATO</a>).'),
    ('Do I need to add GST?', f'Only if you are registered. You must register once your sales reach $75,000 a year, or you expect them to (<a href="{ATO_GST}">ATO</a>).'),
    ('What about materials?', 'Charge for them on top of your hourly rate. This calculator covers your time only.'),
    ('I have an apprentice or staff. Does it work?', 'It is made for one person working alone. Staff bring extra costs, such as their super, leave and workers compensation, so ask your accountant to check those numbers.'),
]


def write(b):
    """b is build.py, which has the header, footer, prices and page furniture."""
    E = b.E
    name = 'Charge-out rate calculator for tradies | Flowxel'
    desc = 'Work out what to charge an hour as an Australian tradie. Free, no sign-up. Pick your trade to see its usual pay and costs beside your own.'
    url = b.SITE + PATH
    tool = {'@context': 'https://schema.org', '@type': 'WebApplication', 'name': 'Charge-out rate calculator for tradies', 'url': url, 'description': desc,
            'applicationCategory': 'BusinessApplication', 'operatingSystem': 'Any', 'isAccessibleForFree': True,
            'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'AUD'}, 'provider': {'@id': b.SITE + '/#organization'}}
    boxes = ''.join(f'''<div class="box"><label for="{k}">{E(label)}</label><p id="{k}-help">{E(tip)}</p><div class="num">{f'<span>{before}</span>' if before else ''}<input id="{k}" name="{k}" inputmode="decimal" autocomplete="off" maxlength="12" value="{value}" aria-describedby="{k}-help {k}-fix">{f'<span>{after}</span>' if after else ''}</div><p class="fix" id="{k}-fix"></p></div>'''
                    for k, label, tip, value, before, after in BOXES)
    choices = ''.join(f'<option value="{t["key"]}">{E(t["name"])}</option>' for t in TRADES)
    start = {k: float(v.replace(',', '')) for k, _, _, v, _, _ in BOXES}
    paid = start['hours'] * (52 - start['off'])
    to_match = lambda pay: math.ceil(round((pay * (1 + start['superPct'] / 100) + start['costs']) / paid * (1 + start['profit'] / 100), 6))
    none = '<span class="none">No figure</span>'

    def row(t):
        pay, rate, van = (t.get('pay') or {}).get('year'), none, none
        if pay:
            rate = f'${to_match(pay)}'
        if 'ato' in t:
            low, high = t['ato']['bands'][0]['vehicle']
            van = f'{low}% to {high}%'
        mark = f' data-rate="{to_match(pay)}"' if pay else ''
        return f'<tr data-trade="{t["key"]}"{mark}><th scope="row"><a href="#{t["key"]}">{E(t["name"])}</a></th><td>{f"${pay:,}" if pay else none}</td><td>{rate}</td><td>{van}</td></tr>'
    table = ''.join(row(t) for t in TRADES if 'pay' in t or 'ato' in t)
    faq = ''.join(f'<details><summary>{E(q)}</summary><p>{a}</p></details>' for q, a in QUESTIONS)
    (b.ROOT / f'{PATH[1:]}.html').write_text(b.head(name, desc, url, '/img/share.jpg', b.crumbs(('Home', '/'), ('Charge-out rate calculator', PATH)), tool) + f'''<style>
.trade .hero.tight {{ padding-bottom: 2.5rem; }}
.calc {{ display: grid; gap: 2rem; align-items: start; }}
#rate {{ display: grid; gap: 1.5rem 1.6rem; }}
.box label {{ font-weight: 600; }}
.box p {{ font-size: 0.9375rem; line-height: 1.4; color: var(--mute); margin: 0.15rem 0 0.55rem; }}
.box .fix {{ margin: 0.45rem 0 0; color: #A3200D; }}
.box .fix:empty {{ display: none; }}
.num {{ display: flex; align-items: center; background: #fff; border: 1px solid var(--line); border-radius: 6px; }}
.num:focus-within {{ outline: 2px solid var(--indigo); outline-offset: 1px; border-color: var(--indigo); }}
.num:has([aria-invalid]) {{ border-color: #A3200D; }}
.num input {{ flex: 1; min-width: 0; width: 100%; border: 0; outline: 0; background: none; padding: 0.72rem 0.85rem; font: 500 1.125rem/1.4 var(--sans); font-variant-numeric: tabular-nums; color: var(--ink); }}
.num select {{ flex: 1; min-width: 0; width: 100%; border: 0; outline: 0; background: none; padding: 0.72rem 0.6rem; font: 500 1.125rem/1.4 var(--sans); color: var(--ink); }}
.box .pay-from {{ margin: 0.45rem 0 0; }}
.box .pay-from:empty {{ display: none; }}
#rate {{ scroll-margin-top: 6rem; }}
.beside {{ margin: 0 0 1.2rem; display: grid; gap: 0 2.5rem; }}
.beside div {{ padding: 1rem 0; border-top: 1px solid var(--rule); }}
.beside dt {{ color: var(--mute); }}
.beside dd {{ margin: 0; }}
.beside dt + dd {{ font-size: 1.375rem; font-weight: 600; line-height: 1.3; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; margin: 0.15rem 0 0.3rem; }}
.by-trade {{ width: 100%; max-width: 60rem; border-collapse: collapse; margin-top: 1rem; font-variant-numeric: tabular-nums; }}
.by-trade :is(th, td) {{ text-align: left; font-weight: 400; vertical-align: top; padding: 0.6rem 0.8rem 0.6rem 0; border-bottom: 1px solid var(--rule); }}
.by-trade thead th {{ font-weight: 600; vertical-align: bottom; line-height: 1.3; }}
.by-trade :is(th, td):last-child {{ padding-right: 0; }}
.by-trade .none {{ color: var(--mute); }}
#beside + h3, #beside-none + h3 {{ margin-top: 2.6rem; }}
@media (max-width: 40rem) {{ .by-trade {{ font-size: 0.9375rem; }} .by-trade :is(th, td) {{ padding-right: 0.5rem; }} }}
.num span {{ color: var(--mute); padding: 0 0.85rem; }}
.num span:first-child {{ padding-right: 0; }}
.num span:first-child + input {{ padding-left: 0.35rem; }}
.regd {{ display: flex; gap: 0.75rem; align-items: center; font-weight: 600; cursor: pointer; }}
.regd input {{ width: 1.35rem; height: 1.35rem; margin: 0; accent-color: var(--ink); }}
#rate-out {{ background: var(--linen); border-radius: var(--r); padding: clamp(1.3rem, 3vw, 2rem); }}
#rate-out.waiting > * {{ opacity: 0.35; }}
#rate-out h2 {{ font-size: 1.125rem; letter-spacing: 0; line-height: 1.3; }}
.rate-big {{ font-size: clamp(4.2rem, 11vw, 6.5rem); font-weight: 600; line-height: 0.95; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; margin: 0.5rem 0 0.6rem; }}
.sums {{ margin: 1.4rem 0 0; }}
#rate-out .fine {{ margin: 0.3rem 0 0; }}
#rate-out dl ~ h2 {{ margin-top: 1.6rem; }}
.sums div {{ display: flex; justify-content: space-between; gap: 1rem; padding: 0.6rem 0; border-top: 1px solid var(--rule); }}
.sums dd {{ margin: 0; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }}
.hour {{ display: flex; gap: 2px; height: 3.2rem; margin: 0.8rem 0 0.9rem; }}
.hour i {{ flex: 0 1 0; min-width: 3px; }}
.p0 {{ background: #0A0A0A; }} .p1 {{ background: #55534E; }} .p2 {{ background: #8E8A81; }} .p3 {{ background: var(--indigo); }} .p4 {{ background: #fff; box-shadow: inset 0 0 0 1px var(--line); }}
.keys {{ list-style: none; margin: 0; padding: 0; }}
.keys li {{ display: flex; align-items: center; gap: 0.6rem; padding: 0.2rem 0; }}
.keys i {{ width: 0.9rem; height: 0.9rem; }}
.keys b {{ margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }}
.why {{ margin-top: 1.3rem; padding-top: 1.1rem; border-top: 1px solid var(--rule); }}
.why p + p {{ margin-top: 0.7rem; }}
.why p:empty {{ display: none; }}
.say {{ position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }}
.working {{ max-width: 44rem; padding-left: 1.3rem; display: grid; gap: 0.7rem; }}
@media (min-width: 40rem) {{ #rate {{ grid-template-columns: 1fr 1fr; }} .box {{ display: grid; grid-template-rows: auto 1fr auto auto; }} .pick, .regd, #rate > .fine {{ grid-column: 1 / -1; }} .beside {{ grid-template-columns: 1fr 1fr; }} }}
@media (min-width: 64rem) {{ .calc {{ grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 3.5rem; }} #rate-out {{ position: sticky; top: 6rem; }} }}
</style>
<body>
{b.HEADER}
<main class="trade" id="main" tabindex="-1">
  <section class="hero tight">
    <div class="wrap">
      <p class="crumb"><a href="/">Home</a> / Charge-out rate calculator</p>
      <h1>What should you charge an hour?</h1>
      <p class="lead">A free calculator for Australian tradies who work for themselves. Pick your trade, change the example numbers to yours, and the rate updates as you type.</p>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap calc">
      <form id="rate" novalidate><div class="box pick"><label for="trade">Your trade</label><p id="trade-help">Puts in the middle pay for your trade, and shows its usual costs further down.</p><div class="num"><select id="trade" name="trade" aria-describedby="trade-help trade-note"><option value="">Choose your trade</option>{choices}</select></div><p class="pay-from" id="trade-note" role="status"></p></div>{boxes}<label class="regd"><input type="checkbox" name="gst" checked> I'm registered for GST</label><p class="fine">What you type stays on your screen. We don't see it or save it.</p></form>
      <div id="rate-out">
        <h2>Charge at least</h2>
        <p class="rate-big" data-out="rate">$131</p>
        <p data-out="per">an hour plus GST. That is $144.10 with GST.</p>
        <noscript><p><b>This is the answer for the example numbers. To use your own, turn on JavaScript in your browser.</b></p></noscript>
        <dl class="sums">
          <div><dt>A day with 8 paid hours</dt><dd data-out="day">$1,048</dd></div>
          <div><dt>Hourly rate that only breaks even</dt><dd data-out="even">$118.91</dd></div>
          <div><dt>Paid hours in a year</dt><dd data-out="hours">1,100</dd></div>
          <div><dt>Your invoices for a year</dt><dd data-out="sales">$144,100</dd></div>
        </dl>
        <p class="fine" data-out="note">GST isn't included in these amounts.</p>
        <h2>Where each hour's money goes</h2>
        <div class="hour" data-out="bar" aria-hidden="true"></div>
        <ul class="keys" data-out="parts"></ul>
        <div class="why"><p data-out="warn" hidden><b>You'd need to register for GST.</b> These sales are $75,000 a year or more.</p><p data-out="more"></p><p data-out="wage"></p></div>
      </div>
      <p class="say" id="rate-say" role="status"></p>
    </div>
  </section>
  <section class="sec">
    <div class="wrap">
      <div class="head"><h2>How your trade compares.</h2><p class="sub">Official pay and cost figures for each trade, beside your own numbers.</p></div>
      <div id="beside" hidden><dl class="beside"></dl><p class="fine"></p></div>
      <p id="beside-none">Choose your trade in the calculator, or press one in the table.</p>
      <h3>Pay and rates by trade</h3>
      <table class="by-trade">
        <thead><tr><th scope="col">Trade</th><th scope="col">Middle pay as an employee</th><th scope="col">Hourly rate to match it</th><th scope="col">Vehicle costs, share of sales</th></tr></thead>
        <tbody>{table}</tbody>
      </table>
      <p class="fine end">Pay is for a full year before tax. The hourly rate is before GST and uses the example numbers for everything except pay. Vehicle costs are for the smallest businesses the tax office lists in each trade.</p>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>How it's worked out.</h2><p class="sub">Using the example numbers the calculator starts with.</p></div>
      <ol class="working">
        <li>Add up what a year has to cover. $90,000 pay, $10,800 super and $30,000 running costs make $130,800.</li>
        <li>Count the hours you'll be paid for. 25 hours a week for 44 weeks is 1,100 hours.</li>
        <li>Divide one by the other. $130,800 over 1,100 hours is $118.91 an hour. That covers your pay and costs, with nothing spare.</li>
        <li>Add your profit. 10% more is $130.80, and we round up to $131.</li>
        <li>Add 10% GST if you're registered. That makes $144.10.</li>
      </ol>
      <p class="fine end">A guide only, not financial or tax advice. Check your numbers with your accountant.</p>
    </div>
  </section>
  <section class="sec">
    <div class="wrap qa">
      <div class="head"><h2>Questions about your rate.</h2><p class="sub">Rates and rules checked on 29 December 2026.</p></div>
      <div class="faq">{faq}</div>
    </div>
  </section>
  <section class="sec alt">
    <div class="wrap">
      <div class="head"><h2>Need more paid hours in the week?</h2><p class="sub">Flowxel builds websites for tradies. Tell us your business name, what you do and where you work, and we'll build a working demo with your details. If you don't want it, there is nothing to pay.</p><p class="end"><a class="btn" href="/#demo">Get expert consultation</a></p></div>
      <ul class="more"><li><a href="{b.HUB}">See websites by trade</a></li><li><a href="/pricing">See prices</a></li></ul>
    </div>
  </section>
</main>
{b.FOOTER}
<script type="application/json" id="trades">{json.dumps(TRADES, ensure_ascii=False, separators=(',', ':'))}</script>
<script type="module" src="/rate-calculator.js"></script>
<script src="/chat.js" defer></script>
</body>
</html>
''', encoding='utf-8')
    return [PATH]
