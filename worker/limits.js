// Brakes on abuse, shared by the forms and the key-protected requests.
// Counts are kept at the nearest Cloudflare location (the Cache API), so they are a brake, not an exact meter,
// and they cost nothing: a flood of requests can't use up the KV write allowance that demo builds need.

const cache = () => (typeof caches !== 'undefined' && caches.default ? caches.default : null);
const ipOf = (request) => request.headers.get('CF-Connecting-IP') || '';
const keyFor = (request, bucket, id, minutes, now) =>
  new URL(request.url).origin + '/__limit/' + bucket + '/' + encodeURIComponent(id) + '/' + Math.floor(now / (minutes * 60000));

async function read(c, key) {
  const hit = await c.match(key);
  return hit ? Number(await hit.text()) || 0 : 0;
}

// True if this address may make one more request of this kind in the current block of minutes. Counts it.
export async function allowIp(request, bucket, limit, minutes = 10, deps = {}) {
  const c = deps.cache || cache(), ip = deps.ip || ipOf(request);
  if (!c || !ip) return true;
  try {
    const key = keyFor(request, bucket, ip, minutes, (deps.now || Date.now)());
    const used = await read(c, key);
    if (used >= limit) return false;
    await c.put(key, new Response(String(used + 1), { headers: { 'Cache-Control': 'max-age=' + minutes * 60 } }));
    return true;
  } catch (e) { return true; }
}

// Guessing the studio key: after BAD_KEYS wrong keys from one address in 10 minutes, that address is turned away
// until the 10 minutes are up, right key or not. So a key can't be found by trying thousands of them.
const BAD_KEYS = 10;
export async function keyLocked(request, deps = {}) {
  const c = deps.cache || cache(), ip = deps.ip || ipOf(request);
  if (!c || !ip) return false;
  try { return await read(c, keyFor(request, 'badkey', ip, 10, (deps.now || Date.now)())) >= BAD_KEYS; } catch (e) { return false; }
}
export async function noteBadKey(request, deps = {}) {
  await allowIp(request, 'badkey', BAD_KEYS, 10, deps);
}

// A photo is only kept if its first bytes are really a JPEG, PNG or WebP, whatever the upload calls itself.
export function isPhoto(bytes, type) {
  const b = bytes, at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  if (!b || b.length < 12) return false;
  if (type === 'image/jpeg') return at(0, 0xff, 0xd8, 0xff);
  if (type === 'image/png') return at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (type === 'image/webp') return at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50);
  return false;
}

// The same check for a photo that arrives as a data: address. Only the start is decoded.
export function isPhotoData(src) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]{16})/.exec(String(src || ''));
  if (!m) return false;
  try { return isPhoto(Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0)), m[1]); } catch (e) { return false; }
}

// Sent with every page and answer: browsers must not guess file types (so an upload can never run as a page),
// keep using https, and our pages don't get the camera, microphone or location.
export function harden(res) {
  const out = new Response(res.body, res);
  const h = out.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  if (!h.has('Referrer-Policy')) h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Strict-Transport-Security', 'max-age=31536000');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return out;
}
