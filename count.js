// Customers' live sites with visit counting on: tells our Umami when someone taps the phone number or sends the quote form.
// It never holds up the call or the form, and does nothing if Umami didn't load. No names, numbers or form answers are sent.
(function () {
  function say(what) { try { window.umami && window.umami.track(what); } catch (e) { /* counting is never worth an error */ } }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href^="tel:"]')) say('Phone tap'); }, true);
  var form = document.querySelector('form.qf');
  if (form && window.MutationObserver) {
    var seen = new MutationObserver(function () { if (form.classList.contains('sent')) { seen.disconnect(); say('Quote request'); } });
    seen.observe(form, { attributes: true, attributeFilter: ['class'] });
  }
})();
