// ============================================================
// A006 Jerseys — Frontend Pixel + CAPI  v3
// 修复：移除 blur 监听（移动端误触发虚报来源）
// ============================================================

(function () {
  var PIXEL_ID = '1249820750329710';
  var CAPI_URL = 'https://mute-sun-1695.wjl-299.workers.dev';
  var DEDUP_WINDOW = 30 * 60 * 1000;

  var IS_FB_BROWSER = /FBAN|FBAV|FB_IAB|FBIOS|FB4A/.test(navigator.userAgent);

  function safeTrack(method, name, params, opts) {
    if (typeof fbq !== 'function') return;
    try { fbq(method, name, params || {}, opts || {}); } catch (e) {}
  }

  // ── Cookie Helpers ──────────────────────────────────────────
  function setCookie(name, val, days) {
    document.cookie = name + '=' + encodeURIComponent(val)
      + ';path=/;max-age=' + (days * 86400) + ';SameSite=Lax';
  }

  function getCookie(name) {
    var m = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
    return m ? decodeURIComponent(m[2]) : null;
  }

  function getOrCreateFbp() {
    var v = getCookie('_fbp');
    if (v) return v;
    var fbp = 'fb.1.' + Date.now() + '.' + Math.floor(Math.random() * 1e10);
    setCookie('_fbp', fbp, 365);
    return fbp;
  }

  (function () {
    if (getCookie('_fbc')) return;
    try {
      var fbclid = new URL(window.location.href).searchParams.get('fbclid');
      if (fbclid) setCookie('_fbc', 'fb.1.' + Date.now() + '.' + fbclid, 90);
    } catch (e) {}
  })();

  // ── Event ID ────────────────────────────────────────────────
  function genEid() {
    return 'ev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // ── Pixel Fire ──────────────────────────────────────────────
  function firePixel(eventName, params, eventId, isCustom) {
    var opts = eventId ? { eventID: eventId } : {};
    safeTrack(isCustom ? 'trackCustom' : 'track', eventName, params || {}, opts);
  }

  // ── CAPI Fire ───────────────────────────────────────────────
  function fireCAPI(eventName, eventId, customData) {
    var fbp = getOrCreateFbp();
    var fbc = getCookie('_fbc');
    var userData = { fbp: fbp, client_user_agent: navigator.userAgent };
    if (fbc) userData.fbc = fbc;

    var payload = JSON.stringify({
      event_name:       eventName,
      event_id:         eventId,
      event_time:       Math.floor(Date.now() / 1000),
      action_source:    'website',
      event_source_url: window.location.href,
      user_data:        userData,
      custom_data:      customData || undefined
    });

    var blob = new Blob([payload], { type: 'application/json' });
    if (navigator.sendBeacon && navigator.sendBeacon(CAPI_URL, blob)) return;
    fetch(CAPI_URL, {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: payload
    }).catch(function () {});
  }

  // ── Dual Fire ───────────────────────────────────────────────
  function trackDual(eventName, pixelParams, capiExtra, isCustom) {
    var eid = genEid();
    firePixel(eventName, pixelParams, eid, isCustom || false);
    fireCAPI(eventName, eid, capiExtra);
  }

  // ── Session Dedup ───────────────────────────────────────────
  function canFire(key) {
    var last = sessionStorage.getItem('fb_' + key);
    return !last || (Date.now() - parseInt(last, 10)) > DEDUP_WINDOW;
  }
  function markFired(key) {
    sessionStorage.setItem('fb_' + key, Date.now().toString());
  }

  // ── Session ID ──────────────────────────────────────────────
  window._sid = window._sid
    || ('sid_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9));

  function saveSession(tier) {
    try {
      var blob = new Blob([JSON.stringify({
        session_id:       window._sid,
        fbp:              getOrCreateFbp(),
        fbc:              getCookie('_fbc'),
        tier:             tier,
        event_source_url: window.location.href
      })], { type: 'application/json' });
      navigator.sendBeacon(CAPI_URL + '/session', blob);
    } catch (e) {}
  }

  function injectSid(href, tier) {
    try {
      var u = new URL(href);
      if (!u.hostname.includes('wa.me') && !u.hostname.includes('whatsapp')) return href;
      var greeting = tier === 'wholesale'
        ? 'Hi, I\'m interested in wholesale bulk orders.'
        : 'Hi, I\'d like to know more about dropshipping.';
      u.searchParams.set('text', greeting + ' [SID:' + window._sid + ']');
      return u.toString();
    } catch (e) { return href; }
  }

  // ── 行为质量追踪 ────────────────────────────────────────────
  window._stay_sec    = 0;
  window._max_scroll  = 0;
  window._click_count = 0;
  var _t0 = Date.now();

  setInterval(function () {
    window._stay_sec = Math.floor((Date.now() - _t0) / 1000);
  }, 1000);

  window.addEventListener('scroll', function () {
    var scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;
    var pct = Math.min(100, Math.round(window.scrollY / scrollable * 100));
    if (pct > window._max_scroll) window._max_scroll = pct;

    if (pct >= 50 && !window._scroll_fired) {
      window._scroll_fired = true;
      trackDual('EngagedView',
        { scroll_depth: pct, quality_score: qualityScore() },
        { scroll_depth: pct, quality_score: qualityScore() },
        true
      );
    }
  }, { passive: true });

  setTimeout(function () {
    if (!canFire('timed_view')) return;
    trackDual('ViewContent',
      { content_name: 'Jersey Landing Page', quality_score: qualityScore() },
      { content_name: 'Jersey_Landing',      quality_score: qualityScore() }
    );
    markFired('timed_view');
  }, 10000);

  function qualityScore() {
    var s = 0;
    if (window._stay_sec   >= 10) s++;
    if (window._max_scroll >= 50) s++;
    if (window._click_count > 1)  s++;
    return s;
  }

  // ── 点击处理 ────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    var el = e.target.closest('a[href], [data-href]');
    if (!el) return;

    var href    = el.getAttribute('href') || el.getAttribute('data-href') || '';
    var channel = href.indexOf('wa.me') > -1 || href.indexOf('whatsapp') > -1
                    ? 'whatsapp'
                    : href.indexOf('discord') > -1 ? 'discord' : null;
    if (!channel) return;

    var tier    = el.getAttribute('data-tier') || 'retail';
    var quality = qualityScore();
    window._click_count++;

    saveSession(tier);

    if (channel === 'whatsapp') {
      var newHref = injectSid(href, tier);
      if (newHref !== href) el.setAttribute('href', newHref);
    }

    if (canFire('intent_' + channel + tier)) {
      trackDual('InitiateCheckout',
        { content_category: tier, content_name: channel,
          quality_score: quality,
          custom_label: quality >= 2 ? 'high_intent' : 'low_intent' },
        { content_category: tier, content_name: channel + '_' + tier,
          quality_score: quality }
      );
      markFired('intent_' + channel + tier);
    }

    // ── 跳转检测 ─────────────────────────────────────────────
    var jumped   = false;
    var fireOnce = false;

    function onLeave() { jumped = true; }

    function fireConversion() {
      if (fireOnce) return;
      fireOnce = true;

      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', onLeave);

      if (!jumped) {
        firePixel('RedirectFailed',
          { channel: channel, tier: tier },
          genEid(), true
        );
        return;
      }

      var ev  = tier === 'wholesale' ? 'Lead' : 'Contact';
      var val = tier === 'wholesale' ? 50     : 10;
      var key = ev + '_' + channel + tier;

      if (!canFire(key)) return;

      trackDual(ev,
        { content_category: tier, content_name: channel,
          quality_score: quality, value: val, currency: 'USD' },
        { content_category: tier, content_name: channel + '_' + tier,
          quality_score: quality, value: val, currency: 'USD' }
      );
      markFired(key);
    }

    function onVisChange() {
      if (document.hidden) onLeave();
    }

    document.addEventListener('visibilitychange', onVisChange, false);
    window.addEventListener('pagehide', onLeave, { once: true });

    var delay = IS_FB_BROWSER ? 3500 : 2000;
    setTimeout(fireConversion, delay);

  }, true);

})();
