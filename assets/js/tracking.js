// A006 Jerseys — Advanced FB Pixel + CAPI
// Stay tracking, scroll depth, quality score, redirect detection, tiered events

(function () {
  var CONFIG = {
    dedup_window_ms: 30 * 60 * 1000,    // 30-min dedup per event+channel
    redirect_confirm_ms: 2000,          // detect redirect within 2s
    engaged_visit_seconds: 10,          // short visit → ViewContent
    engaged_scroll_pct: 50              // 50% scroll → EngagedView
  };

  // Cookie helpers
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

  // fbclid capture
  (function() {
    var match = document.cookie.match(/_fbc=([^;]+)/);
    if (match) return;
    try {
      var url = new URL(window.location.href);
      var fbclid = url.searchParams.get('fbclid');
      if (fbclid) setCookie('_fbc', 'fb.1.' + Date.now() + '.' + fbclid, 90);
    } catch (e) {}
  })();

  // Generate unique event_id
  function genEventId() {
    return 'ev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // sessionStorage dedup
  function canFire(eventName, channel) {
    var key = 'fb_fired_' + eventName + '_' + (channel || '');
    var last = sessionStorage.getItem(key);
    if (!last) return true;
    return (Date.now() - parseInt(last, 10)) > CONFIG.dedup_window_ms;
  }

  function markFired(eventName, channel) {
    var key = 'fb_fired_' + eventName + '_' + (channel || '');
    sessionStorage.setItem(key, Date.now().toString());
  }

  // Quality score 0–3
  window._stay_sec = 0;
  window._max_scroll = 0;
  window._click_count = 0;

  function getQualityScore() {
    var s = 0;
    if (window._stay_sec >= CONFIG.engaged_visit_seconds) s++;
    if (window._max_scroll >= CONFIG.engaged_scroll_pct) s++;
    if (window._click_count > 1) s++;
    return s;
  }

  // Stay timer
  var _t0 = Date.now();
  setInterval(function() {
    window._stay_sec = Math.floor((Date.now() - _t0) / 1000);
  }, 1000);

  // Scroll depth
  window.addEventListener('scroll', function() {
    var h = document.documentElement;
    var pct = Math.round(h.scrollTop / (h.scrollHeight - h.clientHeight) * 100);
    if (pct > window._max_scroll) window._max_scroll = pct;

    if (pct >= CONFIG.engaged_scroll_pct && !window._scroll_fired) {
      window._scroll_fired = true;
      var eid = genEventId();
      fbq('trackCustom', 'EngagedView', {
        scroll_depth: pct,
        quality_score: getQualityScore(),
        event_id: eid
      });
    }
  }, { passive: true });

  // 10s stay → ViewContent
  setTimeout(function() {
    if (canFire('ViewContent', 'timed')) {
      fbq('track', 'ViewContent', {
        content_name: 'Jersey Landing Page',
        quality_score: getQualityScore(),
        event_id: genEventId()
      });
      markFired('ViewContent', 'timed');
    }
  }, CONFIG.engaged_visit_seconds * 1000);

  // Determine link channel
  function getLinkChannel(href) {
    if (!href) return null;
    var h = href.toLowerCase();
    if (h.indexOf('wa.me') !== -1 || h.indexOf('whatsapp') !== -1) return 'whatsapp';
    if (h.indexOf('discord') !== -1) return 'discord';
    return null;
  }

  // Core: click handler
  document.addEventListener('click', function(e) {
    var el = e.target.closest('a[href], [data-href]');
    if (!el) return;

    var href = el.getAttribute('href') || el.getAttribute('data-href') || '';
    var channel = getLinkChannel(href);
    if (!channel) return;

    var tier = el.getAttribute('data-tier') || 'retail';
    var quality = getQualityScore();
    window._click_count++;

    // Step 1: InitiateCheckout on click (intent)
    if (canFire('InitiateCheckout', channel + tier)) {
      fbq('track', 'InitiateCheckout', {
        content_category: tier,
        content_name: channel,
        quality_score: quality,
        custom_label: quality >= 2 ? 'high_intent' : 'low_intent',
        event_id: genEventId()
      });
      markFired('InitiateCheckout', channel + tier);
    }

    // Step 2: Detect actual redirect via visibilitychange
    var jumped = false;
    function onVisChange() {
      if (document.hidden) jumped = true;
    }
    document.addEventListener('visibilitychange', onVisChange, { once: true });

    setTimeout(function() {
      document.removeEventListener('visibilitychange', onVisChange);

      if (!jumped) {
        // Redirect failed
        fbq('trackCustom', 'RedirectFailed', {
          channel: channel,
          tier: tier,
          event_id: genEventId()
        });
        return;
      }

      // Redirect success → tiered conversion
      var ev = (tier === 'wholesale') ? 'Lead' : 'Contact';
      var val = (tier === 'wholesale') ? 50 : 10;

      if (canFire(ev, channel + tier)) {
        var eventId = genEventId();
        var eventTime = Math.floor(Date.now() / 1000);
        var fbp = getOrCreateFbp();
        var fbc = (document.cookie.match(/_fbc=([^;]+)/) || [])[1];

        fbq('track', ev, {
          content_category: tier,
          content_name: channel,
          quality_score: quality,
          value: val,
          currency: 'USD',
          event_id: eventId
        });
        markFired(ev, channel + tier);

        // CAPI
        var userData = { fbp: fbp, client_user_agent: navigator.userAgent };
        if (fbc) userData.fbc = fbc;

        var payload = JSON.stringify({
          event_name: ev,
          event_id: eventId,
          event_time: eventTime,
          action_source: 'website',
          event_source_url: window.location.href,
          custom_data: {
            content_name: channel + '_' + tier,
            content_category: tier,
            value: val,
            currency: 'USD',
            quality_score: quality
          },
          user_data: userData
        });

        if (navigator.sendBeacon) {
          navigator.sendBeacon('https://mute-sun-1695.wjl-299.workers.dev', payload);
        } else {
          fetch('https://mute-sun-1695.wjl-299.workers.dev', {
            method: 'POST', keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: payload
          }).catch(function() {});
        }
      }

    }, CONFIG.redirect_confirm_ms);

  }, true);

})();
