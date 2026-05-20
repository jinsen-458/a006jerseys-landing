// A006 Jerseys — FB Pixel + CAPI Dual Tracking (Lead event only)
// Pixel base code already loaded in <head>, here only WhatsApp handler

function generateEventId() {
  return 'evt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function getCookie(name) {
  var match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? match[2] : null;
}

// Capture fbclid from URL on first visit
(function() {
  var url = new URL(window.location.href);
  var fbclid = url.searchParams.get('fbclid');
  if (fbclid && !getCookie('_fbc')) {
    var fbc = 'fb.1.' + Date.now() + '.' + fbclid;
    document.cookie = '_fbc=' + encodeURIComponent(fbc) + ';path=/;max-age=7776000';
  }
})();

document.addEventListener('click', function(e) {
  var link = e.target.closest('a[href*="wa.me"]');
  if (!link) return;

  var eventId = generateEventId();
  var fbp = getCookie('_fbp') || '';
  var fbc = getCookie('_fbc') || '';

  // Browser Pixel
  fbq('track', 'Lead', {}, {
    eventID: eventId
  });

  // CAPI via Beacon (survives navigation)
  var payload = JSON.stringify({
    event_name: 'Lead',
    event_id: eventId,
    event_time: Math.floor(Date.now() / 1000),
    action_source: 'website',
    event_source_url: window.location.href,
    user_data: {
      fbp: fbp,
      fbc: fbc,
      client_user_agent: navigator.userAgent
    }
  });

  if (navigator.sendBeacon) {
    navigator.sendBeacon('https://mute-sun-1695.wjl-299.workers.dev', payload);
  } else {
    fetch('https://mute-sun-1695.wjl-299.workers.dev', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload
    }).catch(function() {});
  }
});
