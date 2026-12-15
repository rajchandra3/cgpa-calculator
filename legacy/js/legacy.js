(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var GA_DISABLE_KEY = 'ga-disable-G-65WDQ61WWG';
  var UI_VERSION_KEY = 'cgpa_ui_version';
  var SESSION_CALCS_KEY = 'cgpa_session_calcs';
  var SESSION_DWELL_KEY = 'cgpa_session_dwell_sec';
  var SESSION_MILESTONES_KEY = 'cgpa_session_milestones';
  var SESSION_APP_LAUNCHED_KEY = 'cgpa_app_launched';
  var LEGACY_TABS = ['sc', 'gc', 'ec', 'fc'];
  var TAB_ALIASES = { qcc: 'gc', ascc: 'fc', emc: 'ec' };
  var V2_ROUTES = {
    sc: '/',
    gc: '/quick-cgpa/',
    ec: '/expected-marks/',
    fc: '/all-semester-cgpa/',
  };

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (err) {
      // Ignore storage errors
    }
  }

  function safeSessionGet(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeSessionSet(key, val) {
    try {
      window.sessionStorage.setItem(key, val);
    } catch (err) {
      // Ignore sessionStorage errors
    }
  }

  function detectLegacyDisplayMode() {
    try {
      if (String(document.referrer || '').indexOf('android-app://') === 0) return 'twa';
      if (window.matchMedia && window.matchMedia('(display-mode: window-controls-overlay)').matches) {
        return 'pwa_wco';
      }
      if (
        window.navigator?.standalone === true ||
        (window.matchMedia &&
          (window.matchMedia('(display-mode: standalone)').matches ||
            window.matchMedia('(display-mode: fullscreen)').matches))
      ) {
        return 'pwa_standalone';
      }
      if (window.matchMedia && window.matchMedia('(display-mode: minimal-ui)').matches) {
        return 'pwa_minimal_ui';
      }
    } catch (err) {
      // Ignore matchMedia errors
    }
    return 'browser';
  }

  function trackLegacy(eventName, props) {
    var payload = Object.assign({ university: 'vit', ui_version: 'legacy' }, props || {});
    try {
      if (typeof window.track === 'function') {
        window.track(eventName, payload);
      } else if (!window[GA_DISABLE_KEY] && typeof window.gtag === 'function') {
        var normalized = String(eventName || '')
          .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 40);
        if (normalized && normalized !== 'page_view') {
          var gtagPayload =
            normalized === 'legacy_games_clicked' && !payload.transport_type
              ? Object.assign({ transport_type: 'beacon' }, payload)
              : payload;
          window.gtag('event', normalized, gtagPayload);
        }
      }
    } catch (err) {
      // Ignore analytics errors
    }
  }

  function setLegacyUserProperties(displayMode, isPwa) {
    var props = {
      university: 'vit',
      ui_version: 'legacy',
      display_mode: displayMode,
      launch_mode: displayMode,
      is_pwa: isPwa,
      app_surface: 'legacy',
    };
    try {
      if (typeof window.setAnalyticsUserProperties === 'function') {
        window.setAnalyticsUserProperties(props);
      } else if (!window[GA_DISABLE_KEY] && typeof window.gtag === 'function') {
        window.gtag('set', 'user_properties', props);
      }
    } catch (err) {
      // Ignore analytics errors
    }
  }

  function nextSessionCalcIndex() {
    var prev = Number(safeSessionGet(SESSION_CALCS_KEY) || 0);
    var next = Number.isFinite(prev) && prev >= 0 ? Math.floor(prev) + 1 : 1;
    safeSessionSet(SESSION_CALCS_KEY, String(next));
    return next;
  }

  function roundToTwo(num) {
    if (!Number.isFinite(num)) return 0;
    var rounded = Math.round(num * 1000) / 1000;
    var decimalPart = rounded - Math.floor(rounded);
    var thirdDecimal = Math.round((decimalPart * 1000) % 10);
    if (thirdDecimal >= 5) {
      return Math.ceil(rounded * 100) / 100;
    }
    return Math.floor(rounded * 100) / 100;
  }

  function getScoreBand(tab, score) {
    var num = Number(score);
    if (!Number.isFinite(num)) return 'unknown';
    if (tab === 'ec') {
      if (num >= 90) return '90_plus';
      if (num >= 80) return '80_to_90';
      if (num >= 70) return '70_to_80';
      return 'below_70';
    }
    if (num >= 9) return '9_plus';
    if (num >= 8) return '8_to_9';
    if (num >= 7) return '7_to_8';
    return 'below_7';
  }

  function resolveTab(rawTab) {
    var key = String(rawTab || '').trim().toLowerCase();
    var mapped = TAB_ALIASES[key] || key;
    return LEGACY_TABS.indexOf(mapped) !== -1 ? mapped : 'sc';
  }

  function getActiveTabFromUrl() {
    try {
      return resolveTab(new URLSearchParams(window.location.search).get('tab'));
    } catch (err) {
      return 'sc';
    }
  }

  function renderResult(targetId, value) {
    var el = document.getElementById(targetId);
    if (!el) return;
    var heading = document.createElement('h1');
    heading.className = 'result-text';
    heading.textContent = String(value);
    el.replaceChildren(heading);
  }

  function classifyLegacyOutbound(href) {
    try {
      var host = new URL(href).hostname.toLowerCase();
      if (host === 'rajchandra.me') return { linkType: 'personal_site', destinationDomain: host };
      if (host.endsWith('.rajchandra.me')) return { linkType: 'rajchandra_app', destinationDomain: host };
      if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
        return { linkType: 'linkedin', destinationDomain: host };
      }
      if (host === 'github.com' || host.endsWith('.github.com')) {
        return { linkType: 'github', destinationDomain: host };
      }
      return { linkType: 'external', destinationDomain: host };
    } catch (err) {
      return { linkType: 'external', destinationDomain: '' };
    }
  }

  function applyLegacyTheme(theme) {
    var mode = theme === 'light' ? 'light' : 'dark';
    safeSet('ui_theme', mode);
    document.documentElement.setAttribute('data-bs-theme', mode);
    document.body.setAttribute('data-bs-theme', mode);

    var selector = document.getElementById('theme-selector');
    if (selector) selector.value = mode;

    var existing = document.querySelectorAll('link[data-legacy-theme]');
    existing.forEach(function (link) {
      link.remove();
    });

    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = mode === 'dark' ? '/legacy/css/themes/dark.css' : '/legacy/css/themes/light.css';
    link.setAttribute('data-legacy-theme', mode);
    document.head.appendChild(link);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var pageBootAt = Date.now();
    var bootCtx = window.__cgpaAnalyticsCtx || {};
    var currentDisplayMode =
      typeof bootCtx.display_mode === 'string' && bootCtx.display_mode
        ? bootCtx.display_mode
        : detectLegacyDisplayMode();
    var currentIsPwa =
      typeof bootCtx.is_pwa === 'boolean' ? bootCtx.is_pwa : currentDisplayMode !== 'browser';
    var launchSource =
      typeof bootCtx.launch_source === 'string' && bootCtx.launch_source
        ? bootCtx.launch_source
        : currentIsPwa
          ? 'homescreen'
          : 'web';

    // Remember that user is on legacy UI
    safeSet(UI_VERSION_KEY, 'legacy');
    setLegacyUserProperties(currentDisplayMode, currentIsPwa);

    if (safeSessionGet(SESSION_APP_LAUNCHED_KEY) !== '1') {
      safeSessionSet(SESSION_APP_LAUNCHED_KEY, '1');
      trackLegacy('App Launched', {
        mode: currentDisplayMode,
        display_mode: currentDisplayMode,
        is_pwa: currentIsPwa,
        launch_source: launchSource,
      });
    }

    var standaloneQuery = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
    if (standaloneQuery && standaloneQuery.addEventListener) {
      standaloneQuery.addEventListener('change', function () {
        currentDisplayMode = detectLegacyDisplayMode();
        currentIsPwa = currentDisplayMode !== 'browser';
        setLegacyUserProperties(currentDisplayMode, currentIsPwa);
        if (!window[GA_DISABLE_KEY] && typeof window.gtag === 'function') {
          window.gtag('set', { display_mode: currentDisplayMode, is_pwa: currentIsPwa });
        }
        trackLegacy('display_mode_changed', {
          mode: currentDisplayMode,
          display_mode: currentDisplayMode,
          is_pwa: currentIsPwa,
        });
      });
    }

    // Dynamic footer year
    var yearEl = document.getElementById('thisYear');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    // Hide result alert boxes initially (classic v1 behavior)
    document.querySelectorAll('.alert-grades, .alert-cgpa-msg, .alert-marks, .alert-fcgpa').forEach(function (el) {
      el.style.display = 'none';
    });

    // Bootstrap error modal
    var modalEl = document.getElementById('modal-error');
    var errorModal = modalEl && window.bootstrap ? new window.bootstrap.Modal(modalEl) : null;
    function showErrorModal(message, calculator, errorType) {
      var bodyEl = document.getElementById('modal-body');
      if (bodyEl) bodyEl.textContent = String(message || 'Invalid input');
      if (errorModal) errorModal.show();
      trackLegacy('form_validation_error', {
        calculator: calculator || currentTab,
        error_count: 1,
        error_type: errorType || 'invalid_or_missing_field',
      });
    }

    // Theme init + toggle
    var storedTheme = safeGet('ui_theme') || safeGet('color-scheme');
    var initialTheme = storedTheme === 'light' || storedTheme === 'dark'
      ? storedTheme
      : (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    var currentLegacyTheme = initialTheme;
    applyLegacyTheme(initialTheme);

    var themeSelector = document.getElementById('theme-selector');
    if (themeSelector) {
      themeSelector.addEventListener('change', function () {
        var fromTheme = currentLegacyTheme;
        currentLegacyTheme = themeSelector.value === 'light' ? 'light' : 'dark';
        applyLegacyTheme(currentLegacyTheme);
        trackLegacy('theme_changed', {
          theme: currentLegacyTheme,
          from_theme: fromTheme,
          control: 'select',
        });
      });
    }

    // Input engagement tracking per legacy tab
    var startedTabs = {};
    var tabStartTimes = {};
    function markLegacyInputStarted(tabId) {
      if (!tabId || startedTabs[tabId]) return;
      startedTabs[tabId] = true;
      tabStartTimes[tabId] = Date.now();
      trackLegacy('calculator_input_started', {
        calculator: tabId,
        entry_source: 'direct',
      });
    }
    LEGACY_TABS.forEach(function (tabId) {
      var panel = document.getElementById(tabId);
      if (!panel) return;
      var handler = function () {
        markLegacyInputStarted(tabId);
      };
      panel.addEventListener('input', handler);
      panel.addEventListener('change', handler);
    });

    // Tab navigation
    var currentTab = getActiveTabFromUrl();
    function activateTab(tabId, opts) {
      var options = opts || {};
      var previousTab = currentTab;
      var target = resolveTab(tabId);
      currentTab = target;

      LEGACY_TABS.forEach(function (id) {
        var panel = document.getElementById(id);
        if (panel) panel.style.display = id === target ? 'flex' : 'none';
      });

      document.querySelectorAll('.nav-link[data-tab]').forEach(function (link) {
        link.classList.toggle('active', link.getAttribute('data-tab') === target);
      });

      var collapseEl = document.querySelector('.navbar-collapse.show');
      if (collapseEl && window.bootstrap) {
        var inst = window.bootstrap.Collapse.getOrCreateInstance(collapseEl);
        inst.hide();
      }

      if (options.updateHistory) {
        var url = new URL(window.location.href);
        url.searchParams.set('tab', target);
        window.history.pushState({ tab: target }, '', url.toString());
      }
      if (options.trackChange && target !== previousTab) {
        trackLegacy('tab_change', {
          from_tab: previousTab,
          calculator: target,
          trigger: options.trigger || 'click',
        });
        trackLegacy('page_view', {
          calculator: target,
          entry_source: 'tab_switch',
        });
      }
    }

    activateTab(currentTab, { updateHistory: false, trackChange: false });
    trackLegacy('page_view', { calculator: currentTab, entry_source: 'direct' });

    var offlineTracked = false;
    function trackLegacyOffline() {
      if (offlineTracked) return;
      offlineTracked = true;
      trackLegacy('offline_session', {
        calculator: currentTab,
        display_mode: currentDisplayMode,
        is_pwa: currentIsPwa,
      });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      trackLegacyOffline();
    }
    window.addEventListener('offline', trackLegacyOffline);

    document.querySelectorAll('.nav-link[data-tab]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var tabId = link.getAttribute('data-tab');
        if (tabId) activateTab(tabId, { updateHistory: true, trackChange: true, trigger: 'click' });
      });
    });

    window.addEventListener('popstate', function () {
      activateTab(getActiveTabFromUrl(), {
        updateHistory: false,
        trackChange: true,
        trigger: 'popstate',
      });
    });

    // Footer outbound links & navbar brand tracking
    var navbarBrand = document.querySelector('a.navbar-brand[href]');
    if (navbarBrand) {
      navbarBrand.addEventListener('click', function () {
        trackLegacy('brand_link_clicked', {
          from_tab: currentTab,
          destination_path: navbarBrand.getAttribute('href') || '/legacy/',
        });
      });
    }

    var footerEl = document.querySelector('.common-footer-container footer');
    if (footerEl) {
      footerEl.addEventListener('click', function (e) {
        var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link) return;
        var href = link.getAttribute('href') || '';
        if (!/^https?:\/\//i.test(href)) return;
        var info = classifyLegacyOutbound(href);
        trackLegacy('outbound_link_clicked', {
          link_type: info.linkType,
          placement: 'footer',
          destination_domain: info.destinationDomain,
          calculator: currentTab,
        });
      });
    }

    // Gaming Hub legacy funnel click tracking
    function trackLegacyGamesClick(placement, gameId) {
      var resolvedGameId = gameId || 'all';
      trackLegacy('legacy_games_clicked', {
        placement: placement,
        game_id: resolvedGameId,
        calculator: getActiveTabFromUrl(),
      });
      if (typeof window.trackPromotionSelected === 'function') {
        window.trackPromotionSelected({
          promotion_id: 'legacy_gaming_hub',
          promotion_name: 'Gaming Hub Legacy Funnel',
          creative_name: resolvedGameId,
          creative_slot: placement,
          affiliation: 'raj_chandra',
          university: 'vit',
        });
      }
    }

    var legacyNavGamesEl = document.getElementById('legacy-nav-games');
    if (legacyNavGamesEl) {
      legacyNavGamesEl.addEventListener('click', function () {
        trackLegacyGamesClick('legacy_nav', 'all');
      });
    }

    document.querySelectorAll('#legacy-games-card a[data-legacy-game]').forEach(function (el) {
      el.addEventListener('click', function () {
        trackLegacyGamesClick('legacy_card', el.getAttribute('data-legacy-game') || 'all');
      });
    });

    var legacyFooterGamesEl = document.getElementById('legacy-footer-games');
    if (legacyFooterGamesEl) {
      legacyFooterGamesEl.addEventListener('click', function () {
        trackLegacyGamesClick('legacy_footer', 'all');
      });
    }

    // Switch back to 2.0 UI buttons
    function bindSwitchToV2(id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', function (e) {
        e.preventDefault();
        safeSet(UI_VERSION_KEY, 'v2');
        trackLegacy('ui_version_switched', { from: 'legacy', to: 'v2' });
        var targetPath = V2_ROUTES[currentTab] || '/';
        var targetUrl = new URL(targetPath, window.location.origin);
        targetUrl.searchParams.set('ui', 'v2');
        window.location.assign(targetUrl.toString());
      });
    }
    bindSwitchToV2('switch-to-v2-btn');
    bindSwitchToV2('banner-switch-v2');

    function emitLegacyCalculationCompleted(tabId, score) {
      var sessionCalcIndex = nextSessionCalcIndex();
      var startedAt = tabStartTimes[tabId] || pageBootAt;
      var timeToCalcMs = Math.max(0, Date.now() - startedAt);
      trackLegacy('calculation_completed', {
        calculator: tabId,
        trigger: 'submit',
        score: score,
        score_band: getScoreBand(tabId, score),
        entry_source: 'direct',
        session_calc_index: sessionCalcIndex,
        time_to_calc_ms: timeToCalcMs,
      });
    }

    // 1. Semester GPA Calculator (#gbtn)
    var gbtn = document.getElementById('gbtn');
    if (gbtn) {
      gbtn.addEventListener('click', function () {
        var num = 0;
        var den = 0;
        var courses = 0;
        for (var i = 1; i <= 10; i++) {
          var gEl = document.getElementById('g' + i);
          var cEl = document.getElementById('c' + i);
          var g = gEl ? parseFloat(gEl.value) || 0 : 0;
          var c = cEl ? parseFloat(cEl.value) || 0 : 0;
          if (c > 0) {
            num += g * c;
            den += c;
            courses += 1;
          }
        }
        var gpa = den > 0 ? num / den : NaN;
        if (Number.isNaN(gpa)) {
          showErrorModal('Insufficient Data !!', 'sc', 'empty_form');
          return;
        }
        var rounded = roundToTwo(gpa);
        var alertEl = document.querySelector('.alert-grades');
        if (alertEl) alertEl.style.display = 'block';
        renderResult('grades', rounded);
        trackLegacy('computed_gpa', { gpa: rounded, courses: courses, credits: den, trigger: 'submit' });
        emitLegacyCalculationCompleted('sc', rounded);
      });
    }

    // 2. Quick CGPA Calculator (#submit)
    var submitBtn = document.getElementById('submit');
    if (submitBtn) {
      submitBtn.addEventListener('click', function () {
        var cgpaMsg = document.getElementById('cgpa-msg');
        if (cgpaMsg) cgpaMsg.classList.remove('hide');
        var cgpa = parseFloat((document.getElementById('cgpa') || {}).value);
        var gpa = parseFloat((document.getElementById('gpa') || {}).value);
        var c = parseFloat((document.getElementById('c') || {}).value);
        var tc = parseFloat((document.getElementById('tc') || {}).value);
        var totalCredits = tc + c;
        var res = totalCredits > 0 ? (cgpa * tc + gpa * c) / totalCredits : NaN;
        if (Number.isNaN(res)) {
          showErrorModal(
            'Insufficient Data !!',
            'gc',
            totalCredits === 0 ? 'zero_total_credits' : 'invalid_or_missing_field'
          );
          return;
        }
        var rounded = roundToTwo(res);
        var alertEl = document.querySelector('.alert-cgpa-msg');
        if (alertEl) alertEl.style.display = 'block';
        renderResult('cgpa-msg', rounded);
        trackLegacy('computed_qcc', { cgpa: rounded, total_credits: totalCredits, trigger: 'submit' });
        emitLegacyCalculationCompleted('gc', rounded);
      });
    }

    // 3. Expected Marks Calculator (#ec-submit)
    var ecBtn = document.getElementById('ec-submit');
    if (ecBtn) {
      ecBtn.addEventListener('click', function () {
        var marksCat1 = parseFloat((document.getElementById('cat1') || {}).value);
        var marksCat2 = parseFloat((document.getElementById('cat2') || {}).value);
        var marksDa = parseFloat((document.getElementById('da') || {}).value);
        var marksAl = parseFloat((document.getElementById('al') || {}).value) || 0;
        var labRaw = (document.getElementById('lab') || {}).value;
        var projRaw = (document.getElementById('j-comp') || {}).value;
        var marksLab = labRaw !== '' ? parseFloat(labRaw) : NaN;
        var marksProj = projRaw !== '' ? parseFloat(projRaw) : NaN;
        var marksFat = parseFloat((document.getElementById('fat') || {}).value);

        var hasLab = Number.isFinite(marksLab);
        var hasProj = Number.isFinite(marksProj);
        var internals = (marksCat1 + marksCat2) * 0.5 + marksDa + marksAl;
        var clampedInternals = internals > 60 ? 60 : internals;
        var tot = clampedInternals + marksFat * 0.4;
        var netMarks;
        var mode;
        if (hasLab && hasProj) {
          netMarks = tot * 0.6 + marksLab * 0.2 + marksProj * 0.2;
          mode = 'Theory + Lab + J-Comp (60% / 20% / 20%)';
        } else if (hasLab) {
          netMarks = tot * 0.75 + marksLab * 0.25;
          mode = 'Theory + Lab (75% / 25%)';
        } else if (hasProj) {
          netMarks = tot * 0.75 + marksProj * 0.25;
          mode = 'Theory + J-Comp (75% / 25%)';
        } else {
          netMarks = tot;
          mode = 'Theory Only (100%)';
        }

        if (Number.isNaN(netMarks)) {
          showErrorModal('Insufficient Data !!', 'ec', 'invalid_or_missing_field');
          return;
        }
        var rounded = roundToTwo(netMarks);
        var alertEl = document.querySelector('.alert-marks');
        if (alertEl) alertEl.style.display = 'block';
        renderResult('marks', rounded);
        trackLegacy('computed_emc', {
          marks: rounded,
          internals: roundToTwo(clampedInternals),
          mode: mode,
          trigger: 'submit',
        });
        emitLegacyCalculationCompleted('ec', rounded);
      });
    }

    // 4. All-Semester CGPA Calculator (#sem-cgpa-btn)
    var semBtn = document.getElementById('sem-cgpa-btn');
    if (semBtn) {
      semBtn.addEventListener('click', function () {
        var weighted = 0;
        var totalCredits = 0;
        var semesters = 0;
        for (var i = 1; i <= 8; i++) {
          var gRaw = (document.getElementById('gpa' + i) || {}).value || '';
          var cRaw = (document.getElementById('fc' + i) || {}).value || '';
          if (gRaw !== '' && cRaw !== '') {
            var g = parseFloat(gRaw);
            var c = parseFloat(cRaw);
            if (Number.isFinite(g) && Number.isFinite(c) && c > 0) {
              weighted += g * c;
              totalCredits += c;
              semesters += 1;
            }
          }
        }
        if (totalCredits === 0) {
          showErrorModal('Total credits cannot be zero', 'fc', 'empty_form');
          return;
        }
        var fcgpa = weighted / totalCredits;
        if (Number.isNaN(fcgpa)) {
          showErrorModal('Insufficient Data !!', 'fc', 'invalid_or_missing_field');
          return;
        }
        var rounded = roundToTwo(fcgpa);
        var alertEl = document.querySelector('.alert-fcgpa');
        if (alertEl) alertEl.style.display = 'block';
        renderResult('fcgpa', rounded);
        trackLegacy('computed_ascc', {
          cgpa: rounded,
          semesters: semesters,
          total_credits: totalCredits,
          trigger: 'submit',
        });
        emitLegacyCalculationCompleted('fc', rounded);
      });
    }

    // 5. Session Dwell Milestones (60s / 180s / 300s — shared sessionStorage keys with v2)
    function initLegacySessionMilestones() {
      var thresholds = [60, 180, 300];
      var readSent = function () {
        var sentMap = {};
        String(safeSessionGet(SESSION_MILESTONES_KEY) || '')
          .split(',')
          .filter(Boolean)
          .forEach(function (n) {
            sentMap[Number(n)] = true;
          });
        return sentMap;
      };
      var initialSent = readSent();
      if (thresholds.every(function (m) { return initialSent[m]; })) return;

      var dwellSec = Number(safeSessionGet(SESSION_DWELL_KEY) || 0);
      if (!Number.isFinite(dwellSec) || dwellSec < 0) dwellSec = 0;

      var timerId = null;
      var tick = function () {
        if (document.visibilityState !== 'visible') return;
        dwellSec += 5;
        safeSessionSet(SESSION_DWELL_KEY, String(dwellSec));

        var sent = readSent();
        var updated = false;
        thresholds.forEach(function (m) {
          if (dwellSec >= m && !sent[m]) {
            sent[m] = true;
            updated = true;
            trackLegacy('session_milestone', {
              milestone_sec: m,
              calc_count: Number(safeSessionGet(SESSION_CALCS_KEY) || 0),
              calculator: currentTab,
            });
          }
        });
        if (updated) {
          safeSessionSet(SESSION_MILESTONES_KEY, Object.keys(sent).join(','));
          if (thresholds.every(function (m) { return sent[m]; }) && timerId !== null) {
            window.clearInterval(timerId);
            timerId = null;
          }
        }
      };

      timerId = window.setInterval(tick, 5000);
      window.addEventListener('pagehide', function () {
        safeSessionSet(SESSION_DWELL_KEY, String(dwellSec));
      });
    }

    initLegacyAds();
    initLegacySessionMilestones();
  });

  function initLegacyAds() {
    var AD_CLIENT = 'ca-pub-8598751574376549';
    var PRODUCTION_HOST = 'cgpa-calculator.rajchandra.me';
    var scriptState = 'idle';
    var blockedCallbacks = [];
    var isProd = window.location.hostname === PRODUCTION_HOST;

    function getLegacyViewportBucket() {
      var w = Number(window.innerWidth || document.documentElement?.clientWidth || 0);
      if (w >= 992) return 'desktop';
      if (w >= 768) return 'tablet';
      return 'mobile';
    }

    function ensureAdSenseScript(onBlocked) {
      if (scriptState === 'blocked') {
        return true;
      }
      if (typeof onBlocked === 'function' && scriptState !== 'loaded') {
        blockedCallbacks.push(onBlocked);
      }
      if (scriptState !== 'idle') return false;

      var existing = document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
      if (existing) {
        scriptState = 'loading';
        existing.addEventListener('load', function () {
          scriptState = 'loaded';
          blockedCallbacks = [];
        });
        existing.addEventListener('error', function () {
          scriptState = 'blocked';
          var pending = blockedCallbacks.slice();
          blockedCallbacks = [];
          pending.forEach(function (cb) { cb(); });
        });
        return false;
      }

      scriptState = 'loading';
      var script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + AD_CLIENT;
      script.addEventListener('load', function () {
        scriptState = 'loaded';
        blockedCallbacks = [];
      });
      script.addEventListener('error', function () {
        scriptState = 'blocked';
        var pending = blockedCallbacks.slice();
        blockedCallbacks = [];
        pending.forEach(function (cb) { cb(); });
      });
      document.head.appendChild(script);
      return false;
    }

    function observeSlotStatus(ins, container, slotId, location, viewportBucket) {
      var viewabilityStarted = false;
      var startViewabilityOnce = function () {
        if (viewabilityStarted) return;
        viewabilityStarted = true;
        observeSlotViewability(container, slotId, location, viewportBucket);
      };

      if (ins.getAttribute('data-ad-status') === 'filled') {
        container.classList.remove('is-unfilled');
        trackLegacy('ad_slot_filled', {
          location: location,
          slot: slotId,
          viewport_bucket: viewportBucket,
        });
        startViewabilityOnce();
        return;
      }

      if (typeof MutationObserver !== 'function') return;
      var observer = new MutationObserver(function () {
        var status = ins.getAttribute('data-ad-status');
        if (status === 'filled') {
          container.classList.remove('is-unfilled');
          trackLegacy('ad_slot_filled', {
            location: location,
            slot: slotId,
            viewport_bucket: viewportBucket,
          });
          startViewabilityOnce();
          observer.disconnect();
        } else if (status === 'unfilled') {
          container.classList.add('is-unfilled');
          trackLegacy('ad_slot_unfilled', {
            location: location,
            slot: slotId,
            viewport_bucket: viewportBucket,
            reason: 'no_fill',
          });
          observer.disconnect();
        }
      });
      observer.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    }

    function observeSlotViewability(container, slotId, location, viewportBucket) {
      if (typeof window.IntersectionObserver !== 'function') return;
      var dwellTimer = null;
      var clearDwell = function () {
        if (dwellTimer !== null) {
          window.clearTimeout(dwellTimer);
          dwellTimer = null;
        }
      };
      var viewObserver = new window.IntersectionObserver(
        function (entries) {
          var visible = entries.some(function (entry) {
            return entry.isIntersecting && entry.intersectionRatio >= 0.5;
          });
          if (visible) {
            if (dwellTimer === null) {
              dwellTimer = window.setTimeout(function () {
                dwellTimer = null;
                viewObserver.disconnect();
                trackLegacy('ad_slot_viewable', {
                  location: location,
                  slot: slotId,
                  viewport_bucket: viewportBucket,
                });
              }, 1000);
            }
          } else {
            clearDwell();
          }
        },
        { threshold: 0.5 }
      );
      viewObserver.observe(container);
    }

    function mountSlot(container) {
      if (!container || container.dataset.adMounted === '1' || container.offsetWidth <= 0) return;
      container.dataset.adMounted = '1';

      var slotId = container.getAttribute('data-ad-slot');
      var adFormat = container.getAttribute('data-ad-format') || 'auto';
      var location = container.getAttribute('data-ad-location') || 'legacy';
      var viewportBucket = getLegacyViewportBucket();

      var blockedReported = false;
      var onBlocked = function () {
        if (blockedReported) return;
        blockedReported = true;
        container.classList.add('is-unfilled');
        trackLegacy('ad_slot_unfilled', {
          location: location,
          slot: slotId,
          viewport_bucket: viewportBucket,
          reason: 'script_blocked',
        });
      };

      var alreadyBlocked = ensureAdSenseScript(onBlocked);
      if (alreadyBlocked) {
        trackLegacy('ad_slot_requested', {
          location: location,
          slot: slotId,
          viewport_bucket: viewportBucket,
        });
        onBlocked();
        return;
      }

      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.style.width = '100%';
      ins.setAttribute('data-ad-client', AD_CLIENT);
      ins.setAttribute('data-ad-slot', slotId);
      ins.setAttribute('data-ad-format', adFormat);
      ins.setAttribute('data-full-width-responsive', 'true');
      if (!isProd) {
        ins.setAttribute('data-adtest', 'on');
      }

      container.appendChild(ins);
      observeSlotStatus(ins, container, slotId, location, viewportBucket);

      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
        trackLegacy('ad_slot_requested', {
          location: location,
          slot: slotId,
          viewport_bucket: viewportBucket,
        });
      } catch (err) {
        // Never allow AdSense push failure to break calculators
      }
    }

    function initSlots() {
      var containers = Array.prototype.slice.call(
        document.querySelectorAll('.legacy-ad-slot[data-ad-slot]')
      ).filter(function (container) {
        return container.offsetWidth > 0;
      });

      if (containers.length === 0) return;

      if (typeof window.IntersectionObserver === 'function') {
        var io = new window.IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              io.unobserve(entry.target);
              mountSlot(entry.target);
            });
          },
          { rootMargin: '250px 0px' }
        );
        containers.forEach(function (container) {
          io.observe(container);
        });
      } else {
        containers.forEach(mountSlot);
      }
    }

    function scheduleMount() {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(initSlots, { timeout: 2000 });
      } else {
        window.setTimeout(initSlots, 800);
      }
    }

    if (document.readyState === 'complete') {
      scheduleMount();
    } else {
      window.addEventListener('load', scheduleMount, { once: true });
    }
  }
})();
