// A006 Jerseys — FB Pixel + CAPI Dual Tracking (Lead event only)
// Pixel base code already loaded in <head>, here only WhatsApp handler

function generateEventId() {
  return 'evt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function getCookie(name) {
  var match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? match[2] : null;
}

function setCookie(name, value, days) {
  var maxAge = days * 86400;
  document.cookie = name + '=' + encodeURIComponent(value) + ';path=/;max-age=' + maxAge + ';SameSite=Lax';
}

// Ensure _fbp always exists (FB Pixel sets it, but race condition possible on first visit)
function getOrCreateFbp() {
  var fbp = getCookie('_fbp');
  if (fbp) return fbp;
  fbp = 'fb.1.' + Date.now() + '.' + Math.random().toString(36).substr(2, 9);
  setCookie('_fbp', fbp, 365);
  return fbp;
}

// Capture fbclid from URL on first visit → _fbc cookie (90 days)
(function() {
  var fbc = getCookie('_fbc');
  if (fbc) return;
  try {
    var url = new URL(window.location.href);
    var fbclid = url.searchParams.get('fbclid');
    if (fbclid) {
      fbc = 'fb.1.' + Date.now() + '.' + fbclid;
      setCookie('_fbc', fbc, 90);
    }
  } catch (e) {}
})();

document.addEventListener('click', function(e) {
  var link = e.target.closest('a[href*="wa.me"]');
  if (!link) return;

  var eventId = generateEventId();
  var eventTime = Math.floor(Date.now() / 1000);
  var fbp = getOrCreateFbp();
  var fbc = getCookie('_fbc');

  // Browser Pixel
  fbq('track', 'Lead', {}, {
    eventID: eventId
  });

  // CAPI via Beacon (survives navigation)
  var userData = {
    fbp: fbp,
    client_user_agent: navigator.userAgent
  };
  if (fbc) {
    userData.fbc = fbc;
  }

  var payload = JSON.stringify({
    event_name: 'Lead',
    event_id: eventId,
    event_time: eventTime,
    action_source: 'website',
    event_source_url: window.location.href,
    user_data: userData
  });

  if (navigator.sendBeacon) {
    navigator.sendBeacon('https://mute-sun-1695.wjl-299.workers.dev', payload);
  } else {
    fetch('https://mute-sun-1695.wjl-299.workers.dev', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: payload
    }).catch(function() {});
  }
});
