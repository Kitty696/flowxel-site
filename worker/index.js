// The Worker behind flowxel.com.
// The site is static files, which Cloudflare serves without running this at all.
// This only answers the requests that need code: the "Connect your domain" page, and demos built by n8n
// (POST /api/demo/build, served from KV at /demo/<slug>/).
import { handleGet, handlePost, PHONE } from './domain-access.js';
import { handleDemoBuild, serveDemo } from './demo-api.js';
import { handleGoogleFind } from './google-api.js';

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
    if (pathname === '/api/demo/build') {
      try { return await handleDemoBuild(request, env); }
      catch (e) { console.log('[demo-build] ' + (e && e.stack ? e.stack : e)); return json({ error: 'The demo could not be built.' }, 500); }
    }
    if (pathname === '/api/google/find') {
      try { return await handleGoogleFind(request, env); }
      catch (e) { console.log('[google-find] ' + (e && e.stack ? e.stack : e)); return json({ error: 'Google could not be reached. Build without it or try again.' }, 502); }
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    if (pathname.startsWith('/demo/')) {
      const res = await serveDemo(request, env, pathname).catch((e) => { console.log('[demo] ' + e); return null; });
      if (res) return res;
    }
    // Anything else that is not a file: let the static site answer (a 404).
    return env.ASSETS.fetch(request);
  },
};
