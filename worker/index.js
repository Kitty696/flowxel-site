// The Worker behind flowxel.com, and behind clients' own domains once their site is live.
// It runs first for every request (wrangler.jsonc: run_worker_first), then hands anything that is a
// static file in this repo to Cloudflare's asset server. Code only answers: the "Connect your domain" page,
// demos built by n8n or Demo Studio (POST /api/demo/build, served from KV at /demo/<slug>/),
// live client sites (POST /api/site/live, served at /site/<slug>/ and on the client's domain),
// the onboarding form tradies fill after paying (/start/<token>, see onboard-api.js),
// the page that rings a business with the AI receptionist demo (/hear/<token>/, see demo-call.js),
// and the video call a visitor from an ad can start with whoever is at the sales desk (/talk/, see live-call.js).
import { handleGet, handlePost, PHONE } from './domain-access.js';
import { handleDemoBuild, serveDemo, authorised } from './demo-api.js';
import { makeLink, handleForm, listAnswers, getAnswers } from './onboard-api.js';
import { handleGoLive, handleSiteLead, fetchSiteLead, saveLead, serveLivePath, serveCustomHost, handleNumbers, handleSiteCopy } from './live-api.js';
import { handleSiteChat, handleChatSwitch } from './site-chat.js';
import { handleGoogleFind } from './google-api.js';
import { handleSiteRead } from './site-read.js';
import { handleOtherList } from './industry.js';
import { makeCallLink, handleCallPage, fetchCallRequest } from './demo-call.js';
import { handleTalk } from './live-call.js';
import { withSafetyHeaders } from './safety-headers.js';

const json = (data, status, extra) => new Response(JSON.stringify(data), {
  status,
  headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }, extra || {}),
});

const guard = (tag, fn, msg) => fn().catch((e) => { console.log(`[${tag}] ` + (e && e.stack ? e.stack : e)); return json({ error: msg }, 500); });

const site = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    // One address for Google and customers: www goes to flowxel.com. Forms and webhooks (POST) are left alone.
    if (url.hostname === 'www.flowxel.com' && (request.method === 'GET' || request.method === 'HEAD')) {
      return Response.redirect(`https://flowxel.com${pathname}${url.search}`, 301);
    }
    // Quote forms on live sites post here, from flowxel.com or the client's domain.
    if (pathname === '/api/site-lead') return guard('site-lead', () => handleSiteLead(request, env, ctx), 'Could not send.');
    if (pathname.startsWith('/api/site-lead/')) return guard('site-lead', () => fetchSiteLead(request, env, pathname.slice(15)), 'Could not load.');
    // The website chatbot, on sites that have it switched on.
    if (pathname === '/api/site-chat') return guard('site-chat', () => handleSiteChat(request, env, ctx, saveLead), 'Could not send.');
    // Shared files (demo CSS and JS, the chat) are the same on every host.
    if (pathname.startsWith('/demo/_/') || pathname === '/chat.js' || pathname === '/count.js') return keepMedia(await env.ASSETS.fetch(request), pathname);
    const own = await serveCustomHost(request, env, url).catch((e) => { console.log('[host] ' + e); return null; });
    if (own) return own;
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
    if (pathname === '/api/demo/build') return guard('demo-build', () => handleDemoBuild(request, env), 'The demo could not be built.');
    if (pathname === '/api/demo/other') return guard('demo-other', () => handleOtherList(request, env, authorised(request, env)), 'The list could not be loaded.');
    if (pathname === '/api/google/find') return guard('google-find', () => handleGoogleFind(request, env), 'Google could not be reached. Build without it or try again.');
    if (pathname === '/api/site/read') return guard('site-read', () => handleSiteRead(request, env, authorised(request, env)), 'Their website could not be read. Build without it or try again.');
    if (pathname === '/api/site/live') return guard('go-live', () => handleGoLive(request, env, authorised(request, env)), 'The site could not be built.');
    if (pathname === '/api/site/chat') return guard('chat-switch', () => handleChatSwitch(request, env, authorised(request, env)), 'The chatbot could not be changed.');
    if (pathname === '/api/site/numbers') return guard('numbers', () => handleNumbers(request, env, authorised(request, env)), 'The numbers could not be loaded.');
    if (pathname.startsWith('/api/site/copy/')) return guard('site-copy', () => handleSiteCopy(request, env, authorised(request, env), pathname.slice(15)), 'The copy could not be made.');
    // Onboarding form (after payment): link for the tradie, their answers back into Demo Studio.
    if (pathname === '/api/onboard/link') return guard('onboard', () => makeLink(request, env, authorised(request, env)), 'The link could not be made.');
    if (pathname === '/api/onboard') return guard('onboard', () => listAnswers(request, env, authorised(request, env)), 'Could not load.');
    let ob = pathname.match(/^\/api\/onboard\/([A-Za-z0-9_-]+)\/answers$/);
    if (ob) return guard('onboard', () => getAnswers(request, env, authorised(request, env), ob[1]), 'Could not load.');
    ob = pathname.match(/^\/api\/onboard\/([A-Za-z0-9_-]+)$/);
    if (ob) return guard('onboard', () => handleForm(request, env, ctx, ob[1]), 'Something went wrong. Please try again.');
    // The AI receptionist demo call: a link for the business, the page's own requests, and n8n collecting a request.
    if (pathname === '/api/demo-call/link') return guard('demo-call', () => makeCallLink(request, env, authorised(request, env)), 'The call link could not be made.');
    if (pathname.startsWith('/api/demo-call/request/')) return guard('demo-call', () => fetchCallRequest(request, env, pathname.slice(23)), 'Could not load.');
    if (pathname.startsWith('/api/demo-call/')) return guard('demo-call', () => handleCallPage(request, env, pathname.slice(15)), 'Something went wrong. Please try again.');
    // Talk to someone now: a video call between a visitor and the sales desk.
    if (pathname === '/api/talk' || pathname.startsWith('/api/talk/')) return guard('talk', () => handleTalk(request, env, pathname.slice(10), authorised(request, env)), 'Something went wrong. Please try again.');
    if (pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    const theirs = pathname.match(/^\/(start|hear)\/[A-Za-z0-9_-]{22}\/?$/);   // pages for one customer, never listed or stored
    if (theirs) {
      const page = await env.ASSETS.fetch(new Request(new URL(`/${theirs[1]}/`, url)));
      const res = new Response(page.body, page);
      res.headers.set('X-Robots-Tag', 'noindex'); res.headers.set('Cache-Control', 'no-store');
      return res;
    }
    // Static files in the repo win (including hand-built demos).
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    if (pathname.startsWith('/demo/')) {
      const res = await serveDemo(request, env, pathname).catch((e) => { console.log('[demo] ' + e); return null; });
      if (res) return res;
    }
    if (pathname.startsWith('/site/')) {
      const res = await serveLivePath(request, env, pathname).catch((e) => { console.log('[site] ' + e); return null; });
      if (res) return res;
    }
    return asset;
  },
};

// Demo photos, film frames and clips are kept by the browser for a day, then re-checked in the background for a week.
// Without this every one of them is asked for again on every visit. Styles and scripts are left alone: they change often.
export function keepMedia(res, pathname) {
  if (!/^\/demo\/_\/(film|img)\/.+\.(webp|jpe?g|png|mp4)$/.test(pathname) || ![200, 206, 304].includes(res.status)) return res;   // 304 too: a re-check's headers replace the stored ones
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  return out;
}

// Every answer goes out with the standard safety headers.
export default {
  fetch: async (request, env, ctx) => withSafetyHeaders(await site.fetch(request, env, ctx), new URL(request.url).hostname),
};
export { LiveCallDesk } from './live-call.js';
