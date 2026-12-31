import { getUniversityConfig } from './universities.js?v=2';
import {
  calculateAllSemCgpa,
  calculateExpectedMarks,
  calculateGpa,
  calculateKtuPercentage,
  calculateQuickCgpa,
  calculateRequiredFat,
  calculateTargetCgpa,
} from './math.js?v=2';
import {
  ANNOUNCEMENT_BANNER,
  pickNextPromo,
  renderAnnouncementBanner,
  renderPersonalPromo,
  resolveAnnouncementBanner,
  resolvePromoAffiliation,
} from './promos.js?v=4';
import {
  buildGamingHubUrl,
  buildScoreGameNudge,
  initColorTileFunnel,
} from './color-tile-funnel.js?v=3';

const THEME_STORAGE_KEY = 'color-scheme';
const UI_VERSION_STORAGE_KEY = 'cgpa_ui_version';
const SESSION_CALCS_KEY = 'cgpa_session_calcs';
const SESSION_DWELL_KEY = 'cgpa_session_dwell_sec';
const SESSION_MILESTONES_KEY = 'cgpa_session_milestones';
const SESSION_APP_LAUNCHED_KEY = 'cgpa_app_launched';
const SESSION_SHORTCUT_TRACKED_KEY = 'cgpa_shortcut_tracked';
const VALID_UNIVERSITIES = Object.freeze(['vit', 'anna', 'ktu', 'srm', 'vtu', 'manipal']);
const COLLEGE_PAGE_PATHS = Object.freeze({
  anna: '/college/anna-university.html',
  ktu: '/college/ktu.html',
  srm: '/college/srm.html',
  vtu: '/college/vtu.html',
  manipal: '/college/manipal.html',
});
const VIT_TOOL_PATHS = Object.freeze({
  sc: '/',
  gc: '/quick-cgpa/',
  ec: '/expected-marks/',
  fc: '/all-semester-cgpa/',
});
const COLLEGE_DISCUSSION_TERMS = Object.freeze({ anna: '6', ktu: '7', srm: '8', vtu: '38', manipal: '10' });
const DRAFT_KEY_PREFIX = 'cgpa_draft_';
const LEGACY_THEME_KEYS = ['ui_theme', 'theme'];
const LEGACY_TAB_MAP = Object.freeze({
  qcc: 'gc',
  ascc: 'fc',
  emc: 'ec',
});

const GPA_INITIAL_ROWS = 6;
const GPA_MIN_ROWS = 1;
const GPA_MAX_ROWS = 20;

const SEM_INITIAL_ROWS = 8;
const SEM_MIN_ROWS = 1;
const SEM_MAX_ROWS = 12;

export function resolveTabId(rawTab, availableIds) {
  const list = Array.isArray(availableIds) ? availableIds : [];
  const key = typeof rawTab === 'string' ? rawTab.trim().toLowerCase() : '';
  const mapped = LEGACY_TAB_MAP[key] || key;
  if (mapped && list.includes(mapped)) return mapped;
  if (list.includes('sc')) return 'sc';
  return list[0] || null;
}

/**
 * Path to a calculator on the student's own university pages, or null when that
 * university has no such tool (Expected Marks is VIT only).
 */
export function resolveCalculatorHref(universityId, tab) {
  if (tab === 'target') {
    return universityId === 'vit' ? '/target-cgpa/' : `/target-cgpa/?uni=${universityId}`;
  }
  const collegePath = Object.hasOwn(COLLEGE_PAGE_PATHS, universityId)
    ? COLLEGE_PAGE_PATHS[universityId]
    : '';
  if (!collegePath) return VIT_TOOL_PATHS[tab] || null;
  if (tab === 'sc') return collegePath;
  return tab === 'gc' || tab === 'fc' ? `${collegePath}?tab=${tab}` : null;
}

export function resolveGiscusTheme(mode) {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return 'preferred_color_scheme';
}

export function percentageNote(universityId, { cgpa, percentage }) {
  // The MIT Manipal 2022 regulations give no percentage conversion.
  if (universityId === 'manipal') return '';
  if (universityId !== 'ktu') return ` · ~${percentage}%`;
  const equivalent = calculateKtuPercentage(cgpa);
  return equivalent === null ? '' : ` · ${equivalent}% (KTU B.Tech 2015, 2019 and 2024 schemes)`;
}

export function getScoreBand(tab, score) {
  const num = Number(score);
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

export function resolvePageUniversity({
  bodyUniversity = 'vit',
  pageType = '',
  search = '',
  isTargetPage = false,
} = {}) {
  const normalizedPageType = String(pageType || '').trim().toLowerCase();
  if (normalizedPageType === 'sitemap' || normalizedPageType === 'contributors') {
    return 'all';
  }
  if (isTargetPage && typeof search === 'string' && search) {
    const rawUni = (new URLSearchParams(search).get('uni') || '').trim().toLowerCase();
    if (VALID_UNIVERSITIES.includes(rawUni)) {
      return rawUni;
    }
  }
  return getUniversityConfig(bodyUniversity).id;
}

export function detectDisplayMode(
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null
) {
  try {
    if (String(doc?.referrer || '').startsWith('android-app://')) {
      return 'twa';
    }
    if (win?.matchMedia?.('(display-mode: window-controls-overlay)')?.matches) {
      return 'pwa_wco';
    }
    if (
      win?.navigator?.standalone === true ||
      win?.matchMedia?.('(display-mode: standalone)')?.matches ||
      win?.matchMedia?.('(display-mode: fullscreen)')?.matches
    ) {
      return 'pwa_standalone';
    }
    if (win?.matchMedia?.('(display-mode: minimal-ui)')?.matches) {
      return 'pwa_minimal_ui';
    }
  } catch {
    // Ignore matchMedia errors
  }
  return 'browser';
}

export function classifyOutboundLink(rawHref) {
  if (typeof rawHref !== 'string' || !rawHref.trim()) {
    return { linkType: 'external', destinationDomain: '' };
  }
  try {
    const parsed = new URL(rawHref);
    const host = parsed.hostname.toLowerCase();
    if (host === 'rajchandra.me') {
      return { linkType: 'personal_site', destinationDomain: host };
    }
    if (host.endsWith('.rajchandra.me')) {
      return { linkType: 'rajchandra_app', destinationDomain: host };
    }
    if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
      return { linkType: 'linkedin', destinationDomain: host };
    }
    if (host === 'github.com' || host.endsWith('.github.com')) {
      return { linkType: 'github', destinationDomain: host };
    }
    if (host === 'x.com' || host === 'twitter.com' || host.endsWith('.twitter.com')) {
      return { linkType: 'twitter', destinationDomain: host };
    }
    return { linkType: 'external', destinationDomain: host };
  } catch {
    return { linkType: 'external', destinationDomain: '' };
  }
}

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore blocked storage
  }
}

function safeStorageRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore blocked storage
  }
}

function safeSessionGet(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore blocked sessionStorage
  }
}

function trackEvent(eventName, props = {}) {
  try {
    if (typeof window === 'undefined') return;
    if (typeof window.track === 'function') {
      window.track(eventName, props);
      return;
    }
    if (!window['ga-disable-G-65WDQ61WWG'] && typeof window.gtag === 'function') {
      const normalized = String(eventName || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40);
      if (normalized && normalized !== 'page_view') {
        window.gtag('event', normalized, props);
      }
    }
  } catch {
    // Ignore analytics errors
  }
}

function setUserProperties(props = {}) {
  try {
    if (typeof window === 'undefined') return;
    if (typeof window.setAnalyticsUserProperties === 'function') {
      window.setAnalyticsUserProperties(props);
    } else if (!window['ga-disable-G-65WDQ61WWG'] && typeof window.gtag === 'function') {
      window.gtag('set', 'user_properties', props);
    }
  } catch {
    // Ignore analytics errors
  }
}

function readNumberInput(input) {
  if (!input) return '';
  if (input.validity?.badInput) return '__BAD_INPUT__';
  return input.value;
}

function createEl(tag, attrs = {}, text = null) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) {
      node.setAttribute(k, String(v));
    }
  }
  if (text !== null) {
    node.textContent = text;
  }
  return node;
}

/**
 * /target-cgpa/ is one static VIT page shared by every university via ?uni=.
 * Point its header, tool links and discussion at the student's own university.
 */
function applyTargetPageUniversity(config) {
  const displayName = config.id === 'srm' ? 'SRM' : config.name;
  const homeHref = resolveCalculatorHref(config.id, 'sc');
  document.title = document.title.replace('CGPA Calculator', `${displayName} CGPA Calculator`);

  const brand = document.querySelector('header.site-header a.brand');
  const brandTitle = brand?.querySelector('.brand-title');
  brand?.setAttribute('href', homeHref);
  if (brandTitle) brandTitle.textContent = `${displayName} CGPA Calculator`;
  document.getElementById('legacy-ui-link')?.remove();
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', `/manifest/${config.id}.json`);

  document.querySelector('nav.mode-tabs')?.setAttribute('aria-label', `${displayName} calculator tools`);
  document.querySelectorAll('nav.mode-tabs a.mode-tab[data-tab]').forEach((link) => {
    const href = resolveCalculatorHref(config.id, link.dataset.tab);
    if (href) link.setAttribute('href', href);
    else link.remove();
  });

  const replaceVit = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) child.nodeValue = child.nodeValue.replace(/\bVIT( FFCS)?\b/g, displayName);
      else replaceVit(child);
    }
  };
  const rail = document.querySelector('.workspace-right');
  if (!rail) return;
  const term = COLLEGE_DISCUSSION_TERMS[config.id];
  rail.setAttribute('aria-label', `Contribute & ${displayName} discussions`);
  rail.querySelectorAll('a[href*="/discussions/"]').forEach((link) => {
    link.setAttribute('href', link.getAttribute('href').replace(/\/discussions\/\d+$/, `/discussions/${term}`));
    link.textContent = link.textContent.replace(/#\d+/, `#${term}`);
  });
  rail.querySelector('#giscus-container')?.setAttribute('data-term', term);
  replaceVit(rail);
}

function initApp() {
  if (typeof window !== 'undefined' && window.__cgpaRedirecting === true) return;
  const pageBootAt = Date.now();
  const rawPageType = String(document.body?.dataset?.page || '').trim().toLowerCase();
  const isSitemapPage = rawPageType === 'sitemap';
  const isContributorsPage = rawPageType === 'contributors';
  const isInfoPage = isSitemapPage || isContributorsPage;
  const isTargetPage = Boolean(document.getElementById('target-cgpa-form'));
  const resolvedUniversity = resolvePageUniversity({
    bodyUniversity: document.body?.dataset?.university || 'vit',
    pageType: isInfoPage ? rawPageType : '',
    search: window.location?.search || '',
    isTargetPage,
  });
  if (isTargetPage && document.body) {
    document.body.dataset.university = resolvedUniversity;
  }
  const analyticsUniversity = isInfoPage ? 'all' : resolvedUniversity;
  const config = isInfoPage
    ? { id: 'all', name: 'CGPA Calculator' }
    : getUniversityConfig(resolvedUniversity);
  if (isTargetPage && config.id !== 'vit') {
    applyTargetPageUniversity(config);
  }

  const bootCtx = window.__cgpaAnalyticsCtx || {};
  let currentDisplayMode =
    typeof bootCtx.display_mode === 'string' && bootCtx.display_mode
      ? bootCtx.display_mode
      : detectDisplayMode(window, document);
  let currentIsPwa =
    typeof bootCtx.is_pwa === 'boolean' ? bootCtx.is_pwa : currentDisplayMode !== 'browser';
  const launchSource =
    typeof bootCtx.launch_source === 'string' && bootCtx.launch_source
      ? bootCtx.launch_source
      : currentIsPwa
        ? 'homescreen'
        : 'web';
  const shortcutSlug = typeof bootCtx.shortcut_slug === 'string' ? bootCtx.shortcut_slug : '';
  const initialSearchParams = new URLSearchParams(window.location?.search || '');
  const initialTabParam = initialSearchParams.get('tab');
  const initialRoleTabs = isInfoPage
    ? []
    : Array.from(document.querySelectorAll('[role="tab"][data-tab]'))
        .map((btn) => btn.dataset.tab)
        .filter(Boolean);
  let pageTab = isSitemapPage
    ? 'sitemap'
    : isContributorsPage
      ? 'contributors'
      : resolveTabId(initialTabParam, initialRoleTabs) ||
        document.querySelector('.mode-tab[aria-current="page"][data-tab]')?.dataset?.tab ||
        'sc';
  const bootContentGroup =
    typeof bootCtx.content_group === 'string' && bootCtx.content_group
      ? bootCtx.content_group
      : `${config.id}_${pageTab}`;

  // 1. Live Polite Announcer + Validation / ARIA Sync
  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);

  let announceTimer = null;
  let announcedField = null;
  const flagged = new WeakSet();
  const announced = new WeakSet();
  const dirtyState = new WeakMap();

  let supportsUserInvalid = false;
  try {
    supportsUserInvalid =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('selector(:user-invalid)');
  } catch {
    supportsUserInvalid = false;
  }

  function linkError(el, shown) {
    const errorId = el?.dataset?.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length > 0) {
      el.setAttribute('aria-describedby', ids.join(' '));
    } else {
      el.removeAttribute('aria-describedby');
    }
  }

  function spokenText(node) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute('aria-label')}: `);
    });
    return copy.textContent.replace(/\s+/g, ' ').trim();
  }

  function announceError(el) {
    const errorId = el?.dataset?.error;
    if (!errorId) return;
    const errorEl = document.getElementById(errorId);
    if (!errorEl) return;
    const labelText = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    const message = spokenText(errorEl);
    if (!message) return;
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = labelText + message;
    }, 500);
  }

  function clearErrorState(el) {
    if (!el?.matches?.('input, select, textarea')) return;
    el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
    el.setAttribute('aria-invalid', 'false');
    linkError(el, false);
    flagged.delete(el);
    announced.delete(el);
    dirtyState.delete(el);
    if (announcedField === el) {
      clearTimeout(announceTimer);
      announcer.textContent = '';
    }
  }

  function setControlError(el, { showVisual = true, announce = false } = {}) {
    if (!el?.matches?.('input, select, textarea')) return;
    if (showVisual) {
      el.classList.add('user-invalid-fallback');
      el.classList.remove('user-valid-fallback');
    }
    if (announce && !announced.has(el)) {
      announceError(el);
      announced.add(el);
    }
    el.setAttribute('aria-invalid', 'true');
    linkError(el, showVisual);
    flagged.add(el);
  }

  function syncAria(el, announce = false) {
    if (!el?.matches?.('input, select, textarea')) return;
    let nativeInvalid = false;
    if (supportsUserInvalid) {
      try {
        nativeInvalid = el.matches(':user-invalid');
      } catch {
        nativeInvalid = false;
      }
    }

    const isInvalid = nativeInvalid || el.classList.contains('user-invalid-fallback');
    if (isInvalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  }

  function handleValidationInteraction(el, phase) {
    if (!el?.matches?.('input, select, textarea')) return;
    if (el.validity?.valid) {
      el.classList.remove('user-invalid-fallback');
    }
    if (!supportsUserInvalid && el.checkValidity) {
      const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
      if (phase === 'blur') state.hasBlurred = true;
      else state.hasInteracted = true;
      dirtyState.set(el, state);
      if (state.hasInteracted && state.hasBlurred) {
        const valid = el.validity.valid;
        el.classList.toggle('user-invalid-fallback', !valid);
        el.classList.toggle('user-valid-fallback', valid);
      }
    }
    if (phase === 'input') {
      if (el.hasAttribute('aria-invalid')) syncAria(el, false);
    } else {
      syncAria(el, true);
    }
  }

  document.querySelectorAll('input, select, textarea').forEach((el) => {
    if (!el.hasAttribute('aria-invalid')) {
      el.setAttribute('aria-invalid', 'false');
    }
  });

  document.addEventListener('blur', (e) => handleValidationInteraction(e.target, 'blur'), true);
  document.addEventListener('input', (e) => handleValidationInteraction(e.target, 'input'));
  document.addEventListener('change', (e) => handleValidationInteraction(e.target, 'change'), true);

  document.addEventListener(
    'invalid',
    (e) => {
      const el = e.target;
      if (!el?.matches?.('input, select, textarea')) return;
      announced.add(el);
      if (!supportsUserInvalid) {
        dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
        el.classList.add('user-invalid-fallback');
        el.classList.remove('user-valid-fallback');
      }
      syncAria(el, false);
    },
    true
  );

  document.addEventListener(
    'reset',
    (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      delete form.dataset.submitted;
      setTimeout(() => {
        for (const control of form.elements) {
          if (control.setCustomValidity) control.setCustomValidity('');
          clearErrorState(control);
        }
      });
    },
    true
  );

  // 2. Theme Selector & Persistence
  const themeSelector = document.getElementById('theme-selector');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  let currentThemeMode = 'system';

  function syncThemeToggleBtn(mode) {
    if (!themeToggleBtn) return;
    themeToggleBtn.dataset.themeMode = mode;
    const labels = {
      system: 'Theme: System (tap for Light)',
      light: 'Theme: Light (tap for Dark)',
      dark: 'Theme: Dark (tap for System)',
    };
    const label = labels[mode] || labels.system;
    themeToggleBtn.setAttribute('aria-label', label);
    themeToggleBtn.setAttribute('title', label);
    themeToggleBtn.querySelectorAll('[data-theme-icon]').forEach((svg) => {
      svg.hidden = svg.getAttribute('data-theme-icon') !== mode;
    });
  }

  function clearLegacyThemeKeys() {
    for (const key of LEGACY_THEME_KEYS) {
      safeStorageRemove(key);
    }
  }

  function syncGiscusTheme(mode) {
    const container = document.getElementById('giscus-container');
    if (!container) return;
    const theme = resolveGiscusTheme(mode);
    const script = container.querySelector('script[src="https://giscus.app/client.js"]');
    if (script) {
      script.setAttribute('data-theme', theme);
    }
    const iframe = container.querySelector('iframe.giscus-frame');
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage(
        { giscus: { setConfig: { theme } } },
        'https://giscus.app'
      );
    }
  }

  function applyTheme(mode, { persist = true } = {}) {
    const normalized = mode === 'light' || mode === 'dark' ? mode : 'system';
    currentThemeMode = normalized;
    if (metaColorScheme) {
      metaColorScheme.setAttribute('content', normalized === 'system' ? 'light dark' : normalized);
    }
    if (normalized === 'light' || normalized === 'dark') {
      document.documentElement.dataset.theme = normalized;
    } else {
      delete document.documentElement.dataset.theme;
    }
    if (themeSelector) {
      themeSelector.value = normalized;
    }
    syncThemeToggleBtn(normalized);
    if (persist) {
      clearLegacyThemeKeys();
      if (normalized === 'system') {
        safeStorageRemove(THEME_STORAGE_KEY);
      } else {
        safeStorageSet(THEME_STORAGE_KEY, normalized);
      }
    }
    syncGiscusTheme(normalized);
  }

  function resolveInitialTheme() {
    const stored = safeStorageGet(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      clearLegacyThemeKeys();
      return stored;
    }
    for (const legacyKey of LEGACY_THEME_KEYS) {
      const legacyVal = safeStorageGet(legacyKey);
      if (legacyVal === 'light' || legacyVal === 'dark') {
        safeStorageSet(THEME_STORAGE_KEY, legacyVal);
        clearLegacyThemeKeys();
        return legacyVal;
      }
    }
    clearLegacyThemeKeys();
    return 'system';
  }

  applyTheme(resolveInitialTheme(), { persist: false });

  if (themeSelector) {
    themeSelector.addEventListener('change', (e) => {
      const fromTheme = currentThemeMode;
      const next = e.target.value;
      applyTheme(next, { persist: true });
      trackEvent('theme_changed', {
        theme: next,
        from_theme: fromTheme,
        control: 'select',
        university: analyticsUniversity,
      });
    });
  }

  if (themeToggleBtn) {
    const themeOrder = ['system', 'light', 'dark'];
    themeToggleBtn.addEventListener('click', () => {
      const fromTheme = currentThemeMode;
      const idx = themeOrder.indexOf(currentThemeMode);
      const next = themeOrder[(idx + 1) % themeOrder.length];
      applyTheme(next, { persist: true });
      trackEvent('theme_changed', {
        theme: next,
        from_theme: fromTheme,
        control: 'mobile_toggle',
        university: analyticsUniversity,
      });
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) {
      const next = safeStorageGet(THEME_STORAGE_KEY);
      applyTheme(next === 'light' || next === 'dark' ? next : 'system', { persist: false });
    }
  });

  // Shared Shell: Footer Year, SW Registration, Share (Web Share + Desktop Copy Link), Header Brand & Footer Outbound
  const yearEl = document.getElementById('thisYear');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/serviceWorker.js').catch((err) => {
        console.error('ServiceWorker registration failed:', err);
      });
    });
  }

  const shareBtn = document.getElementById('share-app-btn');
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const canCopyLink =
    typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function';
  if (shareBtn && (canWebShare || canCopyLink)) {
    shareBtn.hidden = false;
    const defaultShareLabel = (shareBtn.textContent || 'Share').trim() || 'Share';
    let copyResetTimer = null;
    shareBtn.addEventListener('click', async () => {
      if (canWebShare) {
        try {
          await navigator.share({
            title: document.title,
            text: `Check out ${config.name} CGPA Calculator`,
            url: window.location.href,
          });
          trackEvent('app_shared', {
            university: analyticsUniversity,
            calculator: pageTab,
            method: 'web_share',
          });
        } catch (err) {
          if (err?.name === 'AbortError') {
            trackEvent('app_share_cancelled', {
              university: analyticsUniversity,
              calculator: pageTab,
              method: 'web_share',
            });
          } else {
            console.error('Share failed:', err);
          }
        }
        return;
      }

      try {
        await navigator.clipboard.writeText(window.location.href);
        shareBtn.textContent = 'Copied!';
        if (copyResetTimer !== null) window.clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(() => {
          shareBtn.textContent = defaultShareLabel;
          copyResetTimer = null;
        }, 1800);
        trackEvent('app_shared', {
          university: analyticsUniversity,
          calculator: pageTab,
          method: 'copy_link',
        });
      } catch (err) {
        console.error('Copy link failed:', err);
      }
    });
  }

  const brandLink = document.querySelector('header.site-header a.brand[href]');
  if (brandLink) {
    brandLink.addEventListener('click', () => {
      trackEvent('brand_link_clicked', {
        from_tab: pageTab,
        destination_path: brandLink.getAttribute('href') || '/',
        university: analyticsUniversity,
      });
    });
  }

  const siteFooter = document.querySelector('footer.site-footer');
  if (siteFooter) {
    siteFooter.addEventListener('click', (e) => {
      const link = e.target?.closest?.('a[href]');
      if (!link) return;
      if (link.id === 'footer-contributors-link') {
        trackEvent('contribute_clicked', {
          action: 'footer_contributors',
          university: analyticsUniversity,
        });
        return;
      }
      const href = link.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(href)) return;
      const { linkType, destinationDomain } = classifyOutboundLink(href);
      trackEvent('outbound_link_clicked', {
        link_type: linkType,
        placement: 'footer',
        destination_domain: destinationDomain,
        university: analyticsUniversity,
        calculator: pageTab,
      });
    });
  }

  const headerGamesLink = document.getElementById('header-games-link');
  const footerGamesLink = document.getElementById('footer-games-link');

  function syncGamesNavLinks() {
    if (typeof buildGamingHubUrl !== 'function') return;
    if (headerGamesLink) {
      headerGamesLink.setAttribute(
        'href',
        buildGamingHubUrl({
          path: '/',
          medium: 'header',
          campaign: 'gaming_hub',
          content: `header_${analyticsUniversity}_${pageTab}`,
          university: analyticsUniversity,
          contentGroup: bootContentGroup,
        })
      );
    }
    if (footerGamesLink) {
      footerGamesLink.setAttribute(
        'href',
        buildGamingHubUrl({
          path: '/',
          medium: 'footer',
          campaign: 'gaming_hub',
          content: `footer_${analyticsUniversity}_${pageTab}`,
          university: analyticsUniversity,
          contentGroup: bootContentGroup,
        })
      );
    }
  }

  syncGamesNavLinks();
  if (headerGamesLink) {
    headerGamesLink.addEventListener('click', () => {
      trackEvent('header_games_clicked', {
        university: analyticsUniversity,
        content_group: bootContentGroup,
        from_tab: pageTab,
      });
      window.trackPromotionSelected?.({
        promotion_id: 'header_gaming_hub',
        promotion_name: 'Two Minute Break Header Link',
        creative_name: 'header_games',
        creative_slot: 'site_header',
        affiliation: 'raj_chandra',
        university: analyticsUniversity,
        tab: pageTab,
      });
    });
  }

  if (isSitemapPage) {
    document.addEventListener('click', (e) => {
      const link = e.target?.closest?.('a[href]');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('/')) return;
      let linkSection = 'sitemap_other';
      if (link.closest('.uni-nav')) linkSection = 'header_nav';
      else if (link.closest('.grade-table')) linkSection = 'sitemap_table';
      else if (link.closest('.footer-links')) linkSection = 'footer_nav';
      else if (href === '/sitemap.xml') linkSection = 'xml_sitemap';
      else if (link.closest('header.site-header')) return;
      trackEvent('sitemap_link_clicked', {
        link_section: linkSection,
        destination_path: href,
        link_text: (link.textContent || '').trim(),
        university: 'all',
      });
    });
    return;
  }

  if (isContributorsPage) {
    document.addEventListener('click', (e) => {
      const actionEl = e.target?.closest?.('[data-contribute-action]');
      if (actionEl) {
        const action = actionEl.dataset.contributeAction;
        if (action) {
          trackEvent('contribute_clicked', {
            action,
            university: 'all',
            placement: 'contributors_page',
          });
        }
        return;
      }
      const link = e.target?.closest?.('a[href]');
      if (!link || link.closest('header.site-header') || link.closest('footer.site-footer')) return;
      const href = link.getAttribute('href') || '';
      if (href.startsWith('/')) {
        trackEvent('sitemap_link_clicked', {
          link_section: 'contributors_page',
          destination_path: href,
          link_text: (link.textContent || '').trim(),
          university: 'all',
        });
      }
    });
    return;
  }

  // Usage-Pattern Calculation Tracker (Submit + Debounced Live Auto-Calc)
  const liveCalcTimers = new Map();
  const lastTrackedCalcSig = new Map();
  const startedCalculators = new Set();
  const calcStartTimes = new Map();
  let actionAdsUnlocked = false;
  let colorTileFunnel = null;

  function markCalculatorInputStarted(tab) {
    if (!tab || startedCalculators.has(tab)) return;
    startedCalculators.add(tab);
    calcStartTimes.set(tab, Date.now());
    trackEvent('calculator_input_started', {
      calculator: tab,
      university: config.id,
      entry_source: entrySource,
      ui_version: 'v2',
    });
  }

  function resetCalculatorInputTracking(tab) {
    if (!tab) return;
    startedCalculators.delete(tab);
    calcStartTimes.delete(tab);
  }

  function unlockPostCalcAds(trigger = 'calculation_completed') {
    if (actionAdsUnlocked) return;
    actionAdsUnlocked = true;
    import('./ads-manager.js?v=28')
      .then((mod) => mod.unlockActionAds({ university: config.id, trigger }))
      .catch(() => {
        actionAdsUnlocked = false;
      });
  }

  function cancelPendingLiveCalc(tab) {
    const timer = liveCalcTimers.get(tab);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      liveCalcTimers.delete(tab);
    }
  }

  function clearCalcTracking(tab) {
    if (!tab) {
      for (const timer of liveCalcTimers.values()) {
        window.clearTimeout(timer);
      }
      liveCalcTimers.clear();
      lastTrackedCalcSig.clear();
      return;
    }
    cancelPendingLiveCalc(tab);
    lastTrackedCalcSig.delete(tab);
  }

  function nextSessionCalcIndex() {
    const prev = Number(safeSessionGet(SESSION_CALCS_KEY) || 0);
    const next = Number.isFinite(prev) && prev >= 0 ? Math.floor(prev) + 1 : 1;
    safeSessionSet(SESSION_CALCS_KEY, String(next));
    return next;
  }

  function emitCalculationEvents(tab, eventName, payload, score, trigger) {
    const sessionCalcIndex = nextSessionCalcIndex();
    const startedAt = calcStartTimes.get(tab) || pageBootAt;
    const timeToCalcMs = Math.max(0, Date.now() - startedAt);
    trackEvent(eventName, { ...payload, trigger, ui_version: 'v2' });
    trackEvent('calculation_completed', {
      calculator: tab,
      university: config.id,
      ui_version: 'v2',
      trigger,
      score,
      score_band: getScoreBand(tab, score),
      entry_source: entrySource,
      session_calc_index: sessionCalcIndex,
      time_to_calc_ms: timeToCalcMs,
    });
    colorTileFunnel?.notifyCalculationCompleted?.();
  }

  // True while a saved draft is being put back: show the result, but do not count it
  // as a new calculation or let it trigger promos and ads.
  let isRestoringDraft = false;

  function recordCalculation(tab, eventName, payload, score, { isSubmit = false, signature = '' } = {}) {
    cancelPendingLiveCalc(tab);
    if (isRestoringDraft) {
      lastTrackedCalcSig.set(tab, signature);
      return;
    }
    if (isSubmit) {
      lastTrackedCalcSig.set(tab, signature);
      emitCalculationEvents(tab, eventName, payload, score, 'submit');
      unlockPostCalcAds('submit_calc');
      return;
    }
    if (lastTrackedCalcSig.get(tab) === signature) {
      return;
    }
    const timer = window.setTimeout(() => {
      liveCalcTimers.delete(tab);
      if (lastTrackedCalcSig.get(tab) === signature) return;
      lastTrackedCalcSig.set(tab, signature);
      emitCalculationEvents(tab, eventName, payload, score, 'live');
      unlockPostCalcAds('live_calc');
    }, 800);
    liveCalcTimers.set(tab, timer);
  }

  // Wow-Moment Personal & Affiliate Promo Slot
  const promoSlot = document.getElementById('personal-promo-slot');
  const dismissedPromoIds = new Set();
  let promoDebounceTimer = null;
  let lastResultSignature = '';
  let lastShownPromoId = '';

  function clearPersonalPromo() {
    if (promoDebounceTimer !== null) {
      window.clearTimeout(promoDebounceTimer);
      promoDebounceTimer = null;
    }
    lastResultSignature = '';
    if (promoSlot) {
      renderPersonalPromo(promoSlot, null);
    }
  }

  function applyPersonalPromo({ tab, result, credits, forceShuffle = false }) {
    if (!promoSlot) return;
    const resultSignature = `${tab}:${result}:${credits ?? ''}`;
    if (!forceShuffle && !promoSlot.hidden && resultSignature === lastResultSignature) {
      return;
    }
    const promo = pickNextPromo(
      { tab, university: config.id, result, credits },
      { dismissedIds: dismissedPromoIds, lastPromoId: lastShownPromoId }
    );
    if (!promo) {
      clearPersonalPromo();
      return;
    }
    const affiliation = resolvePromoAffiliation(promo.disclosure);
    const scoreBand = getScoreBand(tab, result);
    const rendered = renderPersonalPromo(promoSlot, promo, {
      context: { university: config.id, tab },
      onCtaClick: (clickedPromo) => {
        const clickedAffiliation = resolvePromoAffiliation(clickedPromo.disclosure);
        trackEvent('promo_clicked', {
          promo_id: clickedPromo.id,
          tab,
          university: config.id,
          disclosure: clickedPromo.disclosure || '',
          affiliation: clickedAffiliation,
          score_band: scoreBand,
        });
        window.trackPromotionSelected?.({
          promotion_id: clickedPromo.id,
          promotion_name: clickedPromo.title || clickedPromo.id,
          creative_name: clickedPromo.badge || clickedPromo.title || clickedPromo.id,
          creative_slot: 'post_calc_wow',
          affiliation: clickedAffiliation,
          item_list_name: tab,
          university: config.id,
          tab,
          score_band: scoreBand,
        });
      },
      onDismiss: (dismissedPromo) => {
        dismissedPromoIds.add(dismissedPromo.id);
        lastResultSignature = '';
        trackEvent('promo_dismissed', {
          promo_id: dismissedPromo.id,
          tab,
          university: config.id,
          affiliation: resolvePromoAffiliation(dismissedPromo.disclosure),
        });
      },
    });
    if (rendered) {
      lastResultSignature = resultSignature;
      lastShownPromoId = promo.id;
      trackEvent('promo_shown', {
        promo_id: promo.id,
        tab,
        university: config.id,
        disclosure: promo.disclosure || '',
        affiliation,
        score_band: scoreBand,
      });
      window.trackPromotionViewed?.({
        promotion_id: promo.id,
        promotion_name: promo.title || promo.id,
        creative_name: promo.badge || promo.title || promo.id,
        creative_slot: 'post_calc_wow',
        affiliation,
        item_list_name: tab,
        university: config.id,
        tab,
        score_band: scoreBand,
      });
    }
  }

  function schedulePersonalPromo(ctx, { immediate = false, forceShuffle = immediate } = {}) {
    if (!promoSlot || isRestoringDraft) return;
    if (promoDebounceTimer !== null) {
      window.clearTimeout(promoDebounceTimer);
      promoDebounceTimer = null;
    }
    if (!ctx || !ctx.ok) {
      clearPersonalPromo();
      return;
    }
    if (immediate) {
      applyPersonalPromo({ ...ctx, forceShuffle });
      return;
    }
    promoDebounceTimer = window.setTimeout(() => {
      promoDebounceTimer = null;
      applyPersonalPromo({ ...ctx, forceShuffle });
    }, 350);
  }

  // 3. Tab Navigation & URL Sync
  const tablist = document.querySelector('[role="tablist"]');
  const tabButtons = Array.from(document.querySelectorAll('[role="tab"][data-tab]'));
  const tabMap = new Map();

  for (const btn of tabButtons) {
    const tabId = btn.dataset.tab;
    const panel = tabId ? document.getElementById(tabId) : null;
    if (tabId && panel) {
      tabMap.set(tabId, { button: btn, panel });
    }
  }

  const availableTabIds = Array.from(tabMap.keys());

  function activateTab(
    rawTabId,
    { updateHistory = false, scroll = false, trackChange = false, trigger = 'click' } = {}
  ) {
    const target = resolveTabId(rawTabId, availableTabIds);
    if (!target) return null;
    const previousTab = pageTab;

    for (const [id, entry] of tabMap.entries()) {
      const selected = id === target;
      entry.button.setAttribute('aria-selected', selected ? 'true' : 'false');
      entry.button.setAttribute('tabindex', selected ? '0' : '-1');
      entry.button.classList.toggle('is-active', selected);
      entry.panel.hidden = !selected;
      entry.panel.classList.toggle('is-active', selected);
    }

    if (scroll) {
      tabMap.get(target)?.button.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }

    if (updateHistory) {
      const url = new URL(window.location.href);
      if (url.searchParams.get('tab') !== target) {
        url.searchParams.set('tab', target);
        window.history.pushState({ tab: target }, '', url.toString());
      }
    }

    pageTab = target;
    syncGamesNavLinks();

    if (trackChange && target !== previousTab) {
      clearPersonalPromo();
      clearCalcTracking();
      trackEvent('tab_change', {
        from_tab: previousTab,
        calculator: target,
        trigger,
        university: config.id,
        ui_version: 'v2',
      });
      trackEvent('page_view', {
        university: config.id,
        calculator: target,
        entry_source: 'tab_switch',
        ui_version: 'v2',
      });
    }

    return target;
  }

  for (const [id, entry] of tabMap.entries()) {
    entry.button.addEventListener('click', () => {
      activateTab(id, { updateHistory: true, scroll: true, trackChange: true });
    });
  }

  if (tablist) {
    tablist.addEventListener('keydown', (e) => {
      const activeButtons = availableTabIds.map((id) => tabMap.get(id).button);
      const currentIdx = activeButtons.indexOf(document.activeElement);
      if (currentIdx === -1 || activeButtons.length === 0) return;

      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % activeButtons.length;
      else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + activeButtons.length) % activeButtons.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = activeButtons.length - 1;

      if (nextIdx !== -1) {
        e.preventDefault();
        const nextBtn = activeButtons[nextIdx];
        nextBtn.focus();
        activateTab(nextBtn.dataset.tab, { updateHistory: true, scroll: true, trackChange: true });
      }
    });
  }

  window.addEventListener('popstate', () => {
    const param = new URLSearchParams(window.location.search).get('tab');
    const target = activateTab(param, {
      updateHistory: false,
      scroll: true,
      trackChange: true,
      trigger: 'popstate',
    });
    if (target && tabButtons.includes(document.activeElement)) {
      tabMap.get(target).button.focus({ preventScroll: true });
    }
  });

  const activeTab = activateTab(initialTabParam, {
    updateHistory: false,
    scroll: false,
    trackChange: false,
  });

  pageTab =
    activeTab ||
    document.querySelector('.mode-tab[aria-current="page"][data-tab]')?.dataset?.tab ||
    'sc';
  syncGamesNavLinks();
  const hasCarryForwardParams =
    (pageTab === 'gc' && (initialSearchParams.has('gpa') || initialSearchParams.has('c'))) ||
    (pageTab === 'target' &&
      (initialSearchParams.has('cgpa') || initialSearchParams.has('credits')));
  const entrySource = hasCarryForwardParams ? 'carry_forward' : 'direct';

  trackEvent('page_view', {
    university: config.id,
    calculator: pageTab,
    entry_source: entrySource,
    ui_version: 'v2',
    referrer: document.referrer,
  });

  document.querySelectorAll('a.mode-tab[href][data-tab]').forEach((link) => {
    if (link.getAttribute('aria-current') === 'page') return;
    link.addEventListener('click', () => {
      trackEvent('tool_nav_clicked', {
        from_tab: pageTab,
        to_tab: link.dataset.tab || '',
        university: config.id,
      });
    });
  });

  // Shared UI & Dynamic Row Helpers
  function setBanner(el, message) {
    if (!el) return;
    el.textContent = message || '';
    el.hidden = !message;
  }

  function hideResult(container, valueEl, metaEl, nextActionsEl) {
    if (container) {
      container.hidden = true;
      container.classList.remove('is-warning');
    }
    if (valueEl) valueEl.textContent = '';
    if (metaEl) metaEl.textContent = '';
    if (nextActionsEl) {
      nextActionsEl.hidden = true;
      nextActionsEl.replaceChildren();
    }
  }

  function showResult(container, valueEl, metaEl, valueText, metaText, { scroll = false, warning = false } = {}) {
    if (valueEl) valueEl.textContent = valueText;
    if (metaEl) metaEl.textContent = metaText;
    if (container) {
      container.classList.toggle('is-warning', Boolean(warning));
      container.hidden = false;
    }
    if (scroll) revealElement(container, { smooth: true });
  }

  function withScoreGameNudge(actions, tab, score) {
    if (typeof buildScoreGameNudge !== 'function') return actions;
    const nudge = buildScoreGameNudge({
      tab,
      score,
      university: config.id,
      contentGroup: bootContentGroup,
    });
    return nudge ? [...actions, nudge] : actions;
  }

  function renderNextActions(container, actions, fromTab) {
    if (!container) return;
    const validActions = Array.isArray(actions) ? actions.filter(Boolean) : [];
    if (validActions.length === 0) {
      container.hidden = true;
      container.replaceChildren();
      return;
    }
    const links = validActions.map((item) => {
      const attrs = {
        class: item.external
          ? 'btn btn-subtle btn-next-step btn-next-step--game'
          : 'btn btn-subtle btn-next-step',
        href: item.href,
      };
      if (item.external) {
        attrs.target = '_blank';
        attrs.rel = 'noopener';
      }
      const link = createEl('a', attrs, item.label);
      link.addEventListener('click', () => {
        trackEvent('next_step_clicked', {
          from_tab: fromTab,
          target_action: item.actionName,
          university: config.id,
        });
        if (item.external && item.gameId) {
          trackEvent('result_game_clicked', {
            from_tab: fromTab,
            game_id: item.gameId,
            variant: item.variant || '',
            university: config.id,
          });
          window.trackPromotionSelected?.({
            promotion_id: 'result_nudge_gaming_hub',
            promotion_name: 'Gaming Hub Result Nudge',
            creative_name: item.gameId,
            creative_slot: 'result_next_actions',
            affiliation: 'raj_chandra',
            university: config.id,
            tab: fromTab,
          });
        }
      });
      return link;
    });
    container.replaceChildren(...links);
    container.hidden = false;
  }

  function revealElement(el, { smooth = false } = {}) {
    if (!el || el.hidden) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    el.scrollIntoView?.({
      behavior: smooth && !reduced ? 'smooth' : 'auto',
      block: 'nearest',
    });
  }

  /** Wires Reset and returns the function that offers an undo, which row removal shares. */
  function wireResetButton(btnId, form, onAfterReset, draft) {
    const btn = document.getElementById(btnId);
    if (!btn || !form) return () => {};
    if (btn.type !== 'reset') {
      btn.addEventListener('click', () => form.reset());
    }

    const note = createEl('p', { class: 'reset-note', hidden: '' });
    const noteText = createEl('span');
    const undoBtn = createEl('button', { type: 'button', class: 'btn btn-subtle' });
    note.append(noteText, undoBtn);
    form.querySelector('.form-actions')?.append(note);
    let undoValues = null;
    let undoneText = '';

    function hideNote() {
      undoValues = null;
      note.hidden = true;
    }

    function offerUndo(values, { message, action, done }) {
      if (!hasDraftValues(values)) return;
      undoValues = values;
      undoneText = done;
      noteText.textContent = message;
      undoBtn.textContent = action;
      note.hidden = false;
      announcer.textContent = `${message} ${action} is available.`;
    }

    undoBtn.addEventListener('click', () => {
      const values = undoValues;
      hideNote();
      draft.restore(values);
      draft.save();
      announcer.textContent = undoneText;
      form.querySelector('input, select')?.focus();
    });
    form.addEventListener('input', hideNote);
    form.addEventListener('change', hideNote);
    form.addEventListener('reset', () => {
      const values = draft.read();
      setTimeout(() => {
        onAfterReset();
        draft.save();
        offerUndo(values, { message: 'Form cleared.', action: 'Undo reset', done: 'Reset undone.' });
      });
    });
    return offerUndo;
  }

  // Unfinished work survives a refresh or a trip to another tool, for this browser tab only.
  function hasDraftValues(values) {
    return Array.isArray(values) && values.some((row) => row.some((value) => value !== ''));
  }

  /**
   * Values are stored as rows of strings. Dynamic-row forms have one entry per row;
   * fixed forms have a single entry holding every input.
   */
  function createDraft(tab, form, { getRows, setRowCount, evaluate }) {
    const key = `${DRAFT_KEY_PREFIX}${config.id}_${tab}`;
    const controlsOf = (row) => Array.from(row.querySelectorAll('input, select'));

    // Selects are stored by label: VIT grades F and N share the value "0".
    function readControl(control) {
      if (control.value === '' || !control.options) return control.value;
      return control.selectedOptions[0].textContent;
    }

    function writeControl(control, value) {
      if (!control.options) {
        control.value = value;
        return;
      }
      const index = Array.from(control.options).findIndex((option) => option.textContent === value);
      control.selectedIndex = Math.max(index, 0);
    }

    function read() {
      return getRows().map((row) => controlsOf(row).map(readControl));
    }

    function save() {
      const values = read();
      safeSessionSet(key, hasDraftValues(values) ? JSON.stringify(values) : '');
    }

    function restore(values) {
      if (!hasDraftValues(values)) return;
      setRowCount?.(values.length);
      getRows().forEach((row, rowIndex) => {
        const controls = controlsOf(row);
        const saved = values[rowIndex] ?? [];
        // Drafts saved before the CAT scale existed are one value short at the start.
        const missing = Math.max(controls.length - saved.length, 0);
        controls.forEach((control, controlIndex) => {
          writeControl(control, saved[controlIndex - missing] ?? '');
        });
      });
      isRestoringDraft = true;
      evaluate({ isSubmit: false });
      isRestoringDraft = false;
      // Restored values never match :user-invalid, so flag out-of-range ones here.
      getRows()
        .flatMap(controlsOf)
        .filter((control) => control.value !== '' && !control.validity.valid)
        .forEach((control) => setControlError(control));
    }

    /** Returns true when a reload or back/forward restored a draft, so link prefills must not overwrite it. */
    function load() {
      try {
        const values = JSON.parse(safeSessionGet(key) || 'null');
        if (!hasDraftValues(values)) return false;
        restore(values);
        const navigation = performance.getEntriesByType('navigation')[0]?.type;
        return navigation === 'reload' || navigation === 'back_forward';
      } catch {
        return false;
      }
    }

    form.addEventListener('input', save);
    form.addEventListener('change', save);
    return { read, save, restore, load };
  }

  /**
   * While the student is still filling a row, keep showing the result for the finished rows.
   * Submitting stays strict: an unfinished row is then reported as an error.
   */
  function calculateRows(calculate, rows, { isSubmit, submitted }) {
    const strict = calculate(rows);
    if (strict.ok || isSubmit || submitted || !strict.invalidRows?.length) {
      return { res: strict, unfinished: [] };
    }
    // Exactly one blank, and the filled value is acceptable once that blank is completed.
    const isUnfinished = (row) => {
      const blanks = Object.keys(row).filter((field) => row[field] === '');
      return blanks.length === 1 && !calculate([{ ...row, [blanks[0]]: 1 }]).invalidRows?.length;
    };
    if (!strict.invalidRows.every((index) => isUnfinished(rows[index]))) {
      return { res: strict, unfinished: [] };
    }
    const live = calculate(rows.filter((row) => !isUnfinished(row)));
    return live.ok
      ? { res: live, unfinished: strict.invalidRows.map((index) => index + 1) }
      : { res: strict, unfinished: [] };
  }

  const ROUNDING_NOTE = ' · Rounded to 2 decimal places';

  function unfinishedNote(unfinished) {
    if (unfinished.length === 0) return '';
    return unfinished.length === 1
      ? ` · row ${unfinished[0]} not counted yet`
      : ` · rows ${unfinished.join(', ')} not counted yet`;
  }

  function renumberRows({ container, addBtn, minRows, maxRows, labelPrefix, idPrefix, fieldSpecs }) {
    const rows = Array.from(container.querySelectorAll('.row-item'));
    rows.forEach((row, index) => {
      const num = index + 1;
      row.dataset.rowIndex = String(index);
      const indexBadge = row.querySelector('.row-index');
      if (indexBadge) {
        indexBadge.textContent = `#${num}`;
        indexBadge.setAttribute('aria-hidden', 'true');
      }

      for (const spec of fieldSpecs) {
        const control = row.querySelector(`[data-field="${spec.key}"]`);
        const label = row.querySelector(`label[data-field-label="${spec.key}"]`);
        const errorEl = row.querySelector(`p[data-field-error="${spec.key}"]`);
        const controlId = `${idPrefix}-${spec.key}-${num}`;
        const errId = `${idPrefix}-${spec.key}-error-${num}`;

        if (label) {
          label.setAttribute('for', controlId);
          label.textContent = `${labelPrefix} ${num} ${spec.labelSuffix}`;
        }
        if (errorEl) errorEl.id = errId;
        if (control) {
          control.id = controlId;
          control.dataset.error = errId;
          if (control.getAttribute('aria-invalid') === 'true') {
            control.setAttribute('aria-describedby', errId);
          }
        }
      }

      const removeBtn = row.querySelector('.btn-remove');
      if (removeBtn) {
        removeBtn.setAttribute('aria-label', `Remove ${labelPrefix} ${num}`);
        removeBtn.disabled = rows.length <= minRows;
      }
    });

    if (addBtn) {
      addBtn.disabled = rows.length >= maxRows;
    }
  }

  // 4. Semester GPA Calculator (#gpa-form)
  const gpaForm = document.getElementById('gpa-form');
  const gpaRowsContainer = document.getElementById('gpa-rows');
  const addCourseBtn = document.getElementById('add-course-btn');
  const gpaErrorBanner = document.getElementById('gpa-form-error');
  const gpaResultBox = document.getElementById('gpa-result');
  const gpaValueEl = document.getElementById('grades');
  const gpaMetaEl = document.getElementById('gpa-meta');
  const gpaNextActionsEl = document.getElementById('gpa-next-actions');

  const gpaFieldSpecs = [
    { key: 'grade', labelSuffix: 'grade' },
    { key: 'credits', labelSuffix: 'credits' },
  ];

  function renumberGpaRows() {
    if (!gpaRowsContainer) return;
    renumberRows({
      container: gpaRowsContainer,
      addBtn: addCourseBtn,
      minRows: GPA_MIN_ROWS,
      maxRows: GPA_MAX_ROWS,
      labelPrefix: 'Course',
      idPrefix: 'gpa',
      fieldSpecs: gpaFieldSpecs,
    });
  }

  function createCourseRow(index) {
    const num = index + 1;
    const row = createEl('div', { class: 'row-item', 'data-row-index': index });
    const rowIndex = createEl('span', { class: 'row-index', 'aria-hidden': 'true' }, `#${num}`);
    const rowFields = createEl('div', { class: 'row-fields' });

    const gradeField = createEl('div', { class: 'field' });
    const gradeLabel = createEl(
      'label',
      { class: 'visually-hidden', for: `gpa-grade-${num}`, 'data-field-label': 'grade' },
      `Course ${num} grade`
    );
    const gradeSelect = createEl('select', {
      id: `gpa-grade-${num}`,
      name: 'grade[]',
      'data-field': 'grade',
      'data-error': `gpa-grade-error-${num}`,
      'aria-invalid': 'false',
    });
    gradeSelect.appendChild(createEl('option', { value: '' }, 'Choose grade'));
    for (const g of config.grades) {
      gradeSelect.appendChild(createEl('option', { value: String(g.points) }, `${g.label} (${g.points})`));
    }
    const gradeError = createEl(
      'p',
      { id: `gpa-grade-error-${num}`, class: 'field-error', 'data-field-error': 'grade' },
      'Choose a grade.'
    );
    gradeField.append(gradeLabel, gradeSelect, gradeError);

    const creditsField = createEl('div', { class: 'field' });
    const creditsLabel = createEl(
      'label',
      { class: 'visually-hidden', for: `gpa-credits-${num}`, 'data-field-label': 'credits' },
      `Course ${num} credits`
    );
    const creditsSelect = createEl('select', {
      id: `gpa-credits-${num}`,
      name: 'credits[]',
      'data-field': 'credits',
      'data-error': `gpa-credits-error-${num}`,
      'aria-invalid': 'false',
    });
    creditsSelect.appendChild(createEl('option', { value: '' }, 'Credits'));
    for (const c of config.credits) {
      creditsSelect.appendChild(createEl('option', { value: String(c) }, String(c)));
    }
    const creditsError = createEl(
      'p',
      { id: `gpa-credits-error-${num}`, class: 'field-error', 'data-field-error': 'credits' },
      'Choose credits.'
    );
    creditsField.append(creditsLabel, creditsSelect, creditsError);

    const removeBtn = createEl(
      'button',
      { type: 'button', class: 'btn btn-subtle btn-icon btn-remove', 'aria-label': `Remove Course ${num}` },
      '×'
    );

    rowFields.append(gradeField, creditsField);
    row.append(rowIndex, rowFields, removeBtn);
    return row;
  }

  function readGpaRows() {
    if (!gpaRowsContainer) return [];
    return Array.from(gpaRowsContainer.querySelectorAll('.row-item')).map((row) => {
      const gradeSelect = row.querySelector('select[data-field="grade"]');
      const creditsSelect = row.querySelector('select[data-field="credits"]');
      return {
        gradeSelect,
        creditsSelect,
        grade: gradeSelect ? gradeSelect.value : '',
        credits: creditsSelect ? creditsSelect.value : '',
      };
    });
  }

  function evaluateGpa({ isSubmit = false } = {}) {
    const entries = readGpaRows();
    const { res, unfinished } = calculateRows(
      calculateGpa,
      entries.map(({ grade, credits }) => ({ grade, credits })),
      { isSubmit, submitted: gpaForm?.dataset.submitted === 'true' }
    );

    if (res.ok) {
      if (gpaForm) delete gpaForm.dataset.submitted;
      entries.forEach(({ gradeSelect, creditsSelect }) => {
        clearErrorState(gradeSelect);
        clearErrorState(creditsSelect);
      });
      setBanner(gpaErrorBanner, '');
      const courseWord = res.courseCount === 1 ? 'course' : 'courses';
      showResult(
        gpaResultBox,
        gpaValueEl,
        gpaMetaEl,
        res.formatted,
        `${res.courseCount} ${courseWord} · ${res.totalCredits} credits${percentageNote(config.id, res)}${ROUNDING_NOTE}${unfinishedNote(unfinished)}`,
        { scroll: isSubmit }
      );
      const gpaActions =
        config.id === 'vit'
          ? [
              {
                label: `Check updated CGPA with ${res.formatted} →`,
                href: `/quick-cgpa/?gpa=${encodeURIComponent(res.formatted)}&c=${encodeURIComponent(res.totalCredits)}`,
                actionName: 'carry_to_quick_cgpa',
              },
              {
                label: 'Can I hit my target CGPA? →',
                href: `/target-cgpa/?cgpa=${encodeURIComponent(res.formatted)}&credits=${encodeURIComponent(res.totalCredits)}&uni=vit&from=semester`,
                actionName: 'plan_target_cgpa',
              },
            ]
          : [
              {
                label: `Check updated CGPA with ${res.formatted} →`,
                href: `${resolveCalculatorHref(config.id, 'gc')}&gpa=${encodeURIComponent(res.formatted)}&c=${encodeURIComponent(res.totalCredits)}`,
                actionName: 'carry_to_quick_cgpa',
              },
              {
                label: 'Can I hit my target CGPA? →',
                href: `/target-cgpa/?cgpa=${encodeURIComponent(res.formatted)}&credits=${encodeURIComponent(res.totalCredits)}&uni=${encodeURIComponent(config.id)}&from=semester`,
                actionName: 'plan_target_cgpa',
              },
            ];
      renderNextActions(gpaNextActionsEl, withScoreGameNudge(gpaActions, 'sc', res.gpa), 'sc');
      schedulePersonalPromo(
        { ok: true, tab: 'sc', result: res.gpa, credits: res.totalCredits },
        { immediate: true, forceShuffle: isSubmit }
      );
      recordCalculation(
        'sc',
        'computed_gpa',
        {
          university: config.id,
          gpa: res.gpa,
          courses: res.courseCount,
          credits: res.totalCredits,
        },
        res.gpa,
        { isSubmit, signature: `${res.gpa}:${res.courseCount}:${res.totalCredits}` }
      );
      return res;
    }

    hideResult(gpaResultBox, gpaValueEl, gpaMetaEl, gpaNextActionsEl);
    clearPersonalPromo();
    clearCalcTracking('sc');

    if (!isSubmit) {
      entries.forEach(({ gradeSelect, creditsSelect, grade, credits }) => {
        if ((grade === '' && credits === '') || (grade !== '' && credits !== '')) {
          clearErrorState(gradeSelect);
          clearErrorState(creditsSelect);
        }
      });
      if (!res.invalidRows?.length || gpaForm?.dataset.submitted !== 'true') {
        setBanner(gpaErrorBanner, '');
      } else {
        setBanner(gpaErrorBanner, res.error);
      }
      return res;
    }

    setBanner(gpaErrorBanner, res.error);
    trackEvent('form_validation_error', {
      calculator: 'sc',
      university: config.id,
      ui_version: 'v2',
      error_count: res.invalidRows?.length || 1,
      error_type: res.invalidRows?.length ? 'partial_or_invalid_row' : 'empty_form',
    });
    let firstInvalid = null;
    if (res.invalidRows?.length) {
      const invalidSet = new Set(res.invalidRows);
      entries.forEach(({ gradeSelect, creditsSelect, grade, credits }, idx) => {
        if (!invalidSet.has(idx)) {
          clearErrorState(gradeSelect);
          clearErrorState(creditsSelect);
          return;
        }
        if (grade === '' && gradeSelect) {
          setControlError(gradeSelect, { showVisual: true, announce: false });
          if (!firstInvalid) firstInvalid = gradeSelect;
        } else {
          clearErrorState(gradeSelect);
        }
        if (credits === '' && creditsSelect) {
          setControlError(creditsSelect, { showVisual: true, announce: false });
          if (!firstInvalid) firstInvalid = creditsSelect;
        } else {
          clearErrorState(creditsSelect);
        }
      });
    } else if (entries[0]?.gradeSelect) {
      firstInvalid = entries[0].gradeSelect;
    }

    if (firstInvalid) firstInvalid.focus();
    else revealElement(gpaErrorBanner);
    return res;
  }

  function setGpaRowCount(count) {
    const total = Math.min(Math.max(count, GPA_MIN_ROWS), GPA_MAX_ROWS);
    gpaRowsContainer.replaceChildren(...Array.from({ length: total }, (_, i) => createCourseRow(i)));
    renumberGpaRows();
  }

  if (gpaRowsContainer && gpaForm) {
    setGpaRowCount(GPA_INITIAL_ROWS);
    const gpaDraft = createDraft('sc', gpaForm, {
      getRows: () => Array.from(gpaRowsContainer.querySelectorAll('.row-item')),
      setRowCount: setGpaRowCount,
      evaluate: evaluateGpa,
    });
    gpaDraft.load();

    gpaRowsContainer.addEventListener('change', (e) => {
      markCalculatorInputStarted('sc');
      const row = e.target?.closest?.('.row-item');
      if (row) {
        const gradeSel = row.querySelector('select[data-field="grade"]');
        const creditsSel = row.querySelector('select[data-field="credits"]');
        if (
          gradeSel &&
          creditsSel &&
          ((gradeSel.value === '' && creditsSel.value === '') ||
            (gradeSel.value !== '' && creditsSel.value !== ''))
        ) {
          clearErrorState(gradeSel);
          clearErrorState(creditsSel);
        }
      }
      evaluateGpa({ isSubmit: false });
    });

    gpaRowsContainer.addEventListener('click', (e) => {
      const removeBtn = e.target?.closest?.('.btn-remove');
      if (!removeBtn) return;
      const rows = Array.from(gpaRowsContainer.querySelectorAll('.row-item'));
      if (rows.length <= GPA_MIN_ROWS) return;
      const targetRow = removeBtn.closest('.row-item');
      const idx = rows.indexOf(targetRow);
      const before = gpaDraft.read();
      const hadValues = hasDraftValues([before[idx]]);
      targetRow.remove();
      renumberGpaRows();
      const updatedRows = gpaRowsContainer.querySelectorAll('.row-item');
      trackEvent('row_removed', {
        calculator: 'sc',
        row_count: updatedRows.length,
        university: config.id,
      });
      updatedRows[Math.min(idx, updatedRows.length - 1)]
        ?.querySelector('select[data-field="grade"]')
        ?.focus();
      evaluateGpa({ isSubmit: false });
      gpaDraft.save();
      if (hadValues) {
        offerGpaUndo(before, {
          message: `Course ${idx + 1} removed.`,
          action: 'Undo remove',
          done: `Course ${idx + 1} is back.`,
        });
      }
    });

    if (addCourseBtn) {
      addCourseBtn.addEventListener('click', () => {
        const rows = gpaRowsContainer.querySelectorAll('.row-item');
        if (rows.length >= GPA_MAX_ROWS) return;
        const newRow = createCourseRow(rows.length);
        gpaRowsContainer.appendChild(newRow);
        renumberGpaRows();
        trackEvent('row_added', {
          calculator: 'sc',
          row_count: rows.length + 1,
          university: config.id,
        });
        newRow.querySelector('select[data-field="grade"]')?.focus();
        gpaDraft.save();
      });
    }

    gpaForm.addEventListener('submit', (e) => {
      e.preventDefault();
      gpaForm.dataset.submitted = 'true';
      evaluateGpa({ isSubmit: true });
    });

    const offerGpaUndo = wireResetButton('reset-gpa-btn', gpaForm, () => {
      setBanner(gpaErrorBanner, '');
      hideResult(gpaResultBox, gpaValueEl, gpaMetaEl, gpaNextActionsEl);
      clearPersonalPromo();
      clearCalcTracking('sc');
      resetCalculatorInputTracking('sc');
      trackEvent('calculator_reset', { calculator: 'sc', university: config.id });
    }, gpaDraft);
  }

  // 5. Quick CGPA Calculator (#quick-cgpa-form)
  const quickForm = document.getElementById('quick-cgpa-form');
  const tcInput = document.getElementById('tc');
  const cgpaInput = document.getElementById('cgpa');
  const cInput = document.getElementById('c');
  const gpaInput = document.getElementById('gpa');
  const quickPrefillNote = document.getElementById('quick-prefill-note');
  const quickErrorBanner = document.getElementById('quick-cgpa-error');
  const quickResultBox = document.getElementById('cgpa-result');
  const quickValueEl = document.getElementById('cgpa-msg');
  const quickMetaEl = document.getElementById('cgpa-meta');
  const quickNextActionsEl = document.getElementById('cgpa-next-actions');

  const quickFieldMap = {
    prevCredits: tcInput,
    prevCgpa: cgpaInput,
    semCredits: cInput,
    semGpa: gpaInput,
  };

  function evaluateQuickCgpa({ isSubmit = false } = {}) {
    const inputs = Object.values(quickFieldMap).filter(Boolean);
    const allBlank = inputs.every((el) => !el.validity?.badInput && el.value === '');

    if (!isSubmit && allBlank) {
      hideResult(quickResultBox, quickValueEl, quickMetaEl);
      clearPersonalPromo();
      clearCalcTracking('gc');
      if (quickForm?.dataset.submitted !== 'true') {
        setBanner(quickErrorBanner, '');
      }
      return { ok: false };
    }

    const res = calculateQuickCgpa({
      prevCredits: readNumberInput(tcInput),
      prevCgpa: readNumberInput(cgpaInput),
      semCredits: readNumberInput(cInput),
      semGpa: readNumberInput(gpaInput),
    });

    if (res.ok) {
      inputs.forEach((el) => {
        if (el.validity?.valid) el.classList.remove('user-invalid-fallback');
        syncAria(el, false);
      });
      setBanner(quickErrorBanner, '');
      showResult(
        quickResultBox,
        quickValueEl,
        quickMetaEl,
        res.formatted,
        `${res.totalCredits} total credits${percentageNote(config.id, res)}${ROUNDING_NOTE}`,
        { scroll: isSubmit }
      );
      const quickActions = [
        {
          label: `Can I reach my target CGPA from ${res.formatted}? →`,
          href: `/target-cgpa/?cgpa=${encodeURIComponent(res.formatted)}&credits=${encodeURIComponent(res.totalCredits)}&uni=${encodeURIComponent(config.id)}`,
          actionName: 'plan_target_cgpa',
        },
      ];
      if (config.id === 'vit') {
        quickActions.push({
          label: 'Calculate Semester GPA →',
          href: resolveCalculatorHref(config.id, 'sc'),
          actionName: 'go_to_semester_gpa',
        });
      }
      renderNextActions(quickNextActionsEl, withScoreGameNudge(quickActions, 'gc', res.cgpa), 'gc');
      schedulePersonalPromo(
        { ok: true, tab: 'gc', result: res.cgpa, credits: res.totalCredits },
        { immediate: isSubmit }
      );
      recordCalculation(
        'gc',
        'computed_qcc',
        {
          university: config.id,
          cgpa: res.cgpa,
          totalCredits: res.totalCredits,
        },
        res.cgpa,
        { isSubmit, signature: `${res.cgpa}:${res.totalCredits}` }
      );
      return res;
    }

    hideResult(quickResultBox, quickValueEl, quickMetaEl, quickNextActionsEl);
    clearPersonalPromo();
    clearCalcTracking('gc');
    if (!isSubmit) return res;

    setBanner(quickErrorBanner, res.error);
    const isZeroTotalCredits =
      res.invalidFields?.includes('prevCredits') &&
      res.invalidFields?.includes('semCredits') &&
      String(res.error || '').toLowerCase().includes('greater than 0');
    trackEvent('form_validation_error', {
      calculator: 'gc',
      university: config.id,
      ui_version: 'v2',
      error_count: res.invalidFields?.length || 1,
      error_type: isZeroTotalCredits ? 'zero_total_credits' : 'invalid_or_missing_field',
      first_invalid_field: res.invalidFields?.[0] || '',
    });
    let firstInvalid = null;
    const invalidSet = new Set(res.invalidFields || []);

    for (const [key, el] of Object.entries(quickFieldMap)) {
      if (!el) continue;
      if (invalidSet.has(key)) {
        setControlError(el, { showVisual: !el.validity.valid, announce: false });
        if (!firstInvalid) firstInvalid = el;
      } else if (el.validity.valid) {
        clearErrorState(el);
      }
    }

    if (firstInvalid) firstInvalid.focus();
    else revealElement(quickErrorBanner);
    return res;
  }

  if (quickForm) {
    const quickDraft = createDraft('gc', quickForm, {
      getRows: () => [quickForm],
      evaluate: evaluateQuickCgpa,
    });
    const keepQuickDraft = quickDraft.load();
    const handleQuickChange = () => {
      markCalculatorInputStarted('gc');
      if (tcInput && cInput && tcInput.validity.valid && cInput.validity.valid) {
        if (Number(tcInput.value) + Number(cInput.value) > 0) {
          if (tcInput.getAttribute('aria-invalid') === 'true') clearErrorState(tcInput);
          if (cInput.getAttribute('aria-invalid') === 'true') clearErrorState(cInput);
        }
      }
      evaluateQuickCgpa({ isSubmit: false });
    };

    quickForm.addEventListener('input', handleQuickChange);
    quickForm.addEventListener('change', handleQuickChange);

    quickForm.addEventListener('submit', (e) => {
      e.preventDefault();
      quickForm.dataset.submitted = 'true';
      evaluateQuickCgpa({ isSubmit: true });
    });

    wireResetButton('reset-qcc-btn', quickForm, () => {
      setBanner(quickErrorBanner, '');
      setBanner(quickPrefillNote, '');
      hideResult(quickResultBox, quickValueEl, quickMetaEl, quickNextActionsEl);
      clearPersonalPromo();
      clearCalcTracking('gc');
      resetCalculatorInputTracking('gc');
      trackEvent('calculator_reset', { calculator: 'gc', university: config.id });
    }, quickDraft);

    try {
      const qParams = new URLSearchParams(keepQuickDraft ? '' : window.location.search);
      const qGpa = Number(qParams.get('gpa'));
      const qCredits = Number(qParams.get('c'));
      const hasGpa = qParams.has('gpa') && Number.isFinite(qGpa) && qGpa >= 0 && qGpa <= 10;
      const hasCred = qParams.has('c') && Number.isFinite(qCredits) && qCredits >= 0 && qCredits <= 39;
      if (hasGpa || hasCred) {
        // Replace the pair together so one semester's GPA never meets another's credits.
        if (gpaInput) gpaInput.value = hasGpa ? String(qGpa) : '';
        if (cInput) cInput.value = hasCred ? String(qCredits) : '';
        isRestoringDraft = true;
        evaluateQuickCgpa({ isSubmit: false });
        isRestoringDraft = false;
        quickDraft.save();
      }
      if ((hasGpa || hasCred) && quickPrefillNote) {
        const parts = [];
        if (hasGpa) parts.push(`${qGpa.toFixed(2)} GPA`);
        if (hasCred) parts.push(`${qCredits} credits`);
        setBanner(
          quickPrefillNote,
          `Carried forward from Semester GPA (${parts.join(' · ')}) — enter your prior completed credits and CGPA below.`
        );
        trackEvent('prefill_applied', {
          calculator: 'gc',
          university: config.id,
          source_params: hasGpa && hasCred ? 'gpa_credits' : hasGpa ? 'gpa' : 'credits',
        });
      }
    } catch {
      // Ignore query prefill errors
    }
  }

  // 6. Expected Marks Calculator (#expected-marks-form, VIT only)
  const ecForm = document.getElementById('expected-marks-form');
  const ecFieldMap = {
    cat1: document.getElementById('cat1'),
    cat2: document.getElementById('cat2'),
    da: document.getElementById('da'),
    al: document.getElementById('al'),
    lab: document.getElementById('lab'),
    jComp: document.getElementById('j-comp'),
    fat: document.getElementById('fat'),
    goal: document.getElementById('goal-total'),
  };
  const ecErrorBanner = document.getElementById('ec-form-error');
  const ecResultBox = document.getElementById('marks-result');
  const ecValueEl = document.getElementById('marks');
  const ecMetaEl = document.getElementById('marks-meta');
  const ecNextActionsEl = document.getElementById('marks-next-actions');

  const ecLabelEl = ecResultBox?.querySelector('.result-label');
  const ecDefaultLabel = ecLabelEl?.textContent || '';

  function describeRequiredFat(res, goal) {
    if (res.status === 'impossible') {
      return {
        label: 'Highest total you can still reach',
        value: res.maxTotalFormatted,
        text: `${goal} is out of reach: it needs more than 100 in FAT`,
      };
    }
    return {
      label: 'FAT marks you need',
      value: String(res.requiredFat),
      text:
        res.status === 'already_achieved'
          ? `Your other marks already reach ${goal}. Any minimum FAT mark your college sets still applies`
          : `Out of 100, to reach a total of ${goal}`,
    };
  }

  // The default (30) is the blank option, so an untouched form still counts as empty.
  const catMaxSelect = document.getElementById('cat-max');

  function applyCatScale() {
    const catMax = catMaxSelect?.value || '30';
    for (const [field, name] of [['cat1', 'CAT 1'], ['cat2', 'CAT 2']]) {
      const input = ecFieldMap[field];
      if (!input || input.max === catMax) continue;
      input.max = catMax;
      document.getElementById(`${field}-hint`).textContent = `Required · 0 to ${catMax}`;
      document.getElementById(`${field}-error`).textContent = `Enter ${name} marks between 0 and ${catMax}.`;
      if (input.value === '') continue;
      if (!input.validity.valid) setControlError(input);
      else clearErrorState(input);
    }
    return catMax;
  }

  function evaluateExpectedMarks({ isSubmit = false } = {}) {
    const catMax = applyCatScale();
    const inputs = Object.values(ecFieldMap).filter(Boolean);
    const allBlank = inputs.every((el) => !el.validity?.badInput && el.value === '');

    if (!isSubmit && allBlank) {
      hideResult(ecResultBox, ecValueEl, ecMetaEl);
      clearPersonalPromo();
      clearCalcTracking('ec');
      if (ecForm?.dataset.submitted !== 'true') {
        setBanner(ecErrorBanner, '');
      }
      return { ok: false };
    }

    const marks = Object.fromEntries(
      Object.entries(ecFieldMap).map(([key, el]) => [key, readNumberInput(el)])
    );
    marks.catMax = catMax;
    const findFat = marks.fat === '' && marks.goal !== '';
    const res = findFat ? calculateRequiredFat(marks) : calculateExpectedMarks(marks);

    if (res.ok) {
      inputs.forEach((el) => {
        if (el.validity?.valid) el.classList.remove('user-invalid-fallback');
        syncAria(el, false);
      });
      setBanner(ecErrorBanner, '');
      const goal = Number(marks.goal);
      const score = findFat ? goal : res.marks;
      const view = findFat
        ? describeRequiredFat(res, goal)
        : { label: ecDefaultLabel, value: res.formatted, text: '' };
      if (ecLabelEl) ecLabelEl.textContent = view.label;
      showResult(
        ecResultBox,
        ecValueEl,
        ecMetaEl,
        view.value,
        `${view.text ? `${view.text} · ` : ''}Internals: ${res.internals}/60 · ${res.modeLabel}`,
        { scroll: isSubmit, warning: res.status === 'impossible' }
      );
      const ecActions = [
        {
          label: 'See how this impacts Semester GPA →',
          href: '/',
          actionName: 'go_to_semester_gpa',
        },
        {
          label: 'Can I still reach my target CGPA? →',
          href: '/target-cgpa/?uni=vit',
          actionName: 'plan_target_cgpa',
        },
      ];
      renderNextActions(ecNextActionsEl, withScoreGameNudge(ecActions, 'ec', score), 'ec');
      schedulePersonalPromo({ ok: true, tab: 'ec', result: score }, { immediate: isSubmit });
      recordCalculation(
        'ec',
        'computed_emc',
        {
          university: config.id,
          ...(findFat
            ? { calc_mode: 'required_fat', goal, required_fat: res.requiredFat }
            : { marks: res.marks }),
          internals: res.internals,
          mode: res.modeLabel,
        },
        score,
        {
          isSubmit,
          signature: findFat
            ? `required_fat:${goal}:${res.requiredFat}:${res.internals}:${res.modeLabel}`
            : `${res.marks}:${res.internals}:${res.modeLabel}`,
        }
      );
      return res;
    }

    hideResult(ecResultBox, ecValueEl, ecMetaEl, ecNextActionsEl);
    clearPersonalPromo();
    clearCalcTracking('ec');
    if (!isSubmit) return res;

    setBanner(ecErrorBanner, res.error);
    trackEvent('form_validation_error', {
      calculator: 'ec',
      university: config.id,
      ui_version: 'v2',
      error_count: res.invalidFields?.length || 1,
      error_type: 'invalid_or_missing_field',
      first_invalid_field: res.invalidFields?.[0] || '',
    });
    let firstInvalid = null;
    const invalidSet = new Set(res.invalidFields || []);

    for (const [key, el] of Object.entries(ecFieldMap)) {
      if (!el) continue;
      if (invalidSet.has(key)) {
        setControlError(el, { showVisual: true, announce: false });
        if (!firstInvalid) firstInvalid = el;
      } else if (el.validity.valid) {
        clearErrorState(el);
      }
    }

    // Every marks field shows its own message, so the banner would only repeat it.
    if (firstInvalid) setBanner(ecErrorBanner, '');
    if (firstInvalid) firstInvalid.focus();
    else revealElement(ecErrorBanner);
    return res;
  }

  if (ecForm) {
    const ecDraft = createDraft('ec', ecForm, {
      getRows: () => [ecForm],
      evaluate: evaluateExpectedMarks,
    });
    ecDraft.load();
    const handleEcChange = () => {
      markCalculatorInputStarted('ec');
      evaluateExpectedMarks({ isSubmit: false });
    };
    ecForm.addEventListener('input', handleEcChange);
    ecForm.addEventListener('change', handleEcChange);

    ecForm.addEventListener('submit', (e) => {
      e.preventDefault();
      ecForm.dataset.submitted = 'true';
      evaluateExpectedMarks({ isSubmit: true });
    });

    wireResetButton('reset-ec-btn', ecForm, () => {
      applyCatScale();
      setBanner(ecErrorBanner, '');
      hideResult(ecResultBox, ecValueEl, ecMetaEl, ecNextActionsEl);
      clearPersonalPromo();
      clearCalcTracking('ec');
      resetCalculatorInputTracking('ec');
      trackEvent('calculator_reset', { calculator: 'ec', university: config.id });
    }, ecDraft);
  }

  // 7. All-Semester CGPA Calculator (#all-sem-form)
  const allSemForm = document.getElementById('all-sem-form');
  const semRowsContainer = document.getElementById('sem-rows');
  const addSemBtn = document.getElementById('add-sem-btn');
  const allSemErrorBanner = document.getElementById('all-sem-error');
  const allSemResultBox = document.getElementById('fcgpa-result');
  const allSemValueEl = document.getElementById('fcgpa');
  const allSemMetaEl = document.getElementById('fcgpa-meta');
  const allSemNextActionsEl = document.getElementById('fcgpa-next-actions');

  const semFieldSpecs = [
    { key: 'gpa', labelSuffix: 'GPA' },
    { key: 'credits', labelSuffix: 'credits' },
  ];

  function renumberSemRows() {
    if (!semRowsContainer) return;
    renumberRows({
      container: semRowsContainer,
      addBtn: addSemBtn,
      minRows: SEM_MIN_ROWS,
      maxRows: SEM_MAX_ROWS,
      labelPrefix: 'Semester',
      idPrefix: 'sem',
      fieldSpecs: semFieldSpecs,
    });
  }

  function createSemesterRow(index) {
    const num = index + 1;
    const row = createEl('div', { class: 'row-item', 'data-row-index': index });
    const rowIndex = createEl('span', { class: 'row-index', 'aria-hidden': 'true' }, `#${num}`);
    const rowFields = createEl('div', { class: 'row-fields' });

    const gpaField = createEl('div', { class: 'field' });
    const gpaLabel = createEl(
      'label',
      { class: 'visually-hidden', for: `sem-gpa-${num}`, 'data-field-label': 'gpa' },
      `Semester ${num} GPA`
    );
    const gpaEl = createEl('input', {
      type: 'number',
      id: `sem-gpa-${num}`,
      name: 'semGpa[]',
      'data-field': 'gpa',
      inputmode: 'decimal',
      step: 'any',
      min: '0',
      max: '10',
      placeholder: config.id === 'manipal' ? 'GPA' : 'GPA (0–10)',
      'data-error': `sem-gpa-error-${num}`,
      'aria-invalid': 'false',
    });
    const gpaError = createEl(
      'p',
      { id: `sem-gpa-error-${num}`, class: 'field-error', 'data-field-error': 'gpa' },
      'Enter a GPA between 0 and 10.'
    );
    gpaField.append(gpaLabel, gpaEl, gpaError);

    const creditsField = createEl('div', { class: 'field' });
    const creditsLabel = createEl(
      'label',
      { class: 'visually-hidden', for: `sem-credits-${num}`, 'data-field-label': 'credits' },
      `Semester ${num} credits`
    );
    const creditsEl = createEl('input', {
      type: 'number',
      id: `sem-credits-${num}`,
      name: 'semCredits[]',
      'data-field': 'credits',
      inputmode: 'decimal',
      step: 'any',
      min: '0',
      max: '39',
      placeholder: config.id === 'manipal' ? 'Credits' : 'Credits (0–39)',
      'data-error': `sem-credits-error-${num}`,
      'aria-invalid': 'false',
    });
    const creditsError = createEl(
      'p',
      { id: `sem-credits-error-${num}`, class: 'field-error', 'data-field-error': 'credits' },
      'Enter credits between 0 and 39.'
    );
    creditsField.append(creditsLabel, creditsEl, creditsError);

    const removeBtn = createEl(
      'button',
      { type: 'button', class: 'btn btn-subtle btn-icon btn-remove', 'aria-label': `Remove Semester ${num}` },
      '×'
    );

    rowFields.append(gpaField, creditsField);
    row.append(rowIndex, rowFields, removeBtn);
    return row;
  }

  function readSemRows() {
    if (!semRowsContainer) return [];
    return Array.from(semRowsContainer.querySelectorAll('.row-item')).map((row) => {
      const gpaEl = row.querySelector('input[data-field="gpa"]');
      const creditsEl = row.querySelector('input[data-field="credits"]');
      return {
        gpaEl,
        creditsEl,
        gpa: readNumberInput(gpaEl),
        credits: readNumberInput(creditsEl),
      };
    });
  }

  function evaluateAllSem({ isSubmit = false } = {}) {
    const entries = readSemRows();
    const { res, unfinished } = calculateRows(
      calculateAllSemCgpa,
      entries.map(({ gpa, credits }) => ({ gpa, credits })),
      { isSubmit, submitted: allSemForm?.dataset.submitted === 'true' }
    );

    if (res.ok) {
      if (allSemForm) delete allSemForm.dataset.submitted;
      entries.forEach(({ gpaEl, creditsEl }) => {
        if (gpaEl?.validity.valid) clearErrorState(gpaEl);
        if (creditsEl?.validity.valid) clearErrorState(creditsEl);
      });
      setBanner(allSemErrorBanner, '');
      const semWord = res.semesterCount === 1 ? 'semester' : 'semesters';
      showResult(
        allSemResultBox,
        allSemValueEl,
        allSemMetaEl,
        res.formatted,
        `${res.semesterCount} ${semWord} · ${res.totalCredits} credits${percentageNote(config.id, res)}${ROUNDING_NOTE}${unfinishedNote(unfinished)}`,
        { scroll: isSubmit }
      );
      const allSemActions = [
        {
          label: `Can I reach my target CGPA from ${res.formatted}? →`,
          href: `/target-cgpa/?cgpa=${encodeURIComponent(res.formatted)}&credits=${encodeURIComponent(res.totalCredits)}&uni=${encodeURIComponent(config.id)}`,
          actionName: 'plan_target_cgpa',
        },
      ];
      if (config.id === 'vit') {
        allSemActions.push({
          label: 'Calculate Semester GPA →',
          href: resolveCalculatorHref(config.id, 'sc'),
          actionName: 'go_to_semester_gpa',
        });
      }
      renderNextActions(allSemNextActionsEl, withScoreGameNudge(allSemActions, 'fc', res.cgpa), 'fc');
      schedulePersonalPromo(
        { ok: true, tab: 'fc', result: res.cgpa, credits: res.totalCredits },
        { immediate: isSubmit }
      );
      recordCalculation(
        'fc',
        'computed_ascc',
        {
          university: config.id,
          cgpa: res.cgpa,
          semesters: res.semesterCount,
          totalCredits: res.totalCredits,
        },
        res.cgpa,
        { isSubmit, signature: `${res.cgpa}:${res.semesterCount}:${res.totalCredits}` }
      );
      return res;
    }

    hideResult(allSemResultBox, allSemValueEl, allSemMetaEl, allSemNextActionsEl);
    clearPersonalPromo();
    clearCalcTracking('fc');

    if (!isSubmit) {
      entries.forEach(({ gpaEl, creditsEl, gpa, credits }) => {
        if ((gpa === '' && credits === '') || (gpa !== '' && credits !== '')) {
          if (gpaEl?.validity.valid) clearErrorState(gpaEl);
          if (creditsEl?.validity.valid) clearErrorState(creditsEl);
        }
      });
      if (!res.invalidRows?.length || allSemForm?.dataset.submitted !== 'true') {
        setBanner(allSemErrorBanner, '');
      } else {
        setBanner(allSemErrorBanner, res.error);
      }
      return res;
    }

    setBanner(allSemErrorBanner, res.error);
    const fcErrorType = !res.invalidRows?.length
      ? 'empty_form'
      : String(res.error || '').toLowerCase().includes('both')
        ? 'partial_row'
        : 'out_of_range';
    trackEvent('form_validation_error', {
      calculator: 'fc',
      university: config.id,
      ui_version: 'v2',
      error_count: res.invalidRows?.length || 1,
      error_type: fcErrorType,
    });
    let firstInvalid = null;

    if (res.invalidRows?.length) {
      const invalidSet = new Set(res.invalidRows);
      entries.forEach(({ gpaEl, creditsEl, gpa, credits }, idx) => {
        if (!invalidSet.has(idx)) {
          if (gpaEl?.validity.valid) clearErrorState(gpaEl);
          if (creditsEl?.validity.valid) clearErrorState(creditsEl);
          return;
        }

        const gpaNum = Number(gpa);
        const creditsNum = Number(credits);
        const gpaBad =
          (gpa === '' && credits !== '') ||
          gpa === '__BAD_INPUT__' ||
          (gpa !== '' && (!Number.isFinite(gpaNum) || gpaNum < 0 || gpaNum > 10));
        const creditsBad =
          (credits === '' && gpa !== '') ||
          credits === '__BAD_INPUT__' ||
          (credits !== '' && (!Number.isFinite(creditsNum) || creditsNum < 0 || creditsNum > 39));

        if (gpaBad && gpaEl) {
          setControlError(gpaEl, { showVisual: true, announce: false });
          if (!firstInvalid) firstInvalid = gpaEl;
        } else if (gpaEl?.validity.valid) {
          clearErrorState(gpaEl);
        }

        if (creditsBad && creditsEl) {
          setControlError(creditsEl, { showVisual: true, announce: false });
          if (!firstInvalid) firstInvalid = creditsEl;
        } else if (creditsEl?.validity.valid) {
          clearErrorState(creditsEl);
        }
      });
    } else if (entries[0]?.gpaEl) {
      firstInvalid = entries[0].gpaEl;
    }

    if (firstInvalid) firstInvalid.focus();
    else revealElement(allSemErrorBanner);
    return res;
  }

  function setSemRowCount(count) {
    const total = Math.min(Math.max(count, SEM_MIN_ROWS), SEM_MAX_ROWS);
    semRowsContainer.replaceChildren(...Array.from({ length: total }, (_, i) => createSemesterRow(i)));
    renumberSemRows();
  }

  if (semRowsContainer && allSemForm) {
    setSemRowCount(SEM_INITIAL_ROWS);
    const semDraft = createDraft('fc', allSemForm, {
      getRows: () => Array.from(semRowsContainer.querySelectorAll('.row-item')),
      setRowCount: setSemRowCount,
      evaluate: evaluateAllSem,
    });
    semDraft.load();

    const handleSemChange = (e) => {
      markCalculatorInputStarted('fc');
      const row = e.target?.closest?.('.row-item');
      if (row) {
        const gpaEl = row.querySelector('input[data-field="gpa"]');
        const creditsEl = row.querySelector('input[data-field="credits"]');
        if (gpaEl && creditsEl) {
          const gVal = readNumberInput(gpaEl);
          const cVal = readNumberInput(creditsEl);
          if ((gVal === '' && cVal === '') || (gVal !== '' && cVal !== '')) {
            if (gpaEl.validity.valid) clearErrorState(gpaEl);
            if (creditsEl.validity.valid) clearErrorState(creditsEl);
          }
        }
      }
      evaluateAllSem({ isSubmit: false });
    };

    semRowsContainer.addEventListener('input', handleSemChange);
    semRowsContainer.addEventListener('change', handleSemChange);

    semRowsContainer.addEventListener('click', (e) => {
      const removeBtn = e.target?.closest?.('.btn-remove');
      if (!removeBtn) return;
      const rows = Array.from(semRowsContainer.querySelectorAll('.row-item'));
      if (rows.length <= SEM_MIN_ROWS) return;
      const targetRow = removeBtn.closest('.row-item');
      const idx = rows.indexOf(targetRow);
      const before = semDraft.read();
      const hadValues = hasDraftValues([before[idx]]);
      targetRow.remove();
      renumberSemRows();
      const updatedRows = semRowsContainer.querySelectorAll('.row-item');
      trackEvent('row_removed', {
        calculator: 'fc',
        row_count: updatedRows.length,
        university: config.id,
      });
      updatedRows[Math.min(idx, updatedRows.length - 1)]
        ?.querySelector('input[data-field="gpa"]')
        ?.focus();
      evaluateAllSem({ isSubmit: false });
      semDraft.save();
      if (hadValues) {
        offerSemUndo(before, {
          message: `Semester ${idx + 1} removed.`,
          action: 'Undo remove',
          done: `Semester ${idx + 1} is back.`,
        });
      }
    });

    if (addSemBtn) {
      addSemBtn.addEventListener('click', () => {
        const rows = semRowsContainer.querySelectorAll('.row-item');
        if (rows.length >= SEM_MAX_ROWS) return;
        const newRow = createSemesterRow(rows.length);
        semRowsContainer.appendChild(newRow);
        renumberSemRows();
        trackEvent('row_added', {
          calculator: 'fc',
          row_count: rows.length + 1,
          university: config.id,
        });
        newRow.querySelector('input[data-field="gpa"]')?.focus();
        semDraft.save();
      });
    }

    allSemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      allSemForm.dataset.submitted = 'true';
      evaluateAllSem({ isSubmit: true });
    });

    const offerSemUndo = wireResetButton('reset-fc-btn', allSemForm, () => {
      setBanner(allSemErrorBanner, '');
      hideResult(allSemResultBox, allSemValueEl, allSemMetaEl, allSemNextActionsEl);
      clearPersonalPromo();
      clearCalcTracking('fc');
      resetCalculatorInputTracking('fc');
      trackEvent('calculator_reset', { calculator: 'fc', university: config.id });
    }, semDraft);
  }

  // 7b. Target CGPA Planner (#target-cgpa-form)
  const targetForm = document.getElementById('target-cgpa-form');
  const targetFieldMap = {
    currentCgpa: document.getElementById('target-current-cgpa'),
    completedCredits: document.getElementById('target-completed-credits'),
    targetCgpa: document.getElementById('target-goal-cgpa'),
    remainingCredits: document.getElementById('target-remaining-credits'),
  };
  const targetPrefillNote = document.getElementById('target-prefill-note');
  const targetErrorBanner = document.getElementById('target-form-error');
  const targetResultBox = document.getElementById('target-result');
  const targetValueEl = document.getElementById('target-required-gpa');
  const targetMetaEl = document.getElementById('target-meta');
  const targetNextActionsEl = document.getElementById('target-next-actions');

  function evaluateTargetCgpa({ isSubmit = false } = {}) {
    const inputs = Object.values(targetFieldMap).filter(Boolean);
    const allBlank = inputs.every((el) => !el.validity?.badInput && el.value === '');

    if (!isSubmit && allBlank) {
      hideResult(targetResultBox, targetValueEl, targetMetaEl, targetNextActionsEl);
      clearPersonalPromo();
      clearCalcTracking('target');
      if (targetForm?.dataset.submitted !== 'true') {
        setBanner(targetErrorBanner, '');
      }
      return { ok: false };
    }

    const res = calculateTargetCgpa({
      currentCgpa: readNumberInput(targetFieldMap.currentCgpa),
      completedCredits: readNumberInput(targetFieldMap.completedCredits),
      targetCgpa: readNumberInput(targetFieldMap.targetCgpa),
      remainingCredits: readNumberInput(targetFieldMap.remainingCredits),
    });

    if (res.ok) {
      inputs.forEach((el) => {
        if (el.validity?.valid) el.classList.remove('user-invalid-fallback');
        syncAria(el, false);
      });
      setBanner(targetErrorBanner, '');

      const isImpossible = res.status === 'impossible';
      const displayVal = isImpossible ? `> 10.00 (${res.formatted})` : res.formatted;
      let metaMsg;
      if (res.status === 'already_achieved') {
        metaMsg = `Already achieved! Even 0.00 GPA keeps your CGPA at or above target across ${res.totalCredits} total credits.`;
      } else if (isImpossible) {
        metaMsg = `Not achievable on a 10-point scale. Max possible CGPA is ${res.maxPossibleFormatted} across ${res.totalCredits} total credits.`;
      } else {
        metaMsg = `Required average GPA across remaining credits · Max possible: ${res.maxPossibleFormatted}`;
      }

      showResult(targetResultBox, targetValueEl, targetMetaEl, displayVal, metaMsg, {
        scroll: isSubmit,
        warning: isImpossible,
      });
      const simLabel = isImpossible
        ? 'Simulate max Semester GPA →'
        : `Simulate ${res.formatted} Semester GPA →`;
      const targetActions = [
        {
          label: simLabel,
          href: resolveCalculatorHref(config.id, 'sc'),
          actionName: 'simulate_semester_gpa',
        },
        {
          label: 'Check Quick CGPA →',
          href: resolveCalculatorHref(config.id, 'gc'),
          actionName: 'go_to_quick_cgpa',
        },
      ];
      renderNextActions(
        targetNextActionsEl,
        withScoreGameNudge(targetActions, 'target', res.requiredGpa),
        'target'
      );
      schedulePersonalPromo(
        { ok: true, tab: 'target', result: res.requiredGpa, credits: res.totalCredits },
        { immediate: isSubmit }
      );
      recordCalculation(
        'target',
        'computed_target_cgpa',
        {
          university: config.id,
          required_gpa: res.requiredGpa,
          target_cgpa: Number(targetFieldMap.targetCgpa?.value || 0),
          remaining_credits: Number(targetFieldMap.remainingCredits?.value || 0),
          status: res.status,
          total_credits: res.totalCredits,
        },
        res.requiredGpa,
        { isSubmit, signature: `${res.requiredGpa}:${res.status}:${res.totalCredits}` }
      );
      return res;
    }

    hideResult(targetResultBox, targetValueEl, targetMetaEl, targetNextActionsEl);
    clearPersonalPromo();
    clearCalcTracking('target');
    if (!isSubmit) return res;

    setBanner(targetErrorBanner, res.error);
    trackEvent('form_validation_error', {
      calculator: 'target',
      university: config.id,
      ui_version: 'v2',
      error_count: res.invalidFields?.length || 1,
      error_type: 'invalid_or_missing_field',
      first_invalid_field: res.invalidFields?.[0] || '',
    });
    let firstInvalid = null;
    const invalidSet = new Set(res.invalidFields || []);
    for (const [key, el] of Object.entries(targetFieldMap)) {
      if (!el) continue;
      if (invalidSet.has(key)) {
        setControlError(el, { showVisual: !el.validity.valid, announce: false });
        if (!firstInvalid) firstInvalid = el;
      } else if (el.validity.valid) {
        clearErrorState(el);
      }
    }
    if (firstInvalid) firstInvalid.focus();
    else revealElement(targetErrorBanner);
    return res;
  }

  if (targetForm) {
    const targetDraft = createDraft('target', targetForm, {
      getRows: () => [targetForm],
      evaluate: evaluateTargetCgpa,
    });
    const keepTargetDraft = targetDraft.load();
    const handleTargetChange = () => {
      markCalculatorInputStarted('target');
      evaluateTargetCgpa({ isSubmit: false });
    };
    targetForm.addEventListener('input', handleTargetChange);
    targetForm.addEventListener('change', handleTargetChange);
    targetForm.addEventListener('submit', (e) => {
      e.preventDefault();
      targetForm.dataset.submitted = 'true';
      evaluateTargetCgpa({ isSubmit: true });
    });

    wireResetButton('reset-target-btn', targetForm, () => {
      setBanner(targetErrorBanner, '');
      setBanner(targetPrefillNote, '');
      hideResult(targetResultBox, targetValueEl, targetMetaEl, targetNextActionsEl);
      clearPersonalPromo();
      clearCalcTracking('target');
      resetCalculatorInputTracking('target');
      trackEvent('calculator_reset', { calculator: 'target', university: config.id });
    }, targetDraft);

    try {
      const tParams = new URLSearchParams(keepTargetDraft ? '' : window.location.search);
      const tCgpa = Number(tParams.get('cgpa'));
      const tCred = Number(tParams.get('credits'));
      const hasCgpa = tParams.has('cgpa') && Number.isFinite(tCgpa) && tCgpa >= 0 && tCgpa <= 10;
      const hasCred = tParams.has('credits') && Number.isFinite(tCred) && tCred >= 0 && tCred <= 300;
      if (hasCgpa || hasCred) {
        const { currentCgpa, completedCredits } = targetFieldMap;
        if (currentCgpa) currentCgpa.value = hasCgpa ? String(tCgpa) : '';
        if (completedCredits) completedCredits.value = hasCred ? String(tCred) : '';
        isRestoringDraft = true;
        evaluateTargetCgpa({ isSubmit: false });
        isRestoringDraft = false;
        targetDraft.save();
      }
      if ((hasCgpa || hasCred) && targetPrefillNote) {
        const parts = [];
        if (hasCgpa) parts.push(`${tCgpa.toFixed(2)} ${tParams.get('from') === 'semester' ? 'GPA' : 'CGPA'}`);
        if (hasCred) parts.push(`${tCred} completed credits`);
        setBanner(
          targetPrefillNote,
          tParams.get('from') === 'semester'
            ? `Carried forward from one semester (${parts.join(' · ')}) — if you have earlier semesters, enter your overall CGPA and total credits instead.`
            : `Carried forward (${parts.join(' · ')}) — set your target CGPA and remaining credits.`
        );
        trackEvent('prefill_applied', {
          calculator: 'target',
          university: config.id,
          source_params: hasCgpa && hasCred ? 'cgpa_credits' : hasCgpa ? 'cgpa' : 'credits',
        });
      }
    } catch {
      // Ignore query prefill errors
    }
  }

  // 8. PWA Install Funnel (Deduplicated), Display Mode, Offline Detection & Legacy UI Toggle
  let deferredPrompt = null;
  let pwaInstallTracked = false;
  const installBtn = document.getElementById('install-app-btn');
  if (installBtn) {
    installBtn.hidden = true;
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      installBtn.hidden = true;
      trackEvent('pwa_install_clicked', { university: config.id, calculator: pageTab });
      try {
        await deferredPrompt.prompt?.();
        const choiceResult = await deferredPrompt.userChoice;
        if (choiceResult?.outcome === 'accepted') {
          if (!pwaInstallTracked) {
            pwaInstallTracked = true;
            trackEvent('pwa_installed', {
              university: config.id,
              source: 'install_button',
              calculator: pageTab,
            });
          }
        } else if (choiceResult?.outcome === 'dismissed') {
          trackEvent('pwa_install_dismissed', { university: config.id, calculator: pageTab });
        }
      } catch {
        // Ignore prompt dismissal errors
      }
      deferredPrompt = null;
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) {
      installBtn.hidden = false;
    }
    trackEvent('pwa_install_prompt_available', { university: config.id, calculator: pageTab });
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) {
      installBtn.hidden = true;
    }
    if (!pwaInstallTracked) {
      pwaInstallTracked = true;
      trackEvent('pwa_installed', {
        university: config.id,
        source: 'browser_prompt',
        calculator: pageTab,
      });
    }
  });

  setUserProperties({
    university: config.id,
    ui_version: 'v2',
    display_mode: currentDisplayMode,
    launch_mode: currentDisplayMode,
    is_pwa: currentIsPwa,
    app_surface: 'app',
  });

  if (safeSessionGet(SESSION_APP_LAUNCHED_KEY) !== '1') {
    safeSessionSet(SESSION_APP_LAUNCHED_KEY, '1');
    trackEvent('App Launched', {
      mode: currentDisplayMode,
      display_mode: currentDisplayMode,
      is_pwa: currentIsPwa,
      launch_source: launchSource,
      university: config.id,
      ui_version: 'v2',
    });
  }

  if (launchSource === 'shortcut' && safeSessionGet(SESSION_SHORTCUT_TRACKED_KEY) !== '1') {
    safeSessionSet(SESSION_SHORTCUT_TRACKED_KEY, '1');
    trackEvent('pwa_shortcut_launch', {
      shortcut: shortcutSlug || pageTab,
      university: config.id,
      display_mode: currentDisplayMode,
    });
  }

  let offlineTracked = false;
  function trackOfflineSession() {
    if (offlineTracked) return;
    offlineTracked = true;
    trackEvent('offline_session', {
      calculator: pageTab,
      university: config.id,
      display_mode: currentDisplayMode,
      is_pwa: currentIsPwa,
    });
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    trackOfflineSession();
  }
  window.addEventListener('offline', trackOfflineSession);

  try {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.get('ui') === 'v2') {
      safeStorageSet(UI_VERSION_STORAGE_KEY, 'v2');
      currentUrl.searchParams.delete('ui');
      window.history.replaceState({}, '', currentUrl.toString());
    }
  } catch {
    // Ignore URL cleanup errors
  }

  const legacyUiLink = document.getElementById('legacy-ui-link');
  if (legacyUiLink) {
    legacyUiLink.addEventListener('click', (e) => {
      e.preventDefault();
      safeStorageSet(UI_VERSION_STORAGE_KEY, 'legacy');
      trackEvent('ui_version_switched', {
        from: 'v2',
        to: 'legacy',
        university: config.id,
      });
      const activeBtn =
        document.querySelector('[role="tab"][aria-selected="true"][data-tab]') ||
        document.querySelector('.mode-tab[aria-current="page"][data-tab]');
      const activeTabId = activeBtn?.dataset?.tab;
      const targetUrl = new URL('/legacy/', window.location.origin);
      if (activeTabId && ['gc', 'ec', 'fc'].includes(activeTabId)) {
        targetUrl.searchParams.set('tab', activeTabId);
      }
      window.location.assign(targetUrl.toString());
    });
  }

  const standaloneQuery = window.matchMedia?.('(display-mode: standalone)');
  standaloneQuery?.addEventListener?.('change', () => {
    const nextMode = detectDisplayMode(window, document);
    currentDisplayMode = nextMode;
    currentIsPwa = nextMode !== 'browser';
    setUserProperties({
      display_mode: nextMode,
      launch_mode: nextMode,
      is_pwa: currentIsPwa,
    });
    if (!window['ga-disable-G-65WDQ61WWG'] && typeof window.gtag === 'function') {
      window.gtag('set', { display_mode: nextMode, is_pwa: currentIsPwa });
    }
    trackEvent('display_mode_changed', {
      mode: nextMode,
      display_mode: nextMode,
      is_pwa: currentIsPwa,
      university: config.id,
    });
  });

  // 9. Lazy-Loaded & Theme-Synced Giscus Comments
  function initGiscusComments() {
    const container = document.getElementById('giscus-container');
    if (!container) return;

    const {
      repo = '',
      repoId = '',
      category = 'General',
      categoryId = '',
      mapping = 'pathname',
      term = '',
      strict = '0',
      reactionsEnabled = '1',
      emitMetadata = '0',
      inputPosition = 'top',
      lang = 'en',
    } = container.dataset;

    if (!repo.trim() || !repoId.trim() || !categoryId.trim()) return;

    let giscusInjected = false;
    const target = document.getElementById('comments-section') || container;

    function injectGiscusScript() {
      if (giscusInjected) return;
      if (container.querySelector('script[src="https://giscus.app/client.js"]')) {
        giscusInjected = true;
        return;
      }
      giscusInjected = true;

      window.addEventListener('message', function onGiscusReady(event) {
        if (event.origin !== 'https://giscus.app' || !event.data?.giscus) return;
        window.removeEventListener('message', onGiscusReady);
        syncGiscusTheme(currentThemeMode);
      });

      const script = document.createElement('script');
      script.src = 'https://giscus.app/client.js';
      script.async = true;
      script.setAttribute('crossorigin', 'anonymous');
      script.setAttribute('data-repo', repo);
      script.setAttribute('data-repo-id', repoId);
      script.setAttribute('data-category', category || 'General');
      script.setAttribute('data-category-id', categoryId);
      script.setAttribute('data-mapping', mapping);
      if (term.trim()) {
        script.setAttribute('data-term', term.trim());
      }
      script.setAttribute('data-strict', strict);
      script.setAttribute('data-reactions-enabled', reactionsEnabled);
      script.setAttribute('data-emit-metadata', emitMetadata);
      script.setAttribute('data-input-position', inputPosition);
      script.setAttribute('data-theme', resolveGiscusTheme(currentThemeMode));
      script.setAttribute('data-lang', lang);
      container.appendChild(script);
      trackEvent('giscus_loaded', {
        university: config.id,
        calculator: pageTab,
        discussion_term: term.trim(),
      });
    }

    if (typeof window.IntersectionObserver === 'function') {
      let giscusViewed = false;
      const viewObs = new window.IntersectionObserver(
        (entries) => {
          if (giscusViewed) return;
          if (entries.some((entry) => entry.isIntersecting)) {
            giscusViewed = true;
            viewObs.disconnect();
            trackEvent('giscus_viewed', {
              university: config.id,
              calculator: pageTab,
              discussion_term: term.trim(),
            });
          }
        },
        { threshold: 0.35 }
      );
      viewObs.observe(target);
    }

    function startObserving() {
      let triggered = false;
      let fallbackTimer = null;
      const runOnce = () => {
        if (triggered) return;
        triggered = true;
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 0;
        const rect = typeof target.getBoundingClientRect === 'function' ? target.getBoundingClientRect() : null;
        const isAlreadyVisible =
          rect &&
          (rect.width > 0 || rect.height > 0) &&
          rect.top <= viewportHeight + 250 &&
          rect.bottom >= -250;

        if (isAlreadyVisible || typeof window.IntersectionObserver !== 'function') {
          injectGiscusScript();
        } else {
          const observer = new window.IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                observer.disconnect();
                injectGiscusScript();
              }
            },
            { rootMargin: '250px' }
          );
          observer.observe(target);
        }
      };

      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(runOnce, { timeout: 1000 });
        fallbackTimer = window.setTimeout(runOnce, 1000);
      } else {
        fallbackTimer = window.setTimeout(runOnce, 150);
      }
    }

    if (document.readyState === 'complete') {
      startObserving();
    } else {
      window.addEventListener('load', startObserving, { once: true });
    }
  }

  // 10. Contribute, Discussions & FAQ Telemetry + Opt-In Quality Display Ad Controller
  const contributeSection = document.getElementById('contribute-section');
  if (contributeSection) {
    contributeSection.addEventListener('click', (e) => {
      const actionEl = e.target?.closest?.('[data-contribute-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.contributeAction;
      if (!action) return;
      trackEvent('contribute_clicked', { action, university: config.id });
    });
  }

  const commentsSection = document.getElementById('comments-section');
  if (commentsSection) {
    commentsSection.addEventListener('click', (e) => {
      const link = e.target?.closest?.('a[href]');
      if (!link) return;
      trackEvent('discussions_clicked', {
        university: config.id,
        link_text: (link.textContent || '').trim(),
      });
    });
  }

  document.querySelectorAll('details.faq-item').forEach((detailsEl) => {
    detailsEl.addEventListener('toggle', () => {
      if (!detailsEl.open) return;
      const question = detailsEl.querySelector('summary')?.textContent?.trim() || '';
      trackEvent('faq_opened', {
        university: config.id,
        question,
      });
    });
  });

  function initDisplayAds() {
    let previewMode = false;
    try {
      previewMode = new URLSearchParams(window.location.search).get('ads') === 'preview';
    } catch {
      previewMode = false;
    }

    let started = false;
    const mountAds = (trigger) => {
      if (started) return;
      started = true;
      import('./ads-manager.js?v=28')
        .then((mod) => {
          mod.initManagedAds({ university: config.id, trigger });
        })
        .catch(() => {
          started = false;
        });
    };

    if (previewMode) {
      mountAds('preview');
      return;
    }

    const scheduleMount = () => {
      if (started) return;
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => mountAds('default_on'), { timeout: 1500 });
        window.setTimeout(() => mountAds('default_on'), 1500);
      } else {
        window.setTimeout(() => mountAds('default_on'), 1500);
      }
    };

    if (document.readyState === 'complete') {
      scheduleMount();
    } else {
      window.addEventListener('load', scheduleMount, { once: true });
    }
  }

  function initAnnouncementBanner() {
    const bannerEl = document.getElementById('announcement-banner');
    if (!bannerEl) return;

    const customAnnouncement = resolveAnnouncementBanner(config.id);
    if (customAnnouncement) {
      bannerEl.removeAttribute('data-ad-managed');
      const annAffiliation = resolvePromoAffiliation(customAnnouncement.disclosure);
      const shown = renderAnnouncementBanner(bannerEl, customAnnouncement, {
        context: { university: config.id, tab: pageTab },
        onCtaClick: (item) => {
          const itemId = item.id || 'custom-announcement';
          trackEvent('announcement_clicked', {
            announcement_id: itemId,
            university: config.id,
            affiliation: annAffiliation,
          });
          window.trackPromotionSelected?.({
            promotion_id: itemId,
            promotion_name: item.text || itemId,
            creative_name: item.badge || 'Announcement',
            creative_slot: 'announcement_banner',
            affiliation: annAffiliation,
            item_list_name: pageTab,
            university: config.id,
            tab: pageTab,
          });
        },
      });
      if (shown) {
        const annId = customAnnouncement.id || 'custom-announcement';
        trackEvent('announcement_shown', {
          announcement_id: annId,
          university: config.id,
          affiliation: annAffiliation,
        });
        window.trackPromotionViewed?.({
          promotion_id: annId,
          promotion_name: customAnnouncement.text || annId,
          creative_name: customAnnouncement.badge || 'Announcement',
          creative_slot: 'announcement_banner',
          affiliation: annAffiliation,
          item_list_name: pageTab,
          university: config.id,
          tab: pageTab,
        });
      }
      return;
    }

    let previewMode = false;
    try {
      previewMode = new URLSearchParams(window.location.search).get('ads') === 'preview';
    } catch {
      previewMode = false;
    }

    if (!previewMode && !ANNOUNCEMENT_BANNER.adFallbackEnabled) {
      bannerEl.removeAttribute('data-ad-managed');
      bannerEl.hidden = true;
    }
  }

  function initSessionMilestones() {
    const thresholds = [60, 180, 300];
    const readSent = () =>
      new Set(
        String(safeSessionGet(SESSION_MILESTONES_KEY) || '')
          .split(',')
          .filter(Boolean)
          .map(Number)
      );

    if (thresholds.every((m) => readSent().has(m))) return;

    let dwellSec = Number(safeSessionGet(SESSION_DWELL_KEY) || 0);
    if (!Number.isFinite(dwellSec) || dwellSec < 0) dwellSec = 0;

    let timerId = null;
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      dwellSec += 5;
      safeSessionSet(SESSION_DWELL_KEY, String(dwellSec));

      const sent = readSent();
      let updated = false;
      for (const m of thresholds) {
        if (dwellSec >= m && !sent.has(m)) {
          sent.add(m);
          updated = true;
          trackEvent('session_milestone', {
            milestone_sec: m,
            calc_count: Number(safeSessionGet(SESSION_CALCS_KEY) || 0),
            university: config.id,
            calculator: pageTab,
          });
        }
      }
      if (updated) {
        safeSessionSet(SESSION_MILESTONES_KEY, Array.from(sent).join(','));
        if (thresholds.every((m) => sent.has(m)) && timerId !== null) {
          window.clearInterval(timerId);
          timerId = null;
        }
      }
    };

    timerId = window.setInterval(tick, 5000);
    window.addEventListener('pagehide', () => {
      safeSessionSet(SESSION_DWELL_KEY, String(dwellSec));
    });
  }

  colorTileFunnel = initColorTileFunnel({
    university: config.id,
    contentGroup: bootContentGroup,
    track: trackEvent,
    trackPromotionSelected: (params) => window.trackPromotionSelected?.(params),
  });

  initAnnouncementBanner();
  initGiscusComments();
  initDisplayAds();
  initSessionMilestones();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
  } else {
    initApp();
  }
}
