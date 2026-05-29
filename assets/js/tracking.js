// ============================================================
// A006 Jerseys — Frontend Pixel + CAPI  v2
// ============================================================

(function () {
  var PIXEL_ID = '1249820750329710';
  var CAPI_URL = 'https://mute-sun-1695.wjl-299.workers.dev';
  var DEDUP_WINDOW = 30 * 60 * 1000;

  // FB in-app browser detection
  var IS_FB_BROWSER = /FBAN|FBAV|FB_IAB|FBIOS|FB4A/.test(navigator.userAgent);

  // ── fbq 安全代理（防止像素未加载时报错）────────────────────
  function safeTrack(method, name, params, opts) {
    if (typeof fbq !== 'function') return;
    try { fbq(method, name, params || {}, opts || {}); } catch (e) {}
  }

  // ============================================================
  // Cookie Helpers
  // ============================================================
  function setCookie(name, val, days) {
    document.cookie = name + '=' + encodeURIComponent(val)
      + ';path=/;max-age=' + (days * 86400) + ';SameSite=Lax';
  }

  function getCookie(name) {
    var m = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
    return m ? decodeURIComponent(m[2]) : null;
  }

  // fbp：格式 fb.1.<unix_ms>.<纯数字随机>  ← 修复：随机部分改为纯数字
  function getOrCreateFbp() {
    var v = getCookie('_fbp');
    if (v) return v;
    var fbp = 'fb.1.' + Date.now() + '.' + Math.floor(Math.random() * 1e10);
    setCookie('_fbp', fbp, 365);
    return fbp;
  }

  // fbc：从 URL fbclid 参数写入
  (function () {
    if (getCookie('_fbc')) return;
    try {
      var fbclid = new URL(window.location.href).searchParams.get('fbclid');
      if (fbclid) setCookie('_fbc', 'fb.1.' + Date.now() + '.' + fbclid, 90);
    } catch (e) {}
  })();

  // ============================================================
  // Event ID 生成
  // ============================================================
  function genEid() {
    return 'ev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // ============================================================
  // Pixel Fire（标准事件 / 自定义事件分开）
  // ============================================================
  function firePixel(eventName, params, eventId, isCustom) {
    var opts = eventId ? { eventID: eventId } : {};
    safeTrack(isCustom ? 'trackCustom' : 'track', eventName, params || {}, opts);
  }

  // ============================================================
  // CAPI Fire
  // 修复：sendBeacon 用 Blob 设 Content-Type application/json
  // ============================================================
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

    var blob = new Blob([payload], { type: 'application/json' }); // ← 修复点①

    if (navigator.sendBeacon && navigator.sendBeacon(CAPI_URL, blob)) return;

    // sendBeacon 失败时 fallback fetch
    fetch(CAPI_URL, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: payload
    }).catch(function () {});
  }

  // ============================================================
  // Dual Fire（像素 + CAPI 同一 event_id）
  // ============================================================
  function trackDual(eventName, pixelParams, capiExtra, isCustom) {
    var eid = genEid();
    firePixel(eventName, pixelParams, eid, isCustom || false);
    fireCAPI(eventName, eid, capiExtra);
  }

  // ============================================================
  // Session Dedup（sessionStorage，标签页级别）
  // ============================================================
  function canFire(key) {
    var last = sessionStorage.getItem('fb_' + key);
    return !last || (Date.now() - parseInt(last, 10)) > DEDUP_WINDOW;
  }
  function markFired(key) {
    sessionStorage.setItem('fb_' + key, Date.now().toString());
  }

  // ============================================================
  // Session ID（页面级唯一，用于 Webhook 对接）
  // ============================================================
  window._sid = window._sid
    || ('sid_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9));

  // 把 fbp + fbc + tier 存到 Worker KV，供 Webhook 日后使用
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

  // WA 链接注入 SID（预填消息带标记，Webhook 日后反查）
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

  // ============================================================
  // 行为质量追踪
  // ============================================================
  window._stay_sec   = 0;
  window._max_scroll = 0;
  window._click_count = 0;
  var _t0 = Date.now();

  setInterval(function () {
    window._stay_sec = Math.floor((Date.now() - _t0) / 1000);
  }, 1000);

  // 滚动深度：修复① 使用 window.scrollY（移动端兼容）
  window.addEventListener('scroll', function () {
    var scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;
    var pct = Math.min(100, Math.round(window.scrollY / scrollable * 100)); // ← 修复点⑥
    if (pct > window._max_scroll) window._max_scroll = pct;

    if (pct >= 50 && !window._scroll_fired) {
      window._scroll_fired = true;
      // 修复②：EngagedView 双发（像素用 trackCustom）
      trackDual('EngagedView',
        { scroll_depth: pct, quality_score: qualityScore() },
        { scroll_depth: pct, quality_score: qualityScore() },
        true  // isCustom = true ← 修复点④
      );
    }
  }, { passive: true });

  // 停留 10 秒：ViewContent 双发
  setTimeout(function () {
    if (!canFire('timed_view')) return;
    // 修复③：ViewContent 也走 trackDual
    trackDual('ViewContent',
      { content_name: 'Jersey Landing Page', quality_score: qualityScore() },
      { content_name: 'Jersey_Landing', quality_score: qualityScore() }
    );
    markFired('timed_view');
  }, 10000);

  function qualityScore() {
    var s = 0;
    if (window._stay_sec   >= 10) s++;
    if (window._max_scroll >= 50) s++;
    if (window._click_count > 1)  s++;   // 注意：先读 score 再 ++，见点击处理
    return s;
  }

  // ============================================================
  // 点击处理
  // ============================================================
  document.addEventListener('click', function (e) {
    var el = e.target.closest('a[href], [data-href]');
    if (!el) return;

    var href    = el.getAttribute('href') || el.getAttribute('data-href') || '';
    var channel = href.indexOf('wa.me') > -1 || href.indexOf('whatsapp') > -1
                    ? 'whatsapp'
                    : href.indexOf('discord') > -1 ? 'discord' : null;
    if (!channel) return;

    var tier    = el.getAttribute('data-tier') || 'retail';
    var quality = qualityScore(); // ← 修复点⑧：先取 score
    window._click_count++;        // ← 再 ++，不影响本次 score

    // ── 存 Session（Webhook 日后用）──────────────────────────
    saveSession(tier);

    // ── WA 链接注入 SID ──────────────────────────────────────
    if (channel === 'whatsapp') {
      var newHref = injectSid(href, tier);
      if (newHref !== href) el.setAttribute('href', newHref);
    }

    // ── InitiateCheckout 双发（意图信号）── 修复点③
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

    // ── 跳转检测：FB内嵌浏览器用延时，普通浏览器用visibilitychange ──
    if (IS_FB_BROWSER) {
      setTimeout(function () {
        var ev  = tier === 'wholesale' ? 'Lead' : 'Contact';
        var val = tier === 'wholesale' ? 50 : 10;
        var key = ev + '_' + channel + tier;

        if (!canFire(key)) return;

        trackDual(ev,
          { content_category: tier, content_name: channel,
            quality_score: quality, value: val, currency: 'USD' },
          { content_category: tier, content_name: channel + '_' + tier,
            quality_score: quality, value: val, currency: 'USD' }
        );
        markFired(key);
      }, 3000);
    } else {
      var jumped = false;
      function onVis() { if (document.hidden) jumped = true; }
      document.addEventListener('visibilitychange', onVis, { once: true });

      setTimeout(function () {
        document.removeEventListener('visibilitychange', onVis);

        if (!jumped) {
          firePixel('RedirectFailed',
            { channel: channel, tier: tier },
            genEid(),
            true
          );
          return;
        }

        var ev  = tier === 'wholesale' ? 'Lead' : 'Contact';
        var val = tier === 'wholesale' ? 50 : 10;
        var key = ev + '_' + channel + tier;

        if (!canFire(key)) return;

        trackDual(ev,
          { content_category: tier, content_name: channel,
            quality_score: quality, value: val, currency: 'USD' },
          { content_category: tier, content_name: channel + '_' + tier,
            quality_score: quality, value: val, currency: 'USD' }
        );
        markFired(key);

      }, 2000);
    }

  }, true);

})();
