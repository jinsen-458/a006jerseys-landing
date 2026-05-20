// A006 Jerseys — Meta Pixel + CAPI Dual Tracking (ViewContent event only)
// Pixel base code already loaded in <head>

function generateEventId() {
  return 'evt_' + crypto.randomUUID();
}

function setCookie(name, value, days) {
  var maxAge = days * 86400;
  document.cookie = name + '=' + encodeURIComponent(value) + ';path=/;max-age=' + maxAge + ';SameSite=Lax';
}

function getOrCreateFbp() {
  var match = document.cookie.match(/_fbp=([^;]+)/);
  if (match) return match[1];
  var fbp = 'fb.1.' + Date.now() + '.' + Math.random().toString(36).substr(2, 9);
  setCookie('_fbp', fbp, 365);
  return fbp;
}

// Capture fbclid from URL → _fbc cookie (90 days)
(function() {
  var match = document.cookie.match(/_fbc=([^;]+)/);
  if (match) return;
  try {
    var url = new URL(window.location.href);
    var fbclid = url.searchParams.get('fbclid');
    if (fbclid) {
      setCookie('_fbc', 'fb.1.' + Date.now() + '.' + fbclid, 90);
    }
  } catch (e) {}
})();

// Shared handler
function trackContact(channel) {
  var eventId = generateEventId();
  var eventTime = Math.floor(Date.now() / 1000);
  var fbp = getOrCreateFbp();
  var fbc = (document.cookie.match(/_fbc=([^;]+)/) || [])[1];

  // Browser Pixel
  fbq('track', 'ViewContent', {
    content_name: channel + '_float',
    content_category: 'chat'
  }, {
    eventID: eventId
  });

  // CAPI
  var userData = {
    fbp: fbp,
    fbc: fbc,
    client_user_agent: navigator.userAgent
  };

  var payload = JSON.stringify({
    event_name: 'ViewContent',
    event_id: eventId,
    event_time: eventTime,
    action_source: 'website',
    event_source_url: window.location.href,
    custom_data: {
      content_name: channel + '_float',
      content_category: 'chat'
    },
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
}

// WhatsApp — contact event
document.addEventListener('click', function(e) {
  var link = e.target.closest('a[href*="wa.me"]');
  if (!link) return;
  trackContact('whatsapp');
});

// Discord — contact event
document.addEventListener('click', function(e) {
  var link = e.target.closest('a[href*="discord.gg"]');
  if (!link) return;
  trackContact('discord');
});
