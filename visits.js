// Counts visits to flowxel.com with PostHog: pages viewed, where visitors came from, and which links and buttons are pressed.
// No cookies and nothing kept on the visitor's device. Nothing typed or chosen in a form is sent, and visits are never recorded as video.
// For Flowxel's own pages only. Never add it to demos, customers' sites, Demo Studio, or the payment and details pages.
// Settings: https://posthog.com/docs/libraries/js/config
(function () {
  if (!/(^|\.)flowxel\.com$/.test(location.hostname)) return;   // Only the real site, so previews and tests are not counted.
  var KEY = 'phc_nfHKfGUCK8vAqsLaLvffAkAKbNiCqJJZp64Tdp5NvG6c';   // Public by design, not a password. From PostHog > Project settings.

  // PostHog's own loading code, copied from their setup page. Leave as it is.
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  // Addresses keep only advertising tags. Anything else after the "?" is dropped before sending.
  function clean(url) {
    var cut = url.split('#')[0].indexOf('?');
    if (cut < 0) return url;
    var end = url.indexOf('#'), hash = end < 0 ? '' : url.slice(end);
    var keep = url.slice(cut + 1, end < 0 ? undefined : end).split('&').filter(function (part) {
      return /^(utm_[a-z]+|gclid|gbraid|wbraid|gad_source|msclkid|fbclid)=/.test(part);
    });
    return url.slice(0, cut) + (keep.length ? '?' + keep.join('&') : '') + hash;
  }

  // PostHog also tucks the page address inside nested fields, so look all the way down.
  function cleanAll(o) {
    Object.keys(o || {}).forEach(function (k) {
      if (typeof o[k] === 'string') { if (o[k].indexOf(location.origin) === 0) o[k] = clean(o[k]); }
      else if (o[k] && typeof o[k] === 'object') cleanAll(o[k]);
    });
  }

  window.posthog.init(KEY, {
    api_host: 'https://us.i.posthog.com',
    defaults: '2026-08-30',
    cookieless_mode: 'always',            // Needs "Cookieless tracking" switched on in PostHog, or the visits are thrown away.
    person_profiles: 'never',
    disable_session_recording: true,
    disable_surveys: true,
    advanced_disable_flags: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    rageclick: false,
    capture_performance: false,
    autocapture: {
      dom_event_allowlist: ['click'],
      element_allowlist: ['a', 'button'],
      css_selector_ignorelist: ['.ph-no-capture', '.ph-no-autocapture', '[data-ph-no-autocapture]', 'form', '.fxc']
    },
    before_send: function (event) {
      if (!event) return event;
      cleanAll(event.properties);
      return event;
    }
  });
})();
