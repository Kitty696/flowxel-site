// Visit counting (visits.js) is loaded from here, because every public page already has this file.
(function (d) { var s = d.createElement('script'); s.async = true; s.src = '/visits.js'; d.head.appendChild(s); })(document);

// ChatGPT ads measurement (OpenAI pixel) for flowxel.com's own pages. Never add this to demos or clients' sites.
// It tells OpenAI that a visitor from an ad viewed a page or asked for a demo. No names, phone numbers or form answers are sent from here.
// Guide: https://developers.openai.com/ads/measurement-pixel
(function (w, d) {
  var PIXEL_ID = 'UE9MheAvR2AuU3a6CFyPnw';   // From OpenAI Ads Manager > Conversions. It is public, not a password. Empty means nothing loads.
  if (!PIXEL_ID || !/^(www\.)?flowxel\.com$/.test(location.hostname)) return;
  // The ads run in Australia only. Visitors elsewhere are left out, because places such as the UK need consent before a cookie is set.
  var zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  if (zone.indexOf('Australia/') !== 0) return;

  var q = w.oaiq = w.oaiq || function () { q.q.push(arguments); };
  q.q = q.q || [];
  var js = d.createElement('script');
  js.async = true; js.src = 'https://bzrcdn.openai.com/sdk/oaiq.min.js';
  d.head.appendChild(js);

  w.oaiq('init', { pixelId: PIXEL_ID });
  w.oaiq('measure', 'page_viewed', { type: 'contents', contents: [{ id: location.pathname, name: d.title, content_type: 'page' }] });
})(window, document);
