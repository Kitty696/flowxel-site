// Standard safety headers, added to every answer: flowxel.com, demos and clients' live sites.
// Anything that already sets one of these keeps its own value.

// Who may show our pages inside their own page: ourselves (Demo Studio shows demos in a frame) and our own tools.
const FRAMES = "frame-ancestors 'self' https://flowxel.com https://*.flowxel.com https://*.srv2284570.hstgr.cloud";
const OURS = /(^|\.)flowxel\.com$/;

export function withSafetyHeaders(res, hostname) {
  if (res.webSocket) return res;             // a live connection, not a page. Copying it would drop the connection
  const out = new Response(res.body, res);   // answers from storage and redirects can't be changed, so copy first
  const add = (k, v) => { if (!out.headers.has(k)) out.headers.set(k, v); };
  add('X-Content-Type-Options', 'nosniff');
  add('Referrer-Policy', 'strict-origin-when-cross-origin');
  add('Content-Security-Policy', FRAMES);
  add('X-Frame-Options', 'SAMEORIGIN');      // for old browsers. Current ones follow the line above instead
  // Always use https. A year for our own address. A month on a client's domain, because browsers remember it
  // after they leave us. Subdomains are left alone: we don't know what else a client runs on theirs.
  add('Strict-Transport-Security', 'max-age=' + (OURS.test(hostname) ? 31536000 : 2592000));
  return out;
}
