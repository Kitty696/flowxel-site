// What the customer told us, tidied once and used by the details form (onboard-api.js), Go live (live-api.js) and the pages (demo.js).
// Nothing here is guessed. An answer they left out stays empty, and the site then says nothing about it.
const line = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const listOf = (v) => (Array.isArray(v) ? v : []);
export const MAX_PHOTOS = 10, MAX_SERVICES = 12;

// Names once each, whatever the capitals. Takes a list, or text with one per line.
export function serviceNames(v) {
  const out = [];
  for (const x of Array.isArray(v) ? v : String(v == null ? '' : v).split('\n')) {
    const n = line(x, 60);
    if (n && !out.some((y) => y.toLowerCase() === n.toLowerCase())) out.push(n);
  }
  return out.slice(0, MAX_SERVICES);
}

// What each photo shows. Kept in the same order as the photos, so an empty one still holds its place.
export const cleanJobs = (v) => listOf(v).slice(0, MAX_PHOTOS).map((j) => {
  j = j && typeof j === 'object' ? j : {};
  return { what: line(j.what, 160), suburb: line(j.suburb, 60), product: line(j.product, 80), service: line(j.service, 60) };
});
export const cleanReviews = (v) => listOf(v).map((r) => (r && typeof r === 'object' ? { name: line(r.name, 60), text: line(r.text, 600) } : { text: '' }))
  .filter((r) => r.text).slice(0, 6);
export function cleanYear(v) {
  const y = line(v, 20);
  return /^\d{4}$/.test(y) && +y >= 1850 && +y <= new Date().getFullYear() ? y : '';
}

export function cleanDetails(b) {
  b = b || {};
  return { areas: line(b.areas, 500), hours: line(b.hours, 200), insured: b.insured === true || b.insured === 'yes', since: cleanYear(b.since),
    services: serviceNames(b.services), brands: line(b.brands, 300), memberships: line(b.memberships, 300), reviews: cleanReviews(b.reviews), jobs: cleanJobs(b.jobs) };
}

// Place names in "Dubbo, Wellington and 50km around". Distances and "surrounds" are left out, because Google wants names.
export const areaNames = (text) => serviceNames(String(text || '').split(/[,;\n]|\s+and\s+|\s*&\s*/i).map((x) => x.replace(/\.$/, ''))
  .filter((x) => x.trim().length <= 40 && !/\d|surround|around|near|region|everywhere|anywhere|\ball\b|\bkm\b/i.test(x)));
