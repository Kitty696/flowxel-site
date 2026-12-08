// Flowxel "Connect your domain".
//
//   GET  /api/domain-access?d=bobsplumbing.com.au   works out which company a domain is with
//   POST /api/domain-access                         a client has finished the page, so tell Flowxel
//
// Everything looked up here is public: DNS, and the registry's own record of the domain.
// It never asks for, receives or stores a password.

export const BUSINESS_NAME = 'Flowxel';
export const INVITE_EMAIL = 'team@flowxel.com';
export const PHONE = '0473 953 853';

const NOTIFY_URL = 'https://flowxel.app.n8n.cloud/webhook/flowxel-domain-access';
const LIVE_HOSTS = ['flowxel.com', 'www.flowxel.com'];   // only these send a real notification
const LOOKUP_TIMEOUT_MS = 4000;
const NOTIFY_TIMEOUT_MS = 12000;
const LOOKUPS_PER_10_MIN = 30;
const SUBMITS_PER_10_MIN = 5;

// The companies, in the order the page lists them.
//   ns: what their nameservers end in.   registrar: what the registry calls them.
export const PROVIDERS = [
  { id: 'godaddy', name: 'GoDaddy', ns: ['domaincontrol.com'], registrar: /godaddy/i },
  { id: 'ventraip', name: 'VentraIP', ns: ['nameserver.net.au'], registrar: /ventra/i },
  { id: 'wix', name: 'Wix', ns: ['wixdns.net'], registrar: /\bwix\b/i },
  { id: 'cloudflare', name: 'Cloudflare', ns: ['ns.cloudflare.com'], registrar: /cloudflare/i },
  { id: 'squarespace', name: 'Squarespace', ns: ['googledomains.com', 'squarespacedns.com'], registrar: /squarespace|google/i },
  { id: 'namecheap', name: 'Namecheap', ns: ['registrar-servers.com'], registrar: /namecheap/i },
  { id: 'crazydomains', name: 'Crazy Domains', ns: ['crazydomains.com'], registrar: /dreamscape|crazy ?domains/i },
  { id: 'netregistry', name: 'Netregistry or Webcentral', ns: ['netregistry.net', 'melbourneit.net', 'webcentral.com.au'], registrar: /melbourne ?it|netregistry|webcentral/i },
  { id: 'hostinger', name: 'Hostinger', ns: ['dns-parking.com', 'hostinger.com'], registrar: /hostinger/i },
  { id: 'microsoft', name: 'Microsoft 365', ns: ['bdm.microsoftonline.com'], registrar: null },
];
const PROVIDER_NAME = Object.assign(Object.create(null), Object.fromEntries(PROVIDERS.map((p) => [p.id, p.name])));   // no inherited keys, so 'toString' is not a company

export const MAIL_NAMES = {
  google: 'Google Workspace', microsoft: 'Microsoft 365', zoho: 'Zoho', godaddy: 'GoDaddy email', other: 'another email company', none: 'none',
};

// Endings where the name people buy has three parts (bobsplumbing.com.au), not two (bobsplumbing.com).
const THREE_PART = new Set([
  'com.au', 'net.au', 'org.au', 'id.au', 'asn.au', 'edu.au', 'gov.au',
  'co.nz', 'net.nz', 'org.nz', 'ac.nz', 'school.nz', 'govt.nz',
  'co.uk', 'org.uk', 'me.uk', 'ltd.uk', 'plc.uk', 'ac.uk', 'gov.uk',
  'com.sg', 'com.my', 'com.hk', 'co.in', 'co.za', 'co.jp', 'com.fj', 'com.pg',
]);

const GENERIC_SECOND = new Set(['com', 'co', 'net', 'org', 'gov', 'edu', 'ac']);

const LABEL = '[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?';
const DOMAIN_RE = new RegExp('^' + LABEL + '(\\.' + LABEL + ')+$');
const CLIENT_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

// ---------------------------------------------------------------- reading what was typed

// Turns whatever was pasted (a web address, an email address, WWW.Example.com.au/contact)
// into the name that is registered: example.com.au. Returns null when it is not a domain.
export function parseDomain(input) {
  let s = String(input == null ? '' : input).trim().toLowerCase();
  if (!s || s.length > 300) return null;
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');     // https://
  s = s.split(/[/?#\s]/)[0];                         // path, query, anything after a space
  s = s.replace(/^.*@/, '');                         // bob@example.com.au
  s = s.replace(/:\d+$/, '').replace(/^\.+|\.+$/g, '');
  if (s.length > 253 || !DOMAIN_RE.test(s)) return null;
  const parts = s.split('.');
  if (/^\d+$/.test(parts[parts.length - 1])) return null;   // an IP address
  // Listed endings, plus the usual pattern in other countries (example.com.br, example.co.kr).
  const countryPattern = parts.length > 2 && parts[parts.length - 1].length === 2 && GENERIC_SECOND.has(parts[parts.length - 2]);
  const keep = THREE_PART.has(parts.slice(-2).join('.')) || countryPattern ? 3 : 2;
  if (parts.length < keep) return null;
  return parts.slice(-keep).join('.');
}

export function parseClient(input) {
  const s = String(input == null ? '' : input).trim().toLowerCase();
  return CLIENT_RE.test(s) ? s : null;
}

// ---------------------------------------------------------------- recognising companies

const endsWithLabel = (host, ending) => host === ending || host.endsWith('.' + ending);
const tidyHost = (h) => String(h == null ? '' : h).trim().toLowerCase().replace(/\.+$/, '');

// Matches on whole labels, so notdomaincontrol.com is not GoDaddy.
export function providerFromNameservers(nameservers) {
  const hosts = (nameservers || []).map(tidyHost).filter(Boolean);
  for (const p of PROVIDERS) {
    if (hosts.some((h) => p.ns.some((ending) => endsWithLabel(h, ending)))) return p.id;
  }
  return null;
}

// A registrar we do not recognise is no answer. For .au names it is often a wholesaler, not the shop the client pays.
export function providerFromRegistrar(name) {
  const s = String(name == null ? '' : name);
  if (!s.trim()) return null;
  for (const p of PROVIDERS) if (p.registrar && p.registrar.test(s)) return p.id;
  return null;
}

// Who runs the domain's email, from its mail servers. Pass the hosts only (no priority number).
export function classifyMail(mailHosts) {
  const hosts = (mailHosts || []).map(tidyHost).filter(Boolean);   // a lone "." means "no email here"
  if (!hosts.length) return 'none';
  if (hosts.some((h) => endsWithLabel(h, 'google.com') || endsWithLabel(h, 'googlemail.com'))) return 'google';
  if (hosts.some((h) => h.endsWith('.mail.protection.outlook.com'))) return 'microsoft';
  if (hosts.some((h) => /(^|\.)zoho\.[a-z.]+$/.test(h))) return 'zoho';
  if (hosts.some((h) => endsWithLabel(h, 'secureserver.net'))) return 'godaddy';
  return 'other';
}

// The registrar's name in a registry (RDAP) answer.
export function registrarName(record) {
  for (const e of (record && record.entities) || []) {
    if (!Array.isArray(e.roles) || !e.roles.includes('registrar')) continue;
    const card = Array.isArray(e.vcardArray) ? e.vcardArray[1] : null;
    for (const field of card || []) {
      if (Array.isArray(field) && field[0] === 'fn' && field[3]) return String(field[3]).trim();
    }
  }
  return '';
}

// ---------------------------------------------------------------- the three lookups

function deadline(ms) {
  return typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined;
}

async function dnsLookup(domain, type, fetcher) {
  try {
    const res = await fetcher('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(domain) + '&type=' + type,
      { headers: { Accept: 'application/dns-json' }, signal: deadline(LOOKUP_TIMEOUT_MS) });
    if (!res.ok) return { ok: false };
    const j = await res.json();
    if (j.Status === 3) return { ok: true, missing: true, hosts: [] };   // no such name in DNS
    if (j.Status !== 0) return { ok: false };
    const wanted = type === 'NS' ? 2 : 15;
    const hosts = (j.Answer || []).filter((a) => a.type === wanted)
      .map((a) => tidyHost(String(a.data).trim().split(/\s+/).pop()));   // "10 mail.example.com." -> mail.example.com
    return { ok: true, missing: false, hosts };
  } catch (e) {
    return { ok: false };
  }
}

let bootstrapMemo = null;   // { at, services }

// Where the registry lookup lives for a domain ending: a URL, null when that ending has none, undefined when we could not find out.
async function registryServer(tld, fetcher, signal) {
  if (tld === 'au') return 'https://rdap.cctld.au/rdap/';
  if (tld === 'com') return 'https://rdap.verisign.com/com/v1/';
  if (tld === 'net') return 'https://rdap.verisign.com/net/v1/';
  if (!bootstrapMemo || Date.now() - bootstrapMemo.at > 86400000) {
    const res = await fetcher('https://data.iana.org/rdap/dns.json', { headers: { Accept: 'application/json' }, signal });
    if (!res.ok) return undefined;
    const j = await res.json();
    if (!j || !Array.isArray(j.services)) return undefined;
    bootstrapMemo = { at: Date.now(), services: j.services };
  }
  for (const pair of bootstrapMemo.services) {
    const tlds = pair[0] || [], urls = pair[1] || [];
    if (tlds.includes(tld) && urls.length) {
      const u = urls.find((x) => /^https:\/\//.test(x)) || urls[0];
      return u.endsWith('/') ? u : u + '/';
    }
  }
  return null;
}

async function registryLookup(domain, fetcher) {
  try {
    const signal = deadline(LOOKUP_TIMEOUT_MS);
    const base = await registryServer(domain.split('.').pop(), fetcher, signal);
    if (base === undefined) return { ok: false };
    if (base === null) return { ok: true, none: true };
    const res = await fetcher(base + 'domain/' + domain, { headers: { Accept: 'application/rdap+json' }, signal });
    if (res.status === 404) return { ok: true, registered: false };
    if (!res.ok) return { ok: false };                          // 429 from a busy registry lands here
    return { ok: true, registered: true, registrar: registrarName(await res.json()) };
  } catch (e) {
    return { ok: false };
  }
}

// Runs the three lookups at once and decides which company to show.
export async function lookup(domain, fetcher) {
  const [ns, mx, reg] = await Promise.all([
    dnsLookup(domain, 'NS', fetcher), dnsLookup(domain, 'MX', fetcher), registryLookup(domain, fetcher),
  ]);
  const nameservers = ns.ok ? ns.hosts : [];
  const registrar = reg.ok && reg.registered ? reg.registrar : '';

  let found = null;                                             // null: could not tell
  if (reg.ok && reg.registered === false) found = false;        // the registry has no record of it
  else if (reg.ok && reg.registered) found = true;
  else if (reg.ok && reg.none) found = ns.ok ? !ns.missing : null;   // no registry lookup for this ending: go by DNS
  else if (ns.ok && nameservers.length) found = true;           // registry did not answer, but the name has DNS

  let provider = null, via = null;
  if (found !== false) {
    // The registrar is where nameservers get changed, so it wins when we recognise it.
    provider = providerFromRegistrar(registrar);
    if (provider) via = 'registrar';
    else { provider = providerFromNameservers(nameservers); if (provider) via = 'dns'; }
  }
  const email = found === false || !mx.ok ? null : classifyMail(mx.hosts);
  return { domain, found, provider, via, registrar, nameservers, email, complete: ns.ok && mx.ok && reg.ok };
}

// ---------------------------------------------------------------- remembering answers, and limits

const keyUrl = (origin, path) => origin + '/__domain-access/' + path;

// Full answers are kept for 10 minutes. An answer where a lookup failed is never kept.
export async function cachedLookup(domain, deps) {
  const key = keyUrl(deps.origin, 'lookup/' + domain);
  if (deps.cache) {
    try {
      const hit = await deps.cache.match(key);
      if (hit) return await hit.json();
    } catch (e) { /* carry on without the cache */ }
  }
  const result = await lookup(domain, deps.fetch);
  if (deps.cache && result.complete) {
    try {
      await deps.cache.put(key, new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=600' } }));
    } catch (e) { /* not kept, no harm */ }
  }
  return result;
}

// Counts requests per address in 10-minute blocks. The count is kept at the nearest Cloudflare
// location, so it is a brake on abuse, not an exact meter.
export async function allow(deps, bucket, limit) {
  if (!deps.cache || !deps.ip) return true;
  try {
    const block = Math.floor(deps.now() / 600000);
    const key = keyUrl(deps.origin, 'rate/' + bucket + '/' + encodeURIComponent(deps.ip) + '/' + block);
    const hit = await deps.cache.match(key);
    const used = hit ? Number(await hit.text()) || 0 : 0;
    if (used >= limit) return false;
    await deps.cache.put(key, new Response(String(used + 1), { headers: { 'Cache-Control': 'max-age=600' } }));
    return true;
  } catch (e) {
    return true;
  }
}

// ---------------------------------------------------------------- what a client sends when they finish

const line = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Returns { value } or { error } with a message the page can show.
export function validateSubmission(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const domain = parseDomain(b.domain);
  if (!domain) return { error: 'That does not look like a domain name. Type it like bobsplumbing.com.au' };
  if (!['invited', 'forwarded', 'call'].includes(b.outcome)) return { error: 'That did not send. Text or call ' + PHONE + '.' };
  const outcome = b.outcome;
  const provider = typeof b.provider === 'string' && PROVIDER_NAME[b.provider] ? b.provider : null;   // unknown values are dropped, not refused
  const email = b.email === 'keep' || b.email === 'new' ? b.email : null;
  const client = parseClient(b.client);
  const name = line(b.name, 80);
  const phone = line(b.phone, 30).replace(/[^\d+() -]/g, '').trim();
  const digits = phone.replace(/\D/g, '').length;

  if (!client && !name) return { error: 'Add your name so we know who this is from.' };
  if (outcome === 'call' && digits < 8) return { error: 'Add the mobile number you want us to call.' };
  if (!client && digits < 8) return { error: 'Add a phone number we can reach you on.' };
  if (digits > 15) return { error: 'That phone number looks too long. Check it?' };
  return { value: { domain, outcome, provider, email, client, name, phone: digits ? phone : '' } };
}

// The one short message Flowxel gets.
export function notificationText(v) {
  const who = v.name || v.client || 'Someone';
  const at = v.provider ? PROVIDER_NAME[v.provider] : '';
  let text = who + ' (' + v.domain + ') ';
  if (v.outcome === 'invited') text += "says they've invited " + INVITE_EMAIL + (at ? ' at ' + at : ' at a company not on our list') + '.';
  else if (v.outcome === 'forwarded') text += 'has sent our access request to whoever handles their domain' + (at ? ' (it is with ' + at + ')' : '') + '.';
  else text += 'wants a call to connect their domain together' + (at ? ' (it is with ' + at + ')' : '') + '.';
  if (v.email === 'keep') text += ' Email: keep what they have.';
  if (v.email === 'new') text += ' Email: set up email for them too.';
  if (v.phone) text += ' Phone: ' + v.phone + '.';
  return text;
}

// What the lookup found, for the notification. Plain facts to save looking them up again.
export function lookupSummary(found) {
  if (!found) return '';
  const bits = [];
  if (found.found === false) bits.push('the registry has no record of this domain');
  if (found.registrar) bits.push('registrar ' + found.registrar);
  if (found.nameservers && found.nameservers.length) bits.push('nameservers ' + found.nameservers.slice(0, 4).join(', '));
  if (found.email) bits.push('email ' + MAIL_NAMES[found.email]);
  return bits.length ? 'Looked up: ' + bits.join('; ') + '.' : '';
}

// ---------------------------------------------------------------- the two requests

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}

function depsFor(request, given) {
  const url = new URL(request.url);
  const base = {
    fetch: (u, init) => fetch(u, init),
    cache: typeof caches !== 'undefined' && caches.default ? caches.default : null,
    now: () => Date.now(),
    log: (m) => console.log(m),
  };
  return Object.assign(base, given || {}, { origin: url.origin, host: url.hostname, ip: request.headers.get('CF-Connecting-IP') || '' });
}

export async function handleGet(request, given) {
  const deps = depsFor(request, given);
  const domain = parseDomain(new URL(request.url).searchParams.get('d'));
  if (!domain) return json({ error: 'That does not look like a domain name. Type it like bobsplumbing.com.au' }, 400);
  if (!(await allow(deps, 'lookup', LOOKUPS_PER_10_MIN))) {
    return json({ error: 'Too many lookups from your connection. Try again in a few minutes, or text or call ' + PHONE + '.' }, 429);
  }
  const r = await cachedLookup(domain, deps);
  return json({ domain: r.domain, found: r.found, provider: r.provider, email: r.email });
}

export async function handlePost(request, given) {
  const deps = depsFor(request, given);
  const sorry = 'That did not send. Text or call ' + PHONE + ' and we will sort it out.';

  // Only our own page may post here.
  const origin = request.headers.get('Origin');
  if (origin && origin !== deps.origin) return json({ error: sorry }, 403);

  let body = null;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return json({ error: sorry }, 413);
    body = JSON.parse(raw);
  } catch (e) {
    return json({ error: sorry }, 400);
  }
  const checked = validateSubmission(body);
  if (checked.error) return json({ error: checked.error }, 400);
  const v = checked.value;

  // Counted after the checks, so fixing a typo does not lock a client out.
  if (!(await allow(deps, 'submit', SUBMITS_PER_10_MIN))) {
    return json({ error: 'That is a lot of tries in a short time. Wait a few minutes, or text or call ' + PHONE + '.' }, 429);
  }

  let found = null;
  try { found = await cachedLookup(v.domain, deps); } catch (e) { found = null; }
  const text = notificationText(v);
  const looked = lookupSummary(found);

  // Preview and local copies of the site only log, so testing never sends a real notification.
  if (!LIVE_HOSTS.includes(deps.host)) {
    deps.log('[domain-access] not the live site, so not sent: ' + text + (looked ? ' ' + looked : ''));
    return json({ ok: true, sent: false });
  }

  try {
    const res = await deps.fetch(NOTIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({}, v, {
        provider_name: v.provider ? PROVIDER_NAME[v.provider] : '', text, looked_up: looked, invite_email: INVITE_EMAIL,
      })),
      signal: deadline(NOTIFY_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error('notify refused: ' + res.status);
  } catch (e) {
    deps.log('[domain-access] notification failed: ' + (e && e.message) + ' | ' + text);
    return json({ error: sorry }, 502);
  }
  return json({ ok: true, sent: true });
}

export const onRequestGet = (context) => handleGet(context.request);
export const onRequestPost = (context) => handlePost(context.request);
