(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var PRODUCTION_HOST = 'cgpa-calculator.rajchandra.me';
  var GA_ID = 'G-65WDQ61WWG';
  var GA_DISABLE_KEY = 'ga-disable-' + GA_ID;
  var MIXPANEL_TOKEN = '7ff5ca7b4aa0bef4db830b057c9076a2';
  var MIXPANEL_SRC = 'https://cdn4.mxpnl.com/libs/mixpanel-2-latest.min.js';
  var MAX_GA4_PARAMS = 25;
  var MAX_ITEMS = 20;
  var scriptInjected = false;
  var fallbackTimer = null;

  function readSearchParam(key) {
    try {
      var search = window.location && window.location.search ? window.location.search : '';
      if (!search) return '';
      if (typeof URLSearchParams === 'function') {
        return new URLSearchParams(search).get(key) || '';
      }
      var match = search.match(new RegExp('[?&]' + key + '=([^&]*)'));
      return match ? decodeURIComponent(match[1]) : '';
    } catch (err) {
      return '';
    }
  }

  function hasSearchParam(key) {
    try {
      var search = window.location && window.location.search ? window.location.search : '';
      if (!search) return false;
      if (typeof URLSearchParams === 'function') {
        return new URLSearchParams(search).has(key);
      }
      return new RegExp('[?&]' + key + '(?:=|&|$)').test(search);
    } catch (err) {
      return false;
    }
  }

  function isAgentOrOptOutSession() {
    if (hasSearchParam('agent_bypass')) return true;
    try {
      return /(?:^|;\s*)rc_analytics_optout=1(?:;|$)/.test(document.cookie || '');
    } catch (err) {
      return false;
    }
  }

  function isWebdriverSession() {
    try {
      return Boolean(window.navigator && window.navigator.webdriver === true);
    } catch (err) {
      return false;
    }
  }

  function isNonProductionHost() {
    try {
      var host = window.location && window.location.hostname ? String(window.location.hostname) : '';
      return host !== '' && host !== PRODUCTION_HOST;
    } catch (err) {
      return false;
    }
  }

  function isGaDebugEnabled() {
    return (
      isNonProductionHost() &&
      !isWebdriverSession() &&
      !isAgentOrOptOutSession() &&
      readSearchParam('ga_debug') === '1'
    );
  }

  function isMixpanelSuppressed() {
    if (window.__cgpaRedirecting === true) return true;
    if (isWebdriverSession()) return true;
    if (isAgentOrOptOutSession()) return true;
    if (isNonProductionHost()) return true;
    if (window.__cgpaAnalyticsCtx && window.__cgpaAnalyticsCtx.suppressed === true) return true;
    return false;
  }

  function isGaSuppressed() {
    if (window.__cgpaRedirecting === true) return true;
    if (window[GA_DISABLE_KEY] === true) return true;
    if (isWebdriverSession()) return true;
    if (isAgentOrOptOutSession()) return true;
    if (isNonProductionHost() && !isGaDebugEnabled()) return true;
    if (window.__cgpaAnalyticsCtx && window.__cgpaAnalyticsCtx.suppressed === true) return true;
    return false;
  }

  if (isGaSuppressed()) {
    window[GA_DISABLE_KEY] = true;
  }

  function injectMixpanelScript() {
    if (scriptInjected || isMixpanelSuppressed()) return;
    scriptInjected = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }

    var b = document.createElement('script');
    b.type = 'text/javascript';
    b.async = true;
    b.fetchPriority = 'low';
    b.src = MIXPANEL_SRC;

    var d = document.getElementsByTagName('script')[0];
    if (d && d.parentNode) {
      d.parentNode.insertBefore(b, d);
    } else if (document.head) {
      document.head.appendChild(b);
    } else if (document.documentElement) {
      document.documentElement.appendChild(b);
    }
  }

  function scheduleMixpanelLoad() {
    if (scriptInjected || isMixpanelSuppressed()) return;
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(injectMixpanelScript, { timeout: 1200 });
      fallbackTimer = window.setTimeout(injectMixpanelScript, 1200);
    } else {
      injectMixpanelScript();
    }
  }

  // Mixpanel loader stub (token 7ff5ca7b4aa0bef4db830b057c9076a2) — dual-write preserved on prod only
  if (!isMixpanelSuppressed()) {
    (function (c, a) {
      if (!a.__SV) {
        var b = window;
        try {
          var d, m, j, k = b.location, f = k.hash;
          d = function (str, key) {
            return (m = str.match(new RegExp(key + '=([^&]*)'))) ? m[1] : null;
          };
          if (f && d(f, 'state')) {
            j = JSON.parse(decodeURIComponent(d(f, 'state')));
            if (j.action === 'mpeditor') {
              b.sessionStorage.setItem('_mpcehash', f);
              history.replaceState(j.desiredHash || '', c.title, k.pathname + k.search);
            }
          }
        } catch (err) {
          // Ignore hash parsing errors
        }
        var l, h;
        window.mixpanel = a;
        a._i = [];
        a.init = function (token, cfg, name) {
          function bindMethod(target, methodPath) {
            var parts = methodPath.split('.');
            if (parts.length === 2) {
              target = target[parts[0]];
              methodPath = parts[1];
            }
            target[methodPath] = function () {
              target.push([methodPath].concat(Array.prototype.slice.call(arguments, 0)));
            };
          }
          var instance = a;
          if (typeof name !== 'undefined') {
            instance = a[name] = [];
          } else {
            name = 'mixpanel';
          }
          instance.people = instance.people || [];
          instance.toString = function (includeSub) {
            var str = 'mixpanel';
            if (name !== 'mixpanel') str += '.' + name;
            if (!includeSub) str += ' (stub)';
            return str;
          };
          instance.people.toString = function () {
            return instance.toString(1) + '.people (stub)';
          };
          l = 'disable time_event track track_pageview track_links track_forms track_with_groups add_group set_group remove_group register register_once alias unregister identify name_tag set_config reset opt_in_tracking opt_out_tracking has_opted_in_tracking has_opted_out_tracking clear_opt_in_out_tracking people.set people.set_once people.unset people.increment people.append people.union people.track_charge people.clear_charges people.delete_user people.remove'.split(' ');
          for (h = 0; h < l.length; h++) bindMethod(instance, l[h]);
          var groupMethods = 'set set_once union unset remove delete'.split(' ');
          instance.get_group = function () {
            function bindGroup(method) {
              grp[method] = function () {
                grp._q.push([groupCall, [method].concat(Array.prototype.slice.call(arguments, 0))]);
              };
            }
            var grp = { _q: [] };
            var groupCall = ['get_group'].concat(Array.prototype.slice.call(arguments, 0));
            for (var i = 0; i < groupMethods.length; i++) bindGroup(groupMethods[i]);
            return grp;
          };
          a._i.push([token, cfg, name]);
        };
        a.__SV = 1.2;

        if (c.readyState === 'complete') {
          scheduleMixpanelLoad();
        } else {
          b.addEventListener('load', scheduleMixpanelLoad, { once: true });
        }
      }
    })(document, window.mixpanel || []);

    if (window.mixpanel && typeof window.mixpanel.init === 'function') {
      window.mixpanel.init(MIXPANEL_TOKEN);
    }
  }

  var BEACON_EVENTS = {
    promo_clicked: true,
    select_promotion: true,
    funnel_sidebar_clicked: true,
    funnel_game_clicked: true,
    header_games_clicked: true,
    result_game_clicked: true,
    legacy_games_clicked: true,
    contribute_clicked: true,
    discussions_clicked: true,
    announcement_clicked: true,
    ui_version_switched: true,
    next_step_clicked: true,
    tool_nav_clicked: true,
    outbound_link_clicked: true,
    sitemap_link_clicked: true,
    brand_link_clicked: true,
  };

  function toSnakeCase(raw, maxLen) {
    var str = String(raw || '')
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (maxLen && str.length > maxLen) {
      str = str.slice(0, maxLen).replace(/_+$/g, '');
    }
    return str;
  }

  function toGa4EventName(rawName) {
    var name = toSnakeCase(rawName, 40);
    if (!name) return '';
    if (!/^[a-z]/.test(name)) {
      name = ('e_' + name).slice(0, 40);
    }
    if (name === 'page_view') {
      return 'calculator_view';
    }
    return name;
  }

  function sanitizePrimitive(val) {
    if (typeof val === 'string') {
      var trimmed = val.trim();
      if (trimmed.length > 100) trimmed = trimmed.slice(0, 100);
      return trimmed;
    }
    if (typeof val === 'number') {
      return Number.isFinite(val) ? val : undefined;
    }
    if (typeof val === 'boolean') {
      return val;
    }
    return undefined;
  }

  function sanitizeItemsArray(rawItems) {
    if (!Array.isArray(rawItems)) return [];
    var sanitized = [];
    var limit = Math.min(rawItems.length, MAX_ITEMS);
    for (var i = 0; i < limit; i++) {
      var item = rawItems[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      var cleanItem = {};
      var itemKeys = Object.keys(item);
      for (var j = 0; j < itemKeys.length; j++) {
        var key = toSnakeCase(itemKeys[j], 40);
        if (!key) continue;
        var cleanVal = sanitizePrimitive(item[itemKeys[j]]);
        if (cleanVal !== undefined) {
          cleanItem[key] = cleanVal;
        }
      }
      if (Object.keys(cleanItem).length > 0) {
        sanitized.push(cleanItem);
      }
    }
    return sanitized;
  }

  function sanitizeGa4Params(rawProps, gaEventName) {
    var out = {};
    var paramCount = 0;
    if (rawProps && typeof rawProps === 'object') {
      var keys = Object.keys(rawProps);
      for (var i = 0; i < keys.length; i++) {
        if (paramCount >= MAX_GA4_PARAMS) break;
        var rawKey = keys[i];
        if (gaEventName === 'calculator_view' && rawKey === 'referrer') {
          continue;
        }
        var key = toSnakeCase(rawKey, 40);
        if (!key || Object.prototype.hasOwnProperty.call(out, key)) continue;
        var val = rawProps[rawKey];
        if (key === 'items' && Array.isArray(val)) {
          var cleanItems = sanitizeItemsArray(val);
          if (cleanItems.length > 0) {
            out.items = cleanItems;
            paramCount += 1;
          }
          continue;
        }
        var cleanVal = sanitizePrimitive(val);
        if (cleanVal !== undefined) {
          out[key] = cleanVal;
          paramCount += 1;
        }
      }
    }
    if (gaEventName && BEACON_EVENTS[gaEventName]) {
      out.transport_type = 'beacon';
    }
    return out;
  }

  function setAnalyticsUserProperties(props) {
    var clean = sanitizeGa4Params(props, '');
    if (!Object.keys(clean).length) return;

    if (!isMixpanelSuppressed()) {
      try {
        window.mixpanel?.register?.(clean);
      } catch (err) {
        // Ignore Mixpanel register errors
      }
    }

    if (!isGaSuppressed()) {
      try {
        window.gtag?.('set', 'user_properties', clean);
      } catch (err) {
        // Ignore GA user_properties errors
      }
    }
  }

  function track(eventName, props) {
    if (!eventName) return;
    var payload = props && typeof props === 'object' ? props : {};

    if (!isMixpanelSuppressed()) {
      try {
        window.mixpanel?.track?.(eventName, payload);
      } catch (err) {
        // Ignore analytics transport errors
      }
    }

    if (!isGaSuppressed()) {
      try {
        var gaEventName = toGa4EventName(eventName);
        if (gaEventName) {
          var gaPayload = sanitizeGa4Params(payload, gaEventName);
          window.gtag?.('event', gaEventName, gaPayload);
        }
      } catch (err) {
        // Ignore GA transport errors
      }
    }
  }

  function normalizeCurrency(raw) {
    var code = String(raw || 'INR').trim().toUpperCase();
    return /^[A-Z]{3}$/.test(code) ? code : 'INR';
  }

  function buildPromotionPayload(params) {
    var p = params && typeof params === 'object' ? params : {};
    var promoId = String(p.promotion_id || p.promo_id || '').trim();
    var promoName = String(p.promotion_name || p.title || promoId).trim();
    var creativeName = String(p.creative_name || p.badge || promoName).trim();
    var creativeSlot = String(p.creative_slot || 'post_calc_wow').trim();
    var affiliation = String(p.affiliation || 'raj_chandra').trim();
    var listName = String(p.item_list_name || p.tab || '').trim();
    var item = {
      item_id: promoId,
      item_name: promoName,
      affiliation: affiliation,
    };
    if (listName) item.item_list_name = listName;
    var payload = {
      promotion_id: promoId,
      promotion_name: promoName,
      creative_name: creativeName,
      creative_slot: creativeSlot,
      affiliation: affiliation,
      items: [item],
    };
    if (p.university) payload.university = p.university;
    if (p.tab) payload.tab = p.tab;
    if (p.score_band) payload.score_band = p.score_band;
    return payload;
  }

  function trackPromotionViewed(params) {
    var payload = buildPromotionPayload(params);
    if (!payload.promotion_id) return false;
    track('view_promotion', payload);
    return true;
  }

  function trackPromotionSelected(params) {
    var payload = buildPromotionPayload(params);
    if (!payload.promotion_id) return false;
    track('select_promotion', payload);
    return true;
  }

  function trackPaywallViewed(params) {
    var p = params && typeof params === 'object' ? params : {};
    var payload = {
      feature: p.feature || 'pro_upgrade',
      surface: p.surface || 'app',
    };
    if (p.plan_tier) payload.plan_tier = p.plan_tier;
    if (p.university) payload.university = p.university;
    if (p.calculator) payload.calculator = p.calculator;
    track('paywall_viewed', payload);
    return true;
  }

  function trackPricingViewed(params) {
    var p = params && typeof params === 'object' ? params : {};
    var items = sanitizeItemsArray(p.items);
    if (items.length === 0) return false;
    var eventName = items.length > 1 ? 'view_item_list' : 'view_item';
    var payload = {
      currency: normalizeCurrency(p.currency),
      items: items,
    };
    if (typeof p.value === 'number' && Number.isFinite(p.value)) payload.value = p.value;
    if (p.item_list_id) payload.item_list_id = p.item_list_id;
    if (p.item_list_name) payload.item_list_name = p.item_list_name;
    if (p.university) payload.university = p.university;
    track(eventName, payload);
    return true;
  }

  function trackPlanSelected(params) {
    var p = params && typeof params === 'object' ? params : {};
    var rawItems = Array.isArray(p.items) ? p.items : (p.item ? [p.item] : []);
    var items = sanitizeItemsArray(rawItems);
    if (items.length === 0) return false;
    var payload = { items: items };
    if (p.item_list_id) payload.item_list_id = p.item_list_id;
    if (p.item_list_name) payload.item_list_name = p.item_list_name;
    if (p.plan_tier) payload.plan_tier = p.plan_tier;
    if (p.billing_interval) payload.billing_interval = p.billing_interval;
    if (p.university) payload.university = p.university;
    track('select_item', payload);
    return true;
  }

  function trackBeginCheckout(params) {
    var p = params && typeof params === 'object' ? params : {};
    var items = sanitizeItemsArray(p.items);
    if (items.length === 0) return false;
    var payload = {
      currency: normalizeCurrency(p.currency),
      items: items,
    };
    if (typeof p.value === 'number' && Number.isFinite(p.value)) payload.value = p.value;
    if (p.coupon) payload.coupon = p.coupon;
    if (p.plan_tier) payload.plan_tier = p.plan_tier;
    if (p.billing_interval) payload.billing_interval = p.billing_interval;
    if (p.university) payload.university = p.university;
    track('begin_checkout', payload);
    return true;
  }

  function trackPurchase(params) {
    var p = params && typeof params === 'object' ? params : {};
    var txnId = String(p.transaction_id || '').trim();
    if (!txnId || typeof p.value !== 'number' || !Number.isFinite(p.value) || p.value < 0) {
      return false;
    }
    var items = sanitizeItemsArray(p.items);
    var payload = {
      transaction_id: txnId,
      value: p.value,
      currency: normalizeCurrency(p.currency),
    };
    if (items.length > 0) payload.items = items;
    if (p.plan_tier) payload.plan_tier = p.plan_tier;
    if (p.billing_interval) payload.billing_interval = p.billing_interval;
    if (p.coupon) payload.coupon = p.coupon;
    if (typeof p.tax === 'number' && Number.isFinite(p.tax)) payload.tax = p.tax;
    if (p.university) payload.university = p.university;
    track('purchase', payload);
    return true;
  }

  function trackSubscriptionLifecycle(action, params) {
    var raw = String(action || '').trim().toLowerCase();
    var eventMap = {
      renewed: 'subscription_renewed',
      subscription_renewed: 'subscription_renewed',
      cancelled: 'subscription_cancelled',
      canceled: 'subscription_cancelled',
      subscription_cancelled: 'subscription_cancelled',
      refund: 'refund',
    };
    var eventName = eventMap[raw];
    if (!eventName) return false;
    var p = params && typeof params === 'object' ? params : {};
    var payload = {
      currency: normalizeCurrency(p.currency),
    };
    if (p.transaction_id) payload.transaction_id = String(p.transaction_id).trim();
    if (typeof p.value === 'number' && Number.isFinite(p.value)) payload.value = p.value;
    if (p.plan_tier) payload.plan_tier = p.plan_tier;
    if (p.billing_interval) payload.billing_interval = p.billing_interval;
    if (p.reason) payload.reason = p.reason;
    var items = sanitizeItemsArray(p.items);
    if (items.length > 0) payload.items = items;
    if (p.university) payload.university = p.university;
    track(eventName, payload);
    return true;
  }

  window.setAnalyticsUserProperties = setAnalyticsUserProperties;
  window.track = track;
  window.trackPromotionViewed = trackPromotionViewed;
  window.trackPromotionSelected = trackPromotionSelected;
  window.trackPaywallViewed = trackPaywallViewed;
  window.trackPricingViewed = trackPricingViewed;
  window.trackPlanSelected = trackPlanSelected;
  window.trackBeginCheckout = trackBeginCheckout;
  window.trackPurchase = trackPurchase;
  window.trackSubscriptionLifecycle = trackSubscriptionLifecycle;
  window.cgpaAnalytics = {
    track: track,
    setUserProperties: setAnalyticsUserProperties,
    isGaSuppressed: isGaSuppressed,
    isMixpanelSuppressed: isMixpanelSuppressed,
    trackPromotionViewed: trackPromotionViewed,
    trackPromotionSelected: trackPromotionSelected,
    trackPaywallViewed: trackPaywallViewed,
    trackPricingViewed: trackPricingViewed,
    trackPlanSelected: trackPlanSelected,
    trackBeginCheckout: trackBeginCheckout,
    trackPurchase: trackPurchase,
    trackSubscriptionLifecycle: trackSubscriptionLifecycle,
  };
})();
