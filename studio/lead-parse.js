// Reads a lead's details out of whatever was pasted: a Google listing, an email signature,
// a text message, a CRM card or a row copied from the leads sheet. Used by Demo Studio.
// parseLead(text, trades) -> { Business, Trade, Phone, Email, Town, State, Postcode, Licence, ABN, 'Google rating', 'Google reviews' }
(function (root) {
  const STATES = { 'new south wales': 'NSW', victoria: 'VIC', queensland: 'QLD', 'western australia': 'WA', 'south australia': 'SA',
    tasmania: 'TAS', 'australian capital territory': 'ACT', 'northern territory': 'NT' };
  const ST = '(NSW|VIC|QLD|WA|SA|TAS|ACT|NT|Vic|Qld|Tas)';
  // Words that point to a trade, most specific first (so "carpet cleaning" wins over "cleaning").
  const KEYWORDS = [
    [/carpet|upholster/i, 'Carpet cleaning'], [/pressure|soft ?wash|gutter clean/i, 'Pressure cleaning'], [/pool/i, 'Pools'],
    [/rubbish|junk|skip ?bin|waste removal/i, 'Rubbish removal'], [/removal|movers|moving/i, 'Removalist'],
    [/detail/i, 'Car detailing'], [/groom|dog wash|pet salon/i, 'Dog groomer'], [/clean/i, 'Cleaner'],
    [/roof/i, 'Roofing'], [/air ?con|hvac|refrigerat|heating and cooling/i, 'Air conditioning'], [/solar|batter/i, 'Solar'],
    [/sparky|sparkies|electric/i, 'Electrician'], [/plumb|drain|gas ?fit|hot water/i, 'Plumber'],
    [/pest|termite|exterminat/i, 'Pest control'], [/lock/i, 'Locksmith'], [/glass|glaz|shower screen|window repair/i, 'Glazier'],
    [/tiling|tiler|tiles|bathroom/i, 'Bathroom and tiling'], [/cabinet|joiner|kitchens/i, 'Cabinet maker'],
    [/concret/i, 'Concreter'], [/epoxy|floor|coating/i, 'Flooring and coatings'], [/paint|decorat/i, 'Painter'],
    [/plaster|render|gyprock/i, 'Plastering and rendering'], [/shed|carport|patio/i, 'Sheds'],
    [/earthmov|excavat|bobcat|civil/i, 'Earthmoving'], [/fenc/i, 'Fencing'], [/landscap/i, 'Landscaping'],
    [/lawn|mow|garden|yard/i, 'Lawn and garden'], [/paving|paver|driveway/i, 'Paving and driveways'],
    [/tree|arbor|stump|lopp/i, 'Tree services'], [/mechanic|automotive|auto |motors|car service|tyre/i, 'Mechanic'],
    [/handyman|maintenance|odd jobs/i, 'Handyman and maintenance'],
    [/build|carpent|construct|renovat|deck/i, 'Builder and carpenter'],
  ];
  const LABELS = {
    Business: /^(business(?: name)?|company|trading as|name of business|biz|lead)$/i,
    Contact: /^(name|contact|owner|contact name)$/i,
    Trade: /^(trade|category|industry|service|type)$/i,
    Phone: /^(phone|mobile|mob|ph|tel|cell|number|phone number)$/i,
    Email: /^(e-?mail|email address)$/i,
    Town: /^(suburb|town|city|location|area|based in)$/i,
    State: /^(state)$/i,
    Address: /^(address|located in|location address)$/i,
    Licence: /^(licen[cs]e|lic|licen[cs]e (?:no|number)|contractor licen[cs]e)\.?$/i,
    ABN: /^(abn)$/i,
    Website: /^(website|web|site|url)$/i,
  };
  const STREET = /\b(st|street|rd|road|ave|avenue|dr|drive|ct|court|pl|place|cres|crescent|hwy|highway|pde|parade|tce|terrace|ln|lane|way|blvd|cl|close|cct|circuit|unit|level|shop|po box)\b\.?/i;

  const clean = (s) => String(s || '').replace(/[\u00a0\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  const titleCase = (s) => s.toLowerCase().replace(/(^|[\s\-'’(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const stateOf = (s) => { if (!s) return ''; const u = s.toUpperCase(); if (/^(NSW|VIC|QLD|WA|SA|TAS|ACT|NT)$/.test(u)) return u; return STATES[s.toLowerCase()] || ''; };
  function stateFromPostcode(pc) {
    const n = +pc; if (!n) return '';
    if ((n >= 2600 && n <= 2618) || (n >= 2900 && n <= 2920) || (n >= 200 && n <= 299)) return 'ACT';
    if (n >= 1000 && n <= 2999) return 'NSW'; if (n >= 3000 && n <= 3999) return 'VIC'; if (n >= 4000 && n <= 4999) return 'QLD';
    if (n >= 5000 && n <= 5999) return 'SA'; if (n >= 6000 && n <= 6999) return 'WA'; if (n >= 7000 && n <= 7999) return 'TAS';
    if (n >= 800 && n <= 999) return 'NT'; return '';
  }
  function niceTown(s) {
    s = clean(s).replace(/^[,.\s-]+|[,.\s-]+$/g, '');
    if (!s || /\d/.test(s) || s.length > 32) return '';
    return s === s.toUpperCase() || s === s.toLowerCase() ? titleCase(s) : s;
  }
  function phoneOf(text) {
    const all = [];
    const re = /(?:\+?61[\s-]?\(?0?\)?|\(?0)\)?[\s-]?([2-478])\)?(?:[\s-]?\d){8}(?!\d)|\b1[38]00(?:[\s-]?\d){6}\b|\b13(?:[\s-]?\d){4}\b/g;
    let m; while ((m = re.exec(text))) all.push(m[0]);
    if (!all.length) return '';
    const digits = (p) => { let d = p.replace(/\D/g, ''); if (d.startsWith('61')) d = '0' + d.slice(2).replace(/^0/, ''); return d; };
    const best = all.map(digits).sort((a, b) => (b.startsWith('04') ? 1 : 0) - (a.startsWith('04') ? 1 : 0))[0];
    if (/^04\d{8}$/.test(best)) return best.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
    if (/^0[2378]\d{8}$/.test(best)) return best.replace(/^(\d{2})(\d{4})(\d{4})$/, '$1 $2 $3');
    if (/^1[38]00\d{6}$/.test(best)) return best.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
    return best;
  }
  function tradeOf(text, trades) {
    const t = ' ' + text.toLowerCase().replace(/[^a-z&,' ]+/g, ' ') + ' ';
    // exact trade names, labels and aliases first, longest first
    const names = [];
    (trades || []).forEach((x) => [x.trade, x.label].concat(x.aliases || []).forEach((n) => names.push([n.toLowerCase(), x.trade])));
    names.sort((a, b) => b[0].length - a[0].length);
    for (const [n, tr] of names) if (n.length > 3 && t.includes(' ' + n + ' ')) return tr;
    for (const [re, tr] of KEYWORDS) if (re.test(text)) return tr;
    return '';
  }
  // Return the town and state from "…, Penrith NSW 2750" or "Penrith, New South Wales".
  function placeOf(text) {
    const re = new RegExp("([A-Za-z][A-Za-z'’.\\- ]{1,40}?)[,\\s]+" + ST + "\\b[,\\s]*(\\d{4})?", 'g');
    let m, out = null;
    while ((m = re.exec(text))) {
      let pre = m[1].split(/[,\n]/).pop().trim();
      const words = pre.split(/\s+/);
      // drop street parts: keep the words after the last street word
      let k = -1; words.forEach((w, i) => { if (STREET.test(w)) k = i; });
      pre = words.slice(k + 1).slice(-3).join(' ');
      const town = niceTown(pre);
      if (town && !/^(in|at|the|and|of)$/i.test(town)) out = { Town: town, State: stateOf(m[2]), Postcode: m[3] || '' };
    }
    if (out) return out;
    const full = new RegExp("([A-Za-z][A-Za-z'’ ]{1,30}),\\s*(" + Object.keys(STATES).join('|') + ")\\b", 'i').exec(text);
    if (full) return { Town: niceTown(full[1].split(/\s+/).slice(-3).join(' ')), State: STATES[full[2].toLowerCase()], Postcode: '' };
    const pc = /\b(\d{4})\b(?!\s*(?:reviews?|\)))/.exec(text.replace(/\b0\d[\d\s-]{8,}/g, ''));
    return pc && stateFromPostcode(pc[1]) ? { Town: '', State: stateFromPostcode(pc[1]), Postcode: pc[1] } : null;
  }
  function looksLikeName(line) {
    const l = clean(line);
    if (!l || l.length > 60 || l.length < 3) return false;
    if (/@|https?:|www\.|\d{4,}|★|\breviews?\b|\bopen\b|\bclosed\b|\bhours\b|^\d|directions|website|call now|^(mon|tue|wed|thu|fri|sat|sun)/i.test(l)) return false;
    if (/^(hi|hey|hello|thanks|cheers|regards|kind regards|from|sent from|to|subject)\b/i.test(l)) return false;
    if (STREET.test(l) && /\d/.test(l)) return false;
    return /[a-z]/i.test(l);
  }

  function parseLead(text, trades) {
    const out = { Business: '', Trade: '', Phone: '', Email: '', Town: '', State: '', Postcode: '', Licence: '', ABN: '', 'Google rating': '', 'Google reviews': '' };
    text = String(text || '').replace(/\r/g, '');
    if (!text.trim()) return out;
    // a row copied from a spreadsheet: one line, cells split by tabs
    const lines0 = text.split('\n').filter((l) => l.trim());
    let cells = lines0.length <= 2 && /\t/.test(text) ? lines0[lines0.length - 1].split('\t').map(clean).filter(Boolean) : null;
    const lines = cells || lines0.map((l) => l.replace(/\t/g, ' '));
    const flat = lines.join('\n');
    const used = new Set();
    // labelled lines: "Phone: 0412 345 678", "Business – Smith Plumbing"
    let contact = '';
    lines.forEach((l, i) => {
      const m = /^\s*([A-Za-z][A-Za-z .()]{1,28}?)\s*[:=\-–]\s+(.+)$/.exec(l) || /^\s*([A-Za-z][A-Za-z .()]{1,28}?):(.+)$/.exec(l);
      if (!m) return;
      const k = m[1].trim(), v = clean(m[2]);
      for (const [field, re] of Object.entries(LABELS)) if (re.test(k)) {
        used.add(i);
        if (field === 'Business' && !out.Business) out.Business = v;
        else if (field === 'Contact') contact = v;
        else if (field === 'Trade' && !out.Trade) out.Trade = tradeOf(v, trades) || '';
        else if (field === 'Town' && !out.Town) { const p = placeOf(v); if (p && p.Town) Object.assign(out, { Town: p.Town, State: out.State || p.State, Postcode: p.Postcode }); else out.Town = niceTown(v.replace(new RegExp('\\b' + ST + '\\b.*$'), '')); }
        else if (field === 'State' && !out.State) out.State = stateOf(v);
        else if (field === 'Licence' && !out.Licence) out.Licence = v.replace(/^(no\.?|number|#)\s*/i, '').slice(0, 30);
        else if (field === 'ABN' && !out.ABN) out.ABN = v.replace(/[^\d ]/g, '').trim();
        else if (field === 'Address') { const p = placeOf(v); if (p) { if (!out.Town) out.Town = p.Town; if (!out.State) out.State = p.State; out.Postcode = out.Postcode || p.Postcode; } }
        break;
      }
    });
    const em = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(flat); if (em) out.Email = em[0].replace(/\.$/, '');
    out.Phone = phoneOf(flat);
    const abnOk = (d) => { d = d.replace(/\D/g, ''); if (d.length !== 11) return false; const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
      return d.split('').reduce((a, x, i) => a + (i ? +x : +x - 1) * w[i], 0) % 89 === 0; };
    let abn = /\bABN[:\s#]*((?:\d\s?){11})\b/i.exec(flat);
    if (!abn) { const m = /(?:^|[^+\d])(\d{2}\s\d{3}\s\d{3}\s\d{3})\b/.exec(flat); if (m && abnOk(m[1])) abn = m; }
    if (abn && !out.ABN) out.ABN = abn[1].replace(/\s/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');
    const lic = /\b(?:(?:QBCC|ARCtick|NECA|REC|EC)\s*(?:lic(?:en[cs]e)?\.?)?|lic(?:en[cs]e)?\.?)\s*(?:no\.?|number|#)?[:\s#]*([A-Z]{0,3}\d{3,9}[A-Z]?)\b/i.exec(flat.replace(/\bABN[:\s#]*(?:\d\s?){11}/gi, ''));
    if (lic && !out.Licence) out.Licence = lic[1].replace(/\s/g, '');
    const rv = /\b([1-5][.,]\d)\s*(?:★+|stars?|out of 5)?\s*(?:\(\s*([\d,]+)\s*\)|[·•|-]?\s*([\d,]+)\s*(?:Google\s+)?reviews?)/i.exec(flat);
    if (rv) { out['Google rating'] = rv[1].replace(',', '.'); out['Google reviews'] = (rv[2] || rv[3]).replace(/,/g, ''); }
    // "it's Jake from JR Landscapes in Bunbury WA"
    const fr = /\b(?:from|at|with|of)\s+([A-Za-z0-9&'’ .-]{2,40}?)\s+(?:in|at|out of|based in|from)\s+([A-Za-z'’ ]{2,30}?)(?:\s+(nsw|vic|qld|wa|sa|tas|act|nt))?\s*(?=[,.\n!]|$| \d| and | -)/i.exec(flat);
    if (fr) {
      const b = clean(fr[1]); if (!out.Business && b.split(' ').length <= 6) out.Business = b.replace(/(^|\s)([a-z])/g, (m, sp, c) => sp + c.toUpperCase());
      if (!out.Town && niceTown(fr[2])) out.Town = niceTown(titleCase(fr[2]));
      if (!out.State && fr[3]) out.State = fr[3].toUpperCase();
    }
    const oo = !out.Town && /\b(?:out of|based in|based out of|located in|servicing)\s+([A-Z][a-zA-Z'’]+(?:\s[A-Z][a-zA-Z'’]+){0,2})/.exec(flat);
    if (oo) out.Town = niceTown(oo[1]);
    if (!out.Town || !out.State) {
      const p = placeOf(flat);
      if (p) { if (!out.Town) out.Town = p.Town; if (!out.State) out.State = p.State; out.Postcode = out.Postcode || p.Postcode; }
    }
    if (!out.State && out.Postcode) out.State = stateFromPostcode(out.Postcode);
    if (!out.Trade) out.Trade = tradeOf(flat, trades);
    // a spreadsheet row: the first text cell that isn't something else is the business, a lone word after it may be the town
    if (cells) {
      const isOther = (c) => /@|\d{6,}|^\d[\d\s.,]*$|^https?:|^www\./i.test(c) || phoneOf(c) || stateOf(c) || (trades || []).some((x) => [x.trade, x.label].concat(x.aliases || []).some((n) => n.toLowerCase() === c.toLowerCase()));
      const free = cells.filter((c) => !isOther(c));
      if (!out.Business && free[0]) out.Business = free[0];
      if (!out.Town && free[1] && niceTown(free[1]) && free[1].split(' ').length <= 3) out.Town = niceTown(free[1]);
    }
    if (!out.Business) {
      // Prefer a line that names the trade or a company, then the first plain line
      const isTradeLine = (l) => (trades || []).some((x) => [x.trade, x.label].concat(x.aliases || []).some((n) => new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s+(in|near|·)\\b.*)?$', 'i').test(l)));
      const cand = lines.map((l, i) => [clean(l), i]).filter(([l, i]) => !used.has(i) && looksLikeName(l) && !isTradeLine(l));
      const strong = cand.find(([l]) => /pty|ltd|& sons|group|services|solutions|co\.?$|\b(plumb|electric|roof|build|clean|landscap|paint|fenc|concret|tile|pest|lock|glaz|garden|lawn|tree|pool|solar|spark|mechanic|removal|rubbish|detail|groom|handyman|carpent|plaster|shed|earth|paving|floor|cabinet|air)/i.test(l));
      const pick = strong || cand.find(([l]) => l !== contact && l.split(' ').length <= 6);
      if (pick) out.Business = pick[0];
    }
    if (!out.Business && out.Email && !/@(gmail|hotmail|outlook|live|yahoo|bigpond|icloud|me|optusnet|iinet)\./i.test(out.Email)) {
      out.Business = titleCase(out.Email.split('@')[1].split('.')[0].replace(/[-_]/g, ' '));
    }
    out.Business = out.Business.replace(/\s*[|–-]\s*(home|facebook|google maps|instagram).*$/i, '').replace(/^["'“]|["'”]$/g, '').trim();
    if (out.Business && out.Business === out.Business.toUpperCase() && out.Business.length > 4) out.Business = titleCase(out.Business).replace(/\b(Pty|Ltd)\b/g, (w) => w);
    out.Business = out.Business.replace(/[\s,]+(pty\.?\s*ltd\.?|p\/l|ltd\.?|limited|pty)\s*$/i, '').trim();
    if (out.Town && !out.State && out.Postcode) out.State = stateFromPostcode(out.Postcode);
    return out;
  }

  root.parseLead = parseLead;
  if (typeof module === 'object' && module.exports) module.exports = { parseLead };
})(typeof window !== 'undefined' ? window : globalThis);
