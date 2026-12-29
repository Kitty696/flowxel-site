// What the "Any business" page works out from one pasted line, kept apart from the page so it can be checked with node
// (tools/demo-builder/any_test.mjs). Loaded by studio/any/index.html as a plain script; sets globalThis.FXAny.
(function () {
  const squash = (s) => String(s == null ? '' : s).split(/\s+/).filter(Boolean).join(' ');
  const norm = (s) => squash(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  const MAPS = /^(https?:\/\/)?((www|maps)\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google)\b/i;
  const SITE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;
  const LISTING = /(^|\.)(facebook|instagram|linkedin|tiktok|youtube|yellowpages|yelp|hipages|oneflare|linktr|tripadvisor|gumtree)\.[a-z.]+$/i;
  const AU = 'NSW|VIC|QLD|WA|SA|TAS|ACT|NT';

  // One pasted line: their website, a Google Maps link, or a name (with the town after a comma or the word "in").
  function classify(line) {
    const t = squash(line).replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, '');
    if (!t) return null;
    if (MAPS.test(t)) return { kind: 'maps', maps: /^https?:/i.test(t) ? t : 'https://' + t, label: 'Google Maps link' };
    if (!/\s/.test(t) && SITE.test(t) && !/@/.test(t)) {
      let host = ''; try { host = new URL(/^https?:/i.test(t) ? t : 'https://' + t).hostname; } catch (e) { /* not an address */ }
      if (host && LISTING.test(host)) return { kind: 'listing', label: t, why: 'That is a Facebook or directory page, which can’t be read. Paste their own website, their Google Maps link, or type their name and town.' };
      if (host) return { kind: 'site', website: t, label: host.replace(/^www\./, '') };
    }
    let business = t, town = '', state = '';
    const st = new RegExp('[,\\s]+(' + AU + ')\\s*(\\d{4})?$', 'i').exec(business);
    if (st) { state = st[1].toUpperCase(); business = business.slice(0, st.index); }
    const comma = business.lastIndexOf(',');
    const inn = / in ([A-Z][A-Za-z' -]{2,30})$/.exec(business);
    if (comma > 0) { town = squash(business.slice(comma + 1)); business = squash(business.slice(0, comma)); }
    else if (inn && squash(business.slice(0, inn.index)).split(' ').length >= 2 && inn[1].split(' ').length <= 3) { town = squash(inn[1]); business = squash(business.slice(0, inn.index)); }
    return business.length < 2 ? null : { kind: 'name', business, town, state, label: business + (town ? ', ' + town : '') };
  }
  // The lines of a pasted block: no blanks, no repeats, ten at most.
  function lines(text, max = 10) {
    const out = [], seen = new Set();
    for (const raw of String(text || '').split(/\r?\n/)) {
      const c = classify(raw); if (!c) continue;
      const k = norm(c.kind === 'site' ? c.label : c.maps || c.label); if (seen.has(k)) continue; seen.add(k);
      out.push(c);
    }
    return { items: out.slice(0, max), dropped: Math.max(0, out.length - max) };
  }
  // Half or more of the words that matter in one name appear in the other: the same business, near enough.
  function sameBiz(a, b) {
    const A = norm(a).split(' ').filter((w) => w.length > 2 && !/^(pty|ltd|and|the|inc|llc|co)$/.test(w)), B = ' ' + norm(b) + ' ';
    return A.length > 0 && A.filter((w) => B.includes(' ' + w + ' ')).length / A.length >= 0.5;
  }
  // Town, state and country out of the address Google gives ("70 Brisbane St, Tamworth NSW 2340, Australia").
  function place(address) {
    const a = squash(address);
    const market = /\b(USA|United States)$/i.test(a) ? 'US' : /\b(UK|United Kingdom)$/i.test(a) ? 'UK' : /\bAustralia$/i.test(a) ? 'AU' : '';
    let m = new RegExp('(?:^|,)\\s*([^,]+?)\\s+(' + AU + ')(?:\\s+\\d{4}\\b|\\s*(?:,|$))').exec(a);   // a mobile business has no street or postcode: "Marrickville NSW, Australia"
    if (m) return { town: m[1], state: m[2], market: market || 'AU' };
    m = /(?:^|,)\s*([^,]+),\s*([A-Z]{2})\s+\d{5}\b/.exec(a);
    if (m) return { town: m[1].trim(), state: m[2], market: market || 'US' };
    m = /(?:^|,)\s*([^,\d]+?)\s+[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/.exec(a);
    if (m) return { town: m[1].trim(), state: '', market: market || 'UK' };
    return { town: '', state: '', market };
  }
  // What still has to be typed before a build can start.
  function missing(lead) {
    const need = [];
    if (!squash(lead.Business)) need.push('Business');
    if (!squash(lead.Phone)) need.push('Phone');
    if (!squash(lead.Town) && !squash(lead.Website)) need.push('Town');   // with a website the town can come from its wording
    return need;
  }
  globalThis.FXAny = { classify, lines, sameBiz, place, missing, norm };
})();
