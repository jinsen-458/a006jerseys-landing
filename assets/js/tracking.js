!function(f,b,e,v,n,t,s){
if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];
t=b.createElement(e);t.async=!0;
t.src=v;
s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s);
}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');

fbq('init', '1796761468352078');
fbq('track', 'PageView');

// Cookie helper
function getCookie(name) {
  var match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? match[2] : null;
}

// WhatsApp click listener
document.addEventListener('click', function(e) {
  var link = e.target.closest('a');
  if (link && link.href.indexOf('wa.me') > -1) {
    e.preventDefault();

    var eventId = 'event_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
    var fbp = getCookie('_fbp') || '';
    var fbc = getCookie('_fbc') || '';

    // Browser event
    fbq('track', 'Lead', {
      content_name: 'WhatsApp Click'
    }, {
      eventID: eventId
    });

    // CAPI
    fetch('https://mute-sun-1695.wjl-299.workers.dev', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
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
      })
    }).catch(function() {});

    // Open WhatsApp after tracking
    setTimeout(function() {
      window.open(link.href, '_blank');
    }, 150);
  }
});
