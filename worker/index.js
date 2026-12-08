// The Worker behind flowxel.com.
// The site is static files, which Cloudflare serves without running this at all.
// This only answers the requests that need code: for now, the "Connect your domain" page.
import { handleGet, handlePost, PHONE } from './domain-access.js';

const json = (data, status, extra) => new Response(JSON.stringify(data), {
  status,
  headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }, extra || {}),
});

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/domain-access') {
      try {
        if (request.method === 'GET') return await handleGet(request);
        if (request.method === 'POST') return await handlePost(request);
        return json({ error: 'That request is not supported here.' }, 405, { Allow: 'GET, POST' });
      } catch (e) {
        console.log('[domain-access] unexpected error: ' + (e && e.stack ? e.stack : e));
        return json({ error: 'Something went wrong on our side. Text or call ' + PHONE + '.' }, 500);
      }
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    // Anything else that is not a file: let the static site answer (a 404).
    return env.ASSETS.fetch(request);
  },
};
