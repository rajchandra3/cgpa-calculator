import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  resolveCalculatorHref,
  resolveTabId,
  resolveGiscusTheme,
  percentageNote,
  getScoreBand,
  resolvePageUniversity,
  detectDisplayMode,
  classifyOutboundLink,
} from '../src/js/app.js';
import { UNIVERSITIES } from '../src/js/universities.js?v=2';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function repoFileExists(relPath) {
  return fs.existsSync(path.join(ROOT, relPath));
}

test('PWA manifests are valid JSON, reference existing icons, and use non-UTM pwa_launch URLs', () => {
  const expectations = [
    {
      file: 'manifest/vit.json',
      startUrl: '/?pwa_launch=homescreen',
      shortcutGpa: '/?pwa_launch=shortcut_gpa',
      shortcutQuick: '/quick-cgpa/?pwa_launch=shortcut_quick_cgpa',
      requireTrustCopy: true,
    },
    {
      file: 'manifest/anna.json',
      startUrl: '/college/anna-university.html?pwa_launch=homescreen',
      shortcutGpa: '/college/anna-university.html?tab=sc&pwa_launch=shortcut_gpa',
      shortcutQuick: '/college/anna-university.html?tab=gc&pwa_launch=shortcut_quick_cgpa',
      requireTrustCopy: true,
    },
    {
      file: 'manifest/ktu.json',
      startUrl: '/college/ktu.html?pwa_launch=homescreen',
      shortcutGpa: '/college/ktu.html?tab=sc&pwa_launch=shortcut_gpa',
      shortcutQuick: '/college/ktu.html?tab=gc&pwa_launch=shortcut_quick_cgpa',
      requireTrustCopy: true,
    },
    {
      file: 'manifest/srm.json',
      startUrl: '/college/srm.html?pwa_launch=homescreen',
      shortcutGpa: '/college/srm.html?tab=sc&pwa_launch=shortcut_gpa',
      shortcutQuick: '/college/srm.html?tab=gc&pwa_launch=shortcut_quick_cgpa',
      requireTrustCopy: true,
    },
    {
      file: 'manifest/vtu.json',
      startUrl: '/college/vtu.html?pwa_launch=homescreen',
      shortcutGpa: '/college/vtu.html?tab=sc&pwa_launch=shortcut_gpa',
      shortcutQuick: '/college/vtu.html?tab=gc&pwa_launch=shortcut_quick_cgpa',
      requireTrustCopy: true,
    },
    {
      file: 'manifest/manipal.json',
      startUrl: '/college/manipal.html?pwa_launch=homescreen',
      shortcutGpa: '/college/manipal.html?tab=sc&pwa_launch=shortcut_gpa',
      shortcutQuick: '/college/manipal.html?tab=gc&pwa_launch=shortcut_quick_cgpa',
      requireTrustCopy: true,
    },
  ];

  for (const spec of expectations) {
    const raw = readRepoFile(spec.file);
    assert.doesNotMatch(raw, /utm_source|utm_medium/, `${spec.file} must not contain manifest UTMs`);
    const manifest = JSON.parse(raw);

    assert.equal(manifest.start_url, spec.startUrl, `${spec.file} start_url mismatch`);
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, `${spec.file} needs icons`);
    assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 2, `${spec.file} needs shortcuts`);

    if (spec.requireTrustCopy) {
      assert.match(manifest.description, /1M\+/);
      assert.match(manifest.description, /2017/);
      assert.match(manifest.description, /9\+/);
    }

    assert.equal(manifest.shortcuts[0].url, spec.shortcutGpa, `${spec.file} GPA shortcut URL`);
    assert.equal(manifest.shortcuts[1].url, spec.shortcutQuick, `${spec.file} Quick CGPA shortcut URL`);

    for (const icon of manifest.icons) {
      const diskPath = icon.src.replace(/^\//, '');
      assert.equal(repoFileExists(diskPath), true, `Missing icon referenced in ${spec.file}: ${icon.src}`);
    }

    for (const shortcut of manifest.shortcuts) {
      assert.doesNotMatch(shortcut.url, /tab=(qcc|ascc)/);
      for (const icon of shortcut.icons || []) {
        const diskPath = icon.src.replace(/^\//, '');
        assert.equal(
          repoFileExists(diskPath),
          true,
          `Missing shortcut icon referenced in ${spec.file}: ${icon.src}`
        );
      }
    }
  }
});

test('serviceWorker.js uses cgpa-calculator-v45, precaches 32 existing assets including VIT multi-page routes, /contributors/, pico.min.css, ads-manager.js?v=28, ad-slot-collapse.js, analytics.js?v=29, app.js?v=39, promos.js?v=4, and color-tile-funnel.js?v=3, and uses SWR + normalized network-first', () => {
  assert.equal(repoFileExists('src/css/vendor/pico.min.css'), true, 'Missing src/css/vendor/pico.min.css on disk');
  assert.equal(repoFileExists('src/js/ads-manager.js'), true, 'Missing src/js/ads-manager.js on disk');
  assert.equal(repoFileExists('src/js/promos.js'), true, 'Missing src/js/promos.js on disk');
  assert.equal(repoFileExists('src/js/ad-slot-collapse.js'), true, 'Missing src/js/ad-slot-collapse.js on disk');
  assert.equal(repoFileExists('src/js/color-tile-funnel.js'), true, 'Missing src/js/color-tile-funnel.js on disk');
  assert.equal(repoFileExists('src/images/icons/icon-96x96.png'), true, 'Missing src/images/icons/icon-96x96.png on disk');

  const swSource = readRepoFile('serviceWorker.js');
  assert.match(swSource, /const CACHE_NAME = 'cgpa-calculator-v45'/);
  assert.match(swSource, /caches\.delete/);
  assert.match(swSource, /event\.request\.method !== 'GET'/);
  assert.match(swSource, /requestUrl\.pathname\.startsWith\('\/src\/'\)/);
  assert.match(swSource, /requestUrl\.pathname\.startsWith\('\/manifest\/'\)/);
  assert.match(swSource, /ignoreSearch:\s*true/);
  assert.match(swSource, /const normalizedKey = `\$\{requestUrl\.origin\}\$\{requestUrl\.pathname\}`/);

  const arrayMatch = swSource.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'PRECACHE_URLS array must exist in serviceWorker.js');

  const urls = Array.from(arrayMatch[1].matchAll(/'([^']+)'/g), (m) => m[1]);
  assert.equal(urls.length, 32);
  assert.equal(urls.includes('/src/css/vendor/pico.min.css'), true);
  assert.equal(urls.includes('/src/css/app.css?v=31'), true);
  assert.equal(urls.includes('/src/js/app.js?v=39'), true);
  assert.equal(urls.includes('/src/js/analytics.js?v=29'), true);
  assert.equal(urls.includes('/src/js/ads-manager.js?v=28'), true);
  assert.equal(urls.includes('/src/js/ad-slot-collapse.js'), true);
  assert.equal(urls.includes('/quick-cgpa/'), true);
  assert.equal(urls.includes('/expected-marks/'), true);
  assert.equal(urls.includes('/all-semester-cgpa/'), true);
  assert.equal(urls.includes('/target-cgpa/'), true);
  assert.equal(urls.includes('/contributors/'), true);
  assert.equal(urls.includes('/percentage-converter/'), false);
  assert.equal(urls.includes('/src/js/promos.js?v=4'), true);
  assert.equal(urls.includes('/src/js/color-tile-funnel.js?v=3'), true);
  assert.equal(urls.includes('/src/images/icons/icon-96x96.png'), true);

  for (const urlPath of urls) {
    const cleanPath = urlPath.split('?')[0];
    const diskRel = cleanPath.endsWith('/')
      ? `${cleanPath.replace(/^\//, '')}index.html`
      : cleanPath.replace(/^\//, '');
    assert.equal(repoFileExists(diskRel), true, `serviceWorker precache path missing on disk: ${urlPath}`);
  }
});

test('serviceWorker.js routes static assets stale-while-revalidate and documents network-first with ignoreSearch fallback', async () => {
  const swSource = readRepoFile('serviceWorker.js');
  const listeners = new Map();
  const cacheStore = new Map([
    ['https://cgpa-calculator.rajchandra.me/src/css/app.css', { ok: true, type: 'basic', tag: 'cached-css' }],
    ['https://cgpa-calculator.rajchandra.me/', { ok: true, type: 'basic', tag: 'cached-home' }],
  ]);
  const waitUntilPromises = [];
  const putCalls = [];

  const mockCache = {
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      return cacheStore.get(key) || undefined;
    },
    async put(req, res) {
      const key = typeof req === 'string' ? req : req.url;
      putCalls.push(key);
      cacheStore.set(key, res);
    },
    async addAll() {},
  };

  const mockCaches = {
    async open() {
      return mockCache;
    },
    async match(req, opts = {}) {
      const rawUrl = typeof req === 'string' ? req : req.url;
      if (cacheStore.has(rawUrl)) return cacheStore.get(rawUrl);
      if (opts.ignoreSearch) {
        const stripped = rawUrl.split('?')[0];
        return cacheStore.get(stripped);
      }
      return undefined;
    },
    async keys() {
      return ['cgpa-calculator-v2', 'cgpa-calculator-v3'];
    },
    async delete() {
      return true;
    },
  };

  let fetchBehavior = async (req) => ({
    ok: true,
    type: 'basic',
    tag: `network:${req.url}`,
    clone() {
      return { ok: true, type: 'basic', tag: `cloned:${req.url}` };
    },
  });

  const selfObj = {
    location: { origin: 'https://cgpa-calculator.rajchandra.me' },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };

  vm.runInNewContext(swSource, {
    self: selfObj,
    caches: mockCaches,
    fetch: (req) => fetchBehavior(req),
    URL,
    Promise,
  });

  const onFetch = listeners.get('fetch');
  assert.equal(typeof onFetch, 'function');

  // Non-GET and cross-origin requests are ignored
  let responded = false;
  onFetch({
    request: { method: 'POST', url: 'https://cgpa-calculator.rajchandra.me/' },
    respondWith() {
      responded = true;
    },
  });
  assert.equal(responded, false);

  onFetch({
    request: { method: 'GET', url: 'https://giscus.app/client.js' },
    respondWith() {
      responded = true;
    },
  });
  assert.equal(responded, false);

  // Static /src/* asset returns cached immediately (SWR) and updates cache in background
  let swrPromise;
  onFetch({
    request: { method: 'GET', url: 'https://cgpa-calculator.rajchandra.me/src/css/app.css' },
    waitUntil(p) {
      waitUntilPromises.push(p);
    },
    respondWith(p) {
      swrPromise = p;
    },
  });
  const swrRes = await swrPromise;
  assert.equal(swrRes.tag, 'cached-css');
  await Promise.all(waitUntilPromises);
  assert.equal(putCalls.includes('https://cgpa-calculator.rajchandra.me/src/css/app.css'), true);

  // Network-first document caching normalizes volatile query strings to origin + pathname
  let liveDocPromise;
  onFetch({
    request: {
      method: 'GET',
      url: 'https://cgpa-calculator.rajchandra.me/quick-cgpa/?gpa=9.25&c=22&utm_source=whatsapp',
    },
    waitUntil() {},
    respondWith(p) {
      liveDocPromise = p;
    },
  });
  await liveDocPromise;
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(
    putCalls.includes('https://cgpa-calculator.rajchandra.me/quick-cgpa/'),
    true,
    'Document cache put must normalize away volatile query strings'
  );
  assert.equal(
    putCalls.some((k) => k.includes('gpa=9.25')),
    false,
    'Volatile query string must not be cached as a separate CacheStorage key'
  );

  // HTML document offline fallback uses ignoreSearch: true
  fetchBehavior = async () => {
    throw new Error('offline');
  };
  let docPromise;
  onFetch({
    request: { method: 'GET', url: 'https://cgpa-calculator.rajchandra.me/?tab=gc' },
    waitUntil() {},
    respondWith(p) {
      docPromise = p;
    },
  });
  const docRes = await docPromise;
  assert.equal(docRes.tag, 'cached-home');
});

test('obsolete JS files are deleted and active JS/HTML files meet security and hygiene rules', () => {
  const obsoleteFiles = [
    'src/js/ads.js',
    'src/js/calculator.js',
    'src/js/ui.js',
    'src/js/installPWA.js',
    'src/js/mixpanel.js',
    'src/js/requests.js',
    'src/js/jsfile.js',
    'src/js/jquery.min.js',
  ];
  for (const file of obsoleteFiles) {
    assert.equal(repoFileExists(file), false, `Obsolete JS file still exists: ${file}`);
  }

  const allJsFiles = [
    'src/js/universities.js',
    'src/js/math.js',
    'src/js/analytics.js',
    'src/js/promos.js',
    'src/js/color-tile-funnel.js',
    'src/js/app.js',
    'src/js/ads-manager.js',
  ];
  const nonAdJsFiles = [
    'src/js/universities.js',
    'src/js/math.js',
    'src/js/analytics.js',
    'src/js/promos.js',
    'src/js/color-tile-funnel.js',
    'src/js/app.js',
  ];

  const forbiddenSinkPattern =
    /innerHTML|outerHTML|document\.write|insertAdjacentHTML|\beval\(|alert\(|confirm\(|prompt\(/;
  const forbiddenTrackerPattern =
    /enable_page_level_ads|AW-16729760450|smartlook|UA-99147431|fb-comments|connect\.facebook|files\.rajchandra\.me|data-full-width-responsive="false"/;
  const forbiddenDirectAdSensePattern = /adsbygoogle|pagead2/;
  const forbiddenAdGuiltPattern =
    /watch this ad|support us by|click the ad|click on ad|disable your ad ?blocker|turn off adblock/i;

  for (const file of allJsFiles) {
    assert.equal(repoFileExists(file), true, `Missing active JS file: ${file}`);
    const content = readRepoFile(file);
    assert.equal(
      forbiddenSinkPattern.test(content),
      false,
      `Forbidden DOM/dialog pattern detected in ${file}`
    );
    assert.equal(
      forbiddenTrackerPattern.test(content),
      false,
      `Forbidden legacy tracker/ad config detected in ${file}`
    );
    assert.equal(
      forbiddenAdGuiltPattern.test(content),
      false,
      `AdSense policy guilt phrasing detected in ${file}`
    );
  }

  for (const file of nonAdJsFiles) {
    const content = readRepoFile(file);
    assert.equal(
      forbiddenDirectAdSensePattern.test(content),
      false,
      `Direct AdSense logic belongs only in ads-manager.js, not ${file}`
    );
  }

  const appSource = readRepoFile('src/js/app.js');
  assert.match(appSource, /trackEvent\('pwa_installed'/);
  assert.doesNotMatch(appSource, /trackEvent\('App Installed'/);
  assert.match(appSource, /pwa_install_prompt_available/);
  assert.match(appSource, /pwa_install_clicked/);
  assert.match(appSource, /pwa_install_dismissed/);
  assert.match(appSource, /pwa_shortcut_launch/);
  assert.match(appSource, /offline_session/);
  assert.match(appSource, /calculator_input_started/);
  assert.match(appSource, /time_to_calc_ms/);
  assert.match(appSource, /error_type/);
  assert.match(appSource, /from_theme/);
  assert.match(appSource, /outbound_link_clicked/);
  assert.match(appSource, /sitemap_link_clicked/);
  assert.match(appSource, /brand_link_clicked/);
  assert.match(appSource, /giscus_loaded/);
  assert.match(appSource, /giscus_viewed/);
  assert.match(appSource, /trackPromotionViewed/);
  assert.match(appSource, /trackPromotionSelected/);
  assert.match(appSource, /import\('\.\/ads-manager\.js\?v=28'\)/);
  assert.match(appSource, /unlockActionAds/);
  assert.match(appSource, /calculateTargetCgpa/);
  assert.doesNotMatch(appSource, /convertCgpaPercentage|percentage-converter/);
  assert.doesNotMatch(appSource, /ad_optin_enabled|ad_optin_disabled|Hide ads \(24h\)/);
  assert.match(appSource, /Can I hit my target CGPA\?/);
  assert.match(appSource, /Can I reach my target CGPA from/);
  assert.match(appSource, /Can I still reach my target CGPA\?/);
  assert.match(appSource, /tool_nav_clicked/);
  assert.match(appSource, /prefill_applied/);
  assert.match(appSource, /session_calc_index/);
  assert.match(appSource, /session_milestone/);
  assert.match(appSource, /form_validation_error/);
  assert.match(appSource, /entry_source/);
  assert.match(appSource, /ga-disable-G-65WDQ61WWG/);
  assert.match(appSource, /from '\.\/promos\.js\?v=4'/);
  assert.match(appSource, /from '\.\/color-tile-funnel\.js\?v=3'/);
  assert.match(appSource, /buildGamingHubUrl/);
  assert.match(appSource, /buildScoreGameNudge/);
  assert.match(appSource, /withScoreGameNudge/);
  assert.match(appSource, /initColorTileFunnel/);
  assert.match(appSource, /header-games-link/);
  assert.match(appSource, /footer-games-link/);
  assert.match(appSource, /header_games_clicked/);
  assert.match(appSource, /header_gaming_hub/);
  assert.match(appSource, /result_game_clicked/);
  assert.match(appSource, /result_nudge_gaming_hub/);
  assert.match(appSource, /btn-next-step--game/);
  for (const calcTab of ["'sc'", "'gc'", "'ec'", "'fc'", "'target'"]) {
    assert.match(appSource, new RegExp(`withScoreGameNudge\\([^)]*,\\s*${calcTab},`), `app.js missing buildScoreGameNudge wiring for ${calcTab}`);
  }
  assert.doesNotMatch(appSource, /scheduleAdsManager/);
  assert.match(appSource, /contribute_clicked/);
  assert.match(appSource, /promo_shown/);
  assert.match(appSource, /promo_clicked/);
  assert.match(appSource, /promo_dismissed/);
  assert.match(appSource, /calculation_completed/);
  assert.match(appSource, /calculator_reset/);
  assert.match(appSource, /row_added/);
  assert.match(appSource, /row_removed/);
  assert.match(appSource, /faq_opened/);
  assert.match(appSource, /discussions_clicked/);
  assert.match(appSource, /setUserProperties/);

  const htmlFiles = [
    'index.html',
    'quick-cgpa/index.html',
    'expected-marks/index.html',
    'all-semester-cgpa/index.html',
    'target-cgpa/index.html',
    'college/anna-university.html',
    'college/ktu.html',
    'college/srm.html',
    'college/vtu.html',
    'college/manipal.html',
    'sitemap.html',
  ];
  for (const file of htmlFiles) {
    const content = readRepoFile(file);
    assert.equal(
      forbiddenTrackerPattern.test(content),
      false,
      `Forbidden legacy tracker/ad pattern detected in ${file}`
    );
    assert.equal(
      forbiddenDirectAdSensePattern.test(content),
      false,
      `AdSense scripts/ins tags must not be hardcoded in HTML: ${file}`
    );
    assert.equal(
      forbiddenAdGuiltPattern.test(content),
      false,
      `AdSense policy guilt phrasing detected in ${file}`
    );
  }
});

test('analytics.js queues Mixpanel events from boot, defers remote script until load + idle, and injects once with fetchPriority low', () => {
  const analyticsSource = readRepoFile('src/js/analytics.js');
  const injectedScripts = [];
  const loadListeners = [];
  const idleCallbacks = [];
  const timeouts = [];
  const gtagCalls = [];
  const firstScript = {
    parentNode: {
      insertBefore(node) {
        injectedScripts.push(node);
      },
    },
  };

  const mockDoc = {
    title: 'CGPA Calculator',
    readyState: 'interactive',
    createElement(tag) {
      return { tagName: tag.toUpperCase() };
    },
    getElementsByTagName() {
      return [firstScript];
    },
    head: {
      appendChild(node) {
        injectedScripts.push(node);
      },
    },
  };

  const mockWindow = {
    location: { hostname: 'cgpa-calculator.rajchandra.me', hash: '', pathname: '/', search: '' },
    navigator: { webdriver: false },
    document: mockDoc,
    gtag(...args) {
      gtagCalls.push(JSON.parse(JSON.stringify(args)));
    },
    addEventListener(type, fn) {
      if (type === 'load') loadListeners.push(fn);
    },
    requestIdleCallback(fn) {
      idleCallbacks.push(fn);
    },
    setTimeout(fn) {
      timeouts.push(fn);
      return timeouts.length;
    },
    clearTimeout() {},
  };

  vm.runInNewContext(analyticsSource, {
    window: mockWindow,
    document: mockDoc,
    history: { replaceState() {} },
    URLSearchParams,
    RegExp,
    Array,
    JSON,
    decodeURIComponent,
  });

  // Queue ready immediately, script NOT injected before load
  assert.equal(injectedScripts.length, 0);
  assert.equal(typeof mockWindow.track, 'function');
  assert.equal(typeof mockWindow.mixpanel?.track, 'function');

  mockWindow.track('computed_gpa', { gpa: 9.57 });
  assert.equal(gtagCalls.length, 1);
  assert.deepEqual(gtagCalls[0], ['event', 'computed_gpa', { gpa: 9.57 }]);
  assert.equal(
    mockWindow.mixpanel.some((entry) => Array.isArray(entry) && entry[0] === 'track' && entry[1] === 'computed_gpa'),
    true
  );

  // GA4 normalization: spaces -> snake_case, camelCase params -> snake_case, beacon on outbound clicks, no duplicate page_view
  mockWindow.track('App Launched', { mode: 'browser tab', university: 'vit' });
  assert.deepEqual(gtagCalls[1], ['event', 'app_launched', { mode: 'browser tab', university: 'vit' }]);
  assert.equal(
    mockWindow.mixpanel.some((entry) => Array.isArray(entry) && entry[0] === 'track' && entry[1] === 'App Launched'),
    true
  );

  mockWindow.track('page_view', { university: 'vit', calculator: 'sc', referrer: 'https://reddit.com' });
  assert.deepEqual(gtagCalls[2], ['event', 'calculator_view', { university: 'vit', calculator: 'sc' }]);

  mockWindow.track('computed_qcc', {
    university: 'vit',
    cgpa: 9.12,
    totalCredits: 120,
    ignoredObj: { nested: true },
    ignoredNaN: Number.NaN,
    longText: 'x'.repeat(130),
  });
  assert.deepEqual(gtagCalls[3], [
    'event',
    'computed_qcc',
    { university: 'vit', cgpa: 9.12, total_credits: 120, long_text: 'x'.repeat(100) },
  ]);

  mockWindow.track('promo_clicked', { promo_id: 'personal-day20', tab: 'sc', university: 'vit' });
  assert.deepEqual(gtagCalls[4], [
    'event',
    'promo_clicked',
    { promo_id: 'personal-day20', tab: 'sc', university: 'vit', transport_type: 'beacon' },
  ]);

  mockWindow.track('ui_version_switched', { from: 'v2', to: 'legacy', university: 'vit' });
  assert.deepEqual(gtagCalls[5], [
    'event',
    'ui_version_switched',
    { from: 'v2', to: 'legacy', university: 'vit', transport_type: 'beacon' },
  ]);

  mockWindow.track('123_custom', { ok: true });
  assert.deepEqual(gtagCalls[6], ['event', 'e_123_custom', { ok: true }]);

  mockWindow.track('next_step_clicked', { from_tab: 'sc', target_action: 'plan_target_cgpa' });
  assert.deepEqual(gtagCalls[7], [
    'event',
    'next_step_clicked',
    { from_tab: 'sc', target_action: 'plan_target_cgpa', transport_type: 'beacon' },
  ]);

  mockWindow.track('tool_nav_clicked', { from_tab: 'sc', to_tab: 'gc' });
  assert.deepEqual(gtagCalls[8], [
    'event',
    'tool_nav_clicked',
    { from_tab: 'sc', to_tab: 'gc', transport_type: 'beacon' },
  ]);

  assert.equal(typeof mockWindow.setAnalyticsUserProperties, 'function');
  mockWindow.setAnalyticsUserProperties({ university: 'vit', launchMode: 'standalone' });
  assert.deepEqual(gtagCalls[9], [
    'set',
    'user_properties',
    { university: 'vit', launch_mode: 'standalone' },
  ]);
  assert.equal(
    mockWindow.mixpanel.some((entry) => Array.isArray(entry) && entry[0] === 'register'),
    true
  );

  // When ga-disable-G-65WDQ61WWG is true, GA4 hits & user properties are suppressed while Mixpanel continues recording
  const prevGtagCount = gtagCalls.length;
  const prevMixpanelCount = mockWindow.mixpanel.length;
  mockWindow['ga-disable-G-65WDQ61WWG'] = true;
  mockWindow.setAnalyticsUserProperties({ university: 'ktu' });
  mockWindow.track('computed_gpa', { gpa: 8.5 });
  assert.equal(gtagCalls.length, prevGtagCount);
  assert.equal(mockWindow.mixpanel.length, prevMixpanelCount + 2);
  delete mockWindow['ga-disable-G-65WDQ61WWG'];

  // Trigger window.load -> schedules idle callback + fallback timer, still not injected until idle
  assert.equal(loadListeners.length, 1);
  loadListeners[0]();
  assert.equal(injectedScripts.length, 0);
  assert.equal(idleCallbacks.length, 1);
  assert.equal(timeouts.length, 1);

  // Run idle callback -> injects script once with fetchPriority = 'low'
  idleCallbacks[0]();
  assert.equal(injectedScripts.length, 1);
  assert.equal(injectedScripts[0].src, 'https://cdn4.mxpnl.com/libs/mixpanel-2-latest.min.js');
  assert.equal(injectedScripts[0].async, true);
  assert.equal(injectedScripts[0].fetchPriority, 'low');

  // Running fallback timer afterwards must NOT inject a second script
  timeouts[0]();
  assert.equal(injectedScripts.length, 1);

  // Without requestIdleCallback, script injects immediately on load (once)
  const noRicScripts = [];
  const noRicLoadListeners = [];
  const noRicDoc = {
    title: 'CGPA Calculator',
    readyState: 'interactive',
    createElement(tag) {
      return { tagName: tag.toUpperCase() };
    },
    getElementsByTagName() {
      return [];
    },
    head: {
      appendChild(node) {
        noRicScripts.push(node);
      },
    },
  };
  const noRicWin = {
    location: { hostname: 'cgpa-calculator.rajchandra.me', hash: '', pathname: '/', search: '' },
    navigator: { webdriver: false },
    document: noRicDoc,
    addEventListener(type, fn) {
      if (type === 'load') noRicLoadListeners.push(fn);
    },
    clearTimeout() {},
  };
  vm.runInNewContext(analyticsSource, {
    window: noRicWin,
    document: noRicDoc,
    history: { replaceState() {} },
    URLSearchParams,
    RegExp,
    Array,
    JSON,
    decodeURIComponent,
  });
  assert.equal(noRicScripts.length, 0);
  noRicLoadListeners[0]();
  assert.equal(noRicScripts.length, 1);
  assert.equal(noRicScripts[0].fetchPriority, 'low');
  noRicLoadListeners[0]();
  assert.equal(noRicScripts.length, 1);
});

test('analytics.js suppresses GA4 & Mixpanel on non-prod/webdriver, supports ?ga_debug=1, enforces 25-param cap, and exposes GA4 promotion + ecommerce hooks', () => {
  const analyticsSource = readRepoFile('src/js/analytics.js');

  function bootAnalytics({
    hostname = 'cgpa-calculator.rajchandra.me',
    search = '',
    webdriver = false,
    cookie = '',
    redirecting = false,
  } = {}) {
    const scripts = [];
    const loadListeners = [];
    const gtagCalls = [];
    const doc = {
      title: 'CGPA Calculator',
      readyState: 'interactive',
      cookie,
      createElement(tag) {
        return { tagName: tag.toUpperCase() };
      },
      getElementsByTagName() {
        return [];
      },
      head: {
        appendChild(node) {
          scripts.push(node);
        },
      },
    };
    const win = {
      location: { hostname, hash: '', pathname: '/', search },
      navigator: { webdriver },
      __cgpaRedirecting: redirecting,
      document: doc,
      gtag(...args) {
        gtagCalls.push(JSON.parse(JSON.stringify(args)));
      },
      addEventListener(type, fn) {
        if (type === 'load') loadListeners.push(fn);
      },
      clearTimeout() {},
    };
    vm.runInNewContext(analyticsSource, {
      window: win,
      document: doc,
      history: { replaceState() {} },
      URLSearchParams,
      RegExp,
      Array,
      JSON,
      decodeURIComponent,
    });
    return { win, scripts, loadListeners, gtagCalls };
  }

  // Staging/localhost/workers.dev suppress BOTH GA4 & Mixpanel
  for (const host of ['localhost', '127.0.0.1', 'cgpa-staging.rajchandra.me', 'preview.workers.dev']) {
    const env = bootAnalytics({ hostname: host });
    assert.equal(env.win['ga-disable-G-65WDQ61WWG'], true, `${host} must set ga-disable`);
    assert.equal(env.win.mixpanel, undefined, `${host} must not initialize Mixpanel`);
    assert.equal(env.loadListeners.length, 0, `${host} must not schedule Mixpanel load`);
    env.win.track('computed_gpa', { gpa: 9.1 });
    assert.equal(env.gtagCalls.length, 0);
  }

  // navigator.webdriver, ?agent_bypass, rc_analytics_optout=1 cookie, and __cgpaRedirecting suppress BOTH GA4 & Mixpanel (even with ?ga_debug=1)
  const suppressedCases = [
    { name: 'webdriver on prod', opts: { hostname: 'cgpa-calculator.rajchandra.me', webdriver: true } },
    { name: 'agent_bypass on prod', opts: { hostname: 'cgpa-calculator.rajchandra.me', search: '?agent_bypass=auto' } },
    { name: 'agent_bypass + ga_debug on staging', opts: { hostname: 'cgpa-staging.rajchandra.me', search: '?agent_bypass=1&ga_debug=1' } },
    { name: 'rc_analytics_optout=1 cookie on prod', opts: { hostname: 'cgpa-calculator.rajchandra.me', cookie: 'foo=1; rc_analytics_optout=1; bar=2' } },
    { name: 'rc_analytics_optout=1 + ga_debug on staging', opts: { hostname: 'cgpa-staging.rajchandra.me', search: '?ga_debug=1', cookie: 'rc_analytics_optout=1' } },
    { name: 'redirecting flag on prod', opts: { hostname: 'cgpa-calculator.rajchandra.me', redirecting: true } },
  ];
  for (const sc of suppressedCases) {
    const env = bootAnalytics(sc.opts);
    assert.equal(env.win['ga-disable-G-65WDQ61WWG'], true, `${sc.name} must disable GA4`);
    assert.equal(env.win.mixpanel, undefined, `${sc.name} must suppress Mixpanel`);
    env.win.track('computed_gpa', { gpa: 9.5 });
    assert.equal(env.gtagCalls.length, 0, `${sc.name} must not send GA4 events`);
  }

  // Staging with ?ga_debug=1 allows GA4 while keeping Mixpanel suppressed
  const debugEnv = bootAnalytics({ hostname: 'cgpa-staging.rajchandra.me', search: '?ga_debug=1' });
  assert.equal(debugEnv.win['ga-disable-G-65WDQ61WWG'], undefined);
  assert.equal(debugEnv.win.mixpanel, undefined);
  debugEnv.win.track('computed_gpa', { gpa: 8.8 });
  assert.equal(debugEnv.gtagCalls.length, 1);

  // Production: 25-param cap + beacon outbound/sitemap/brand events + promotion & ecommerce hooks
  const prod = bootAnalytics({ hostname: 'cgpa-calculator.rajchandra.me' });
  const bigProps = {};
  for (let i = 1; i <= 30; i += 1) bigProps[`param_${i}`] = i;
  prod.win.track('custom_test', bigProps);
  assert.equal(Object.keys(prod.gtagCalls[0][2]).length, 25);

  const beaconBlockMatch = analyticsSource.match(/var BEACON_EVENTS = \{([\s\S]*?)\};/);
  assert.ok(beaconBlockMatch, 'BEACON_EVENTS map missing in analytics.js');
  for (const beaconEvt of [
    'funnel_game_clicked',
    'header_games_clicked',
    'result_game_clicked',
    'legacy_games_clicked',
  ]) {
    assert.match(beaconBlockMatch[1], new RegExp(`${beaconEvt}:\\s*true`), `Missing BEACON_EVENTS entry ${beaconEvt}`);
  }

  prod.win.track('outbound_link_clicked', { link_type: 'personal_site', placement: 'footer' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('sitemap_link_clicked', { link_section: 'sitemap_table' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('brand_link_clicked', { destination_path: '/' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('funnel_sidebar_clicked', { target_app: 'color_tile', cta_variant: 'daily' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('funnel_game_clicked', { target_app: 'gaming_hub', game_id: 'world-cricket-league' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('header_games_clicked', { university: 'vit', from_tab: 'sc' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('result_game_clicked', { from_tab: 'sc', game_id: 'reaction-tap' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  prod.win.track('legacy_games_clicked', { placement: 'legacy_card', game_id: '2048' });
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');

  // Promotions (view_promotion & select_promotion with items + beacon)
  assert.equal(
    prod.win.trackPromotionViewed({
      promotion_id: 'personal-day20',
      promotion_name: 'Day20',
      creative_name: 'Student Pick',
      creative_slot: 'post_calc_wow',
      affiliation: 'raj_chandra',
      item_list_name: 'sc',
      university: 'vit',
      tab: 'sc',
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'view_promotion');
  assert.equal(prod.gtagCalls.at(-1)[2].items[0].item_id, 'personal-day20');

  assert.equal(
    prod.win.trackPromotionSelected({
      promotion_id: 'personal-day20',
      promotion_name: 'Day20',
      creative_slot: 'post_calc_wow',
      affiliation: 'raj_chandra',
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'select_promotion');
  assert.equal(prod.gtagCalls.at(-1)[2].transport_type, 'beacon');
  assert.equal(prod.win.trackPromotionViewed({}), false);
  assert.equal(prod.win.trackPromotionSelected({}), false);

  // Ecommerce hooks (Contract #14)
  assert.equal(prod.win.trackPaywallViewed({ feature: 'pdf_export', plan_tier: 'pro' }), true);
  assert.equal(prod.gtagCalls.at(-1)[1], 'paywall_viewed');

  assert.equal(
    prod.win.trackPricingViewed({
      currency: 'inr',
      value: 199,
      items: [{ item_id: 'pro_sem', item_name: 'Pro Semester', price: 199, quantity: 1 }],
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'view_item');
  assert.equal(prod.gtagCalls.at(-1)[2].currency, 'INR');

  assert.equal(
    prod.win.trackPricingViewed({
      currency: 'USD',
      items: [
        { item_id: 'pro_monthly', item_name: 'Pro Monthly', price: 3, quantity: 1 },
        { item_id: 'pro_yearly', item_name: 'Pro Yearly', price: 24, quantity: 1 },
      ],
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'view_item_list');
  assert.equal(prod.win.trackPricingViewed({ items: [] }), false);

  assert.equal(
    prod.win.trackPlanSelected({
      item: { item_id: 'pro_yearly', item_name: 'Pro Yearly', price: 24, quantity: 1 },
      plan_tier: 'pro',
      billing_interval: 'yearly',
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'select_item');
  assert.equal(prod.win.trackPlanSelected({}), false);

  assert.equal(
    prod.win.trackBeginCheckout({
      currency: 'INR',
      value: 199,
      plan_tier: 'pro',
      billing_interval: 'semester',
      items: [{ item_id: 'pro_sem', item_name: 'Pro Semester', price: 199, quantity: 1 }],
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'begin_checkout');
  assert.equal(prod.win.trackBeginCheckout({ items: [] }), false);

  assert.equal(
    prod.win.trackPurchase({
      transaction_id: 'txn_001',
      value: 199,
      currency: 'INR',
      plan_tier: 'pro',
      billing_interval: 'semester',
      items: [{ item_id: 'pro_sem', item_name: 'Pro Semester', item_category: 'subscription', price: 199, quantity: 1 }],
    }),
    true
  );
  assert.equal(prod.gtagCalls.at(-1)[1], 'purchase');
  assert.equal(prod.gtagCalls.at(-1)[2].transaction_id, 'txn_001');
  assert.equal(prod.win.trackPurchase({ value: 199 }), false);
  assert.equal(prod.win.trackPurchase({ transaction_id: 'txn_bad', value: -1 }), false);

  assert.equal(prod.win.trackSubscriptionLifecycle('renewed', { value: 199, currency: 'INR', plan_tier: 'pro' }), true);
  assert.equal(prod.gtagCalls.at(-1)[1], 'subscription_renewed');
  assert.equal(prod.win.trackSubscriptionLifecycle('cancelled', { reason: 'graduated' }), true);
  assert.equal(prod.gtagCalls.at(-1)[1], 'subscription_cancelled');
  assert.equal(prod.win.trackSubscriptionLifecycle('refund', { transaction_id: 'txn_001', value: 199 }), true);
  assert.equal(prod.gtagCalls.at(-1)[1], 'refund');
  assert.equal(prod.win.trackSubscriptionLifecycle('unknown_action', {}), false);
});

test('resolvePageUniversity, detectDisplayMode, and classifyOutboundLink cover all routing, PWA, and outbound branches', () => {
  assert.equal(resolvePageUniversity({ bodyUniversity: 'vit', pageType: 'sitemap' }), 'all');
  assert.equal(resolvePageUniversity({ bodyUniversity: 'vit', pageType: 'contributors' }), 'all');
  assert.equal(
    resolvePageUniversity({ bodyUniversity: 'vit', search: '?cgpa=8.5&credits=90&uni=anna', isTargetPage: true }),
    'anna'
  );
  assert.equal(
    resolvePageUniversity({ bodyUniversity: 'vit', search: '?uni=KTU', isTargetPage: true }),
    'ktu'
  );
  assert.equal(
    resolvePageUniversity({ bodyUniversity: 'vit', search: '?uni=srm', isTargetPage: true }),
    'srm'
  );
  assert.equal(
    resolvePageUniversity({ bodyUniversity: 'vit', search: '?uni=unknown', isTargetPage: true }),
    'vit'
  );
  assert.equal(
    resolvePageUniversity({ bodyUniversity: 'anna', search: '?uni=ktu', isTargetPage: false }),
    'anna'
  );
  assert.equal(resolvePageUniversity(), 'vit');

  const mkWin = (matchedQuery, standaloneIos = false) => ({
    navigator: { standalone: standaloneIos },
    matchMedia: (q) => ({ matches: q === matchedQuery }),
  });
  assert.equal(detectDisplayMode(mkWin(''), { referrer: 'android-app://com.cgpa' }), 'twa');
  assert.equal(detectDisplayMode(mkWin('(display-mode: window-controls-overlay)'), { referrer: '' }), 'pwa_wco');
  assert.equal(detectDisplayMode(mkWin('', true), { referrer: '' }), 'pwa_standalone');
  assert.equal(detectDisplayMode(mkWin('(display-mode: standalone)'), { referrer: '' }), 'pwa_standalone');
  assert.equal(detectDisplayMode(mkWin('(display-mode: fullscreen)'), { referrer: '' }), 'pwa_standalone');
  assert.equal(detectDisplayMode(mkWin('(display-mode: minimal-ui)'), { referrer: '' }), 'pwa_minimal_ui');
  assert.equal(detectDisplayMode(mkWin(''), { referrer: '' }), 'browser');
  assert.equal(
    detectDisplayMode({ matchMedia() { throw new Error('blocked'); } }, { referrer: '' }),
    'browser'
  );

  assert.deepEqual(classifyOutboundLink('https://rajchandra.me?utm_source=cgpa-calculator'), {
    linkType: 'personal_site',
    destinationDomain: 'rajchandra.me',
  });
  assert.deepEqual(classifyOutboundLink('https://day20.rajchandra.me/students/'), {
    linkType: 'rajchandra_app',
    destinationDomain: 'day20.rajchandra.me',
  });
  assert.deepEqual(classifyOutboundLink('https://www.linkedin.com/in/rajchandra3/'), {
    linkType: 'linkedin',
    destinationDomain: 'www.linkedin.com',
  });
  assert.deepEqual(classifyOutboundLink('https://github.com/rajchandra3/cgpa-calculator'), {
    linkType: 'github',
    destinationDomain: 'github.com',
  });
  assert.deepEqual(classifyOutboundLink('https://x.com/raj_chandra3'), {
    linkType: 'twitter',
    destinationDomain: 'x.com',
  });
  assert.deepEqual(classifyOutboundLink('https://example.org/docs'), {
    linkType: 'external',
    destinationDomain: 'example.org',
  });
  assert.deepEqual(classifyOutboundLink('not-a-url'), { linkType: 'external', destinationDomain: '' });
  assert.deepEqual(classifyOutboundLink(''), { linkType: 'external', destinationDomain: '' });
});

test('resolveTabId handles legacy ?tab=qcc/ascc/emc and university-specific tabs', () => {
  const vitTabs = ['sc', 'gc', 'ec', 'fc'];
  const collegeTabs = ['sc', 'gc', 'fc'];

  assert.equal(resolveTabId('sc', vitTabs), 'sc');
  assert.equal(resolveTabId('gc', vitTabs), 'gc');
  assert.equal(resolveTabId('ec', vitTabs), 'ec');
  assert.equal(resolveTabId('fc', vitTabs), 'fc');
  assert.equal(resolveTabId('qcc', vitTabs), 'gc');
  assert.equal(resolveTabId('ascc', vitTabs), 'fc');
  assert.equal(resolveTabId('emc', vitTabs), 'ec');

  assert.equal(resolveTabId('ec', collegeTabs), 'sc');
  assert.equal(resolveTabId('qcc', collegeTabs), 'gc');
  assert.equal(resolveTabId('ascc', collegeTabs), 'fc');
  assert.equal(resolveTabId('invalid', collegeTabs), 'sc');
  assert.equal(resolveTabId(null, collegeTabs), 'sc');
  assert.equal(resolveTabId('gc', ['gc']), 'gc');
  assert.equal(resolveTabId('gc', []), null);
});

test('resolveCalculatorHref keeps each student on their own university and never offers VIT-only tools elsewhere', () => {
  assert.equal(resolveCalculatorHref('vit', 'sc'), '/');
  assert.equal(resolveCalculatorHref('vit', 'gc'), '/quick-cgpa/');
  assert.equal(resolveCalculatorHref('vit', 'ec'), '/expected-marks/');
  assert.equal(resolveCalculatorHref('ktu', 'sc'), '/college/ktu.html');
  assert.equal(resolveCalculatorHref('anna', 'gc'), '/college/anna-university.html?tab=gc');
  assert.equal(resolveCalculatorHref('srm', 'fc'), '/college/srm.html?tab=fc');
  assert.equal(resolveCalculatorHref('ktu', 'ec'), null);
  assert.equal(resolveCalculatorHref('ktu', 'target'), '/target-cgpa/?uni=ktu');
  assert.equal(resolveCalculatorHref('vit', 'target'), '/target-cgpa/');
  assert.equal(resolveCalculatorHref('vit', 'unknown'), null);
  for (const uni of ['anna', 'ktu', 'srm', 'vtu', 'manipal']) {
    assert.equal(repoFileExists(resolveCalculatorHref(uni, 'sc').slice(1)), true);
  }
});

test('every university is wired into the target page, sitemaps, offline cache and accepted ids', () => {
  const targetHtml = readRepoFile('target-cgpa/index.html');
  const worker = readRepoFile('serviceWorker.js');
  for (const uni of Object.keys(UNIVERSITIES)) {
    assert.ok(targetHtml.includes(`${uni}: '${uni}'`), `target page analytics must know ${uni}`);
    assert.equal(resolvePageUniversity({ bodyUniversity: 'vit', search: `?uni=${uni}`, isTargetPage: true }), uni);
    assert.ok(worker.includes(`'/manifest/${uni}.json'`), `manifest for ${uni} must work offline`);
    const path = resolveCalculatorHref(uni, 'sc');
    assert.ok(worker.includes(`'${path}'`), `${path} must work offline`);
    for (const map of ['sitemap.html', 'sitemap.xml']) {
      assert.ok(readRepoFile(map).includes(`https://cgpa-calculator.rajchandra.me${path}<`), `${map} must list ${path}`);
    }
  }
});

test('college mode tabs control their panels and Target CGPA stays outside the tablist', () => {
  for (const [file, uni] of [['anna-university', 'anna'], ['ktu', 'ktu'], ['srm', 'srm'], ['vtu', 'vtu'], ['manipal', 'manipal']]) {
    const html = readRepoFile(`college/${file}.html`);
    assert.ok(html.includes(`data-tab="target" href="${resolveCalculatorHref(uni, 'target')}"`), file);
    const tablist = html.match(/<div class="mode-tablist" role="tablist"[\s\S]*?<\/div>/)[0];
    const tabs = tablist.match(/<button\b[^>]*role="tab"[^>]*>/g) || [];
    assert.equal(tabs.length, 3, file);
    for (const tab of tabs) {
      const mode = tab.match(/data-tab="(\w+)"/)?.[1];
      assert.ok(mode && tab.includes(`aria-controls="${mode}"`), `${file}: tab must control its ${mode} panel`);
      const panel = html.match(new RegExp(`<section\\b[^>]*id="${mode}"[^>]*>`))?.[0];
      assert.ok(panel?.includes('role="tabpanel"'), `${file}: missing ${mode} tabpanel`);
    }
    assert.doesNotMatch(tablist, /<a /);
  }
});

test('browser history moves focus with the active college tab only when a tab had focus', () => {
  const source = readRepoFile('src/js/app.js');
  const start = source.indexOf("window.addEventListener('popstate'");
  const end = source.indexOf('const activeTab = activateTab(', start);
  assert.ok(start >= 0 && end > start);

  let onHistory;
  const document = {};
  const tabButtons = ['sc', 'gc'].map((id) => ({
    id,
    focus() { document.activeElement = this; },
  }));
  const tabMap = new Map(tabButtons.map((button) => [button.id, { button }]));
  const location = { search: '' };
  vm.runInNewContext(source.slice(start, end), {
    window: { location, addEventListener: (_, handler) => { onHistory = handler; } },
    URLSearchParams, document, tabButtons, tabMap,
    activateTab: (id) => resolveTabId(id, [...tabMap.keys()]),
  });

  tabButtons[1].focus();
  onHistory();
  assert.equal(document.activeElement, tabButtons[0]);
  location.search = '?tab=gc';
  onHistory();
  assert.equal(document.activeElement, tabButtons[1]);

  const input = {};
  document.activeElement = input;
  location.search = '';
  onHistory();
  assert.equal(document.activeElement, input);
});

test('reverse FAT keeps analytics, ad unlock, promo and score nudge parity with a normal result', () => {
  const source = readRepoFile('src/js/app.js');
  const body = source.slice(source.indexOf('function evaluateExpectedMarks'), source.indexOf('if (ecForm)'));
  assert.match(body, /calc_mode: 'required_fat', goal, required_fat: res\.requiredFat/);
  for (const hook of ['withScoreGameNudge(ecActions', 'schedulePersonalPromo(', 'recordCalculation(']) {
    assert.equal(body.split(hook).length, 2, `${hook} must run once, for both modes`);
  }
});

test('universities.js is versioned everywhere, so a cached grade list never serves a new college page', () => {
  assert.match(readRepoFile('src/js/app.js'), /from '\.\/universities\.js\?v=2'/);
  assert.match(readRepoFile('serviceWorker.js'), /'\/src\/js\/universities\.js\?v=2'/);
  for (const file of ['college/vtu.html', 'college/manipal.html']) {
    assert.match(readRepoFile(file), /modulepreload" href="\/src\/js\/universities\.js\?v=2"/);
  }
});

test('Expected Marks CAT scale is wired from the select to the math, drafts and reset', () => {
  const html = readRepoFile('expected-marks/index.html');
  const form = html.slice(html.indexOf('id="expected-marks-form"'));
  assert.match(form, /<label for="cat-max">[^<]+<\/label>\s*<select id="cat-max" name="catMax">\s*<option value="">30<\/option>\s*<option value="50">50<\/option>/);
  // Drafts are positional: the select must stay the first control in the form.
  assert.equal(form.match(/<(?:input|select)\b[^>]*\bid="([^"]+)"/)[1], 'cat-max');

  const source = readRepoFile('src/js/app.js');
  assert.match(source, /function evaluateExpectedMarks[^\n]*\n\s*const catMax = applyCatScale\(\);/);
  assert.match(source, /marks\.catMax = catMax;/);
  assert.match(source, /input\.max = catMax;/);
  assert.match(source, /wireResetButton\('reset-ec-btn', ecForm, \(\) => \{\s*applyCatScale\(\);/);
  assert.match(source, /saved\[controlIndex - missing\]/);
});

test('math.js is versioned everywhere, so cached pages never mix old math with new code', () => {
  assert.match(readRepoFile('src/js/app.js'), /from '\.\/math\.js\?v=2'/);
  assert.match(readRepoFile('serviceWorker.js'), /'\/src\/js\/math\.js\?v=2'/);
  assert.match(readRepoFile('expected-marks/index.html'), /modulepreload" href="\/src\/js\/math\.js\?v=2"/);
});

test('resolveGiscusTheme maps light, dark, and system theme modes', () => {
  assert.equal(resolveGiscusTheme('light'), 'light');
  assert.equal(resolveGiscusTheme('dark'), 'dark');
  assert.equal(resolveGiscusTheme('system'), 'preferred_color_scheme');
  assert.equal(resolveGiscusTheme('other'), 'preferred_color_scheme');
  assert.equal(resolveGiscusTheme(null), 'preferred_color_scheme');
});

test('getScoreBand buckets 10-point GPA/CGPA and 100-point marks/percentage cleanly', () => {
  assert.equal(getScoreBand('sc', 9.5), '9_plus');
  assert.equal(getScoreBand('gc', 9.0), '9_plus');
  assert.equal(getScoreBand('fc', 8.4), '8_to_9');
  assert.equal(getScoreBand('target', 8.9), '8_to_9');
  assert.equal(getScoreBand('sc', 7.0), '7_to_8');
  assert.equal(getScoreBand('sc', 6.8), 'below_7');
  assert.equal(getScoreBand('ec', 92), '90_plus');
  assert.equal(getScoreBand('ec', 84), '80_to_90');
  assert.equal(getScoreBand('ec', 71), '70_to_80');
  assert.equal(getScoreBand('ec', 60), 'below_70');
  assert.equal(getScoreBand('sc', Number.NaN), 'unknown');
  assert.equal(getScoreBand('ec', 'not-a-number'), 'unknown');
});

test('all 8 calculator pages (5 VIT routes + 3 college pages) match DOM contracts, ad slots, action-unlocked ads, JSON-LD parity, and sitemap', () => {
  const spaSharedIds = [
    'gpa-form',
    'gpa-rows',
    'add-course-btn',
    'reset-gpa-btn',
    'gbtn',
    'gpa-form-error',
    'gpa-result',
    'grades',
    'gpa-meta',
    'gpa-next-actions',
    'quick-cgpa-form',
    'tc',
    'cgpa',
    'c',
    'gpa',
    'reset-qcc-btn',
    'submit',
    'quick-cgpa-error',
    'cgpa-result',
    'cgpa-msg',
    'cgpa-meta',
    'cgpa-next-actions',
    'all-sem-form',
    'sem-rows',
    'add-sem-btn',
    'reset-fc-btn',
    'sem-cgpa-btn',
    'all-sem-error',
    'fcgpa-result',
    'fcgpa',
    'fcgpa-meta',
    'fcgpa-next-actions',
  ];

  const pages = [
    {
      file: 'index.html',
      uni: 'vit',
      headerTitle: 'VIT CGPA Calculator',
      discussionTerm: '5',
      hasClassicLink: true,
      hasLegacyRedirect: true,
      pageIds: ['gpa-form', 'gpa-rows', 'add-course-btn', 'reset-gpa-btn', 'gbtn', 'gpa-result', 'grades', 'gpa-meta', 'gpa-next-actions'],
    },
    {
      file: 'quick-cgpa/index.html',
      uni: 'vit',
      headerTitle: 'VIT CGPA Calculator',
      discussionTerm: '5',
      hasClassicLink: true,
      hasLegacyRedirect: true,
      pageIds: ['quick-cgpa-form', 'quick-prefill-note', 'tc', 'cgpa', 'c', 'gpa', 'reset-qcc-btn', 'submit', 'cgpa-result', 'cgpa-msg', 'cgpa-meta', 'cgpa-next-actions'],
    },
    {
      file: 'expected-marks/index.html',
      uni: 'vit',
      headerTitle: 'VIT CGPA Calculator',
      discussionTerm: '5',
      hasClassicLink: true,
      hasLegacyRedirect: true,
      pageIds: ['expected-marks-form', 'cat1', 'cat2', 'da', 'al', 'lab', 'j-comp', 'fat', 'ec-submit', 'marks-result', 'marks', 'marks-meta', 'marks-next-actions'],
    },
    {
      file: 'all-semester-cgpa/index.html',
      uni: 'vit',
      headerTitle: 'VIT CGPA Calculator',
      discussionTerm: '5',
      hasClassicLink: true,
      hasLegacyRedirect: true,
      pageIds: ['all-sem-form', 'sem-rows', 'add-sem-btn', 'reset-fc-btn', 'sem-cgpa-btn', 'fcgpa-result', 'fcgpa', 'fcgpa-meta', 'fcgpa-next-actions'],
    },
    {
      file: 'target-cgpa/index.html',
      uni: 'vit',
      headerTitle: 'VIT CGPA Calculator',
      discussionTerm: '5',
      hasClassicLink: true,
      hasLegacyRedirect: false,
      pageIds: ['target-cgpa-form', 'target-prefill-note', 'target-current-cgpa', 'target-completed-credits', 'target-goal-cgpa', 'target-remaining-credits', 'target-submit-btn', 'target-result', 'target-required-gpa', 'target-meta', 'target-next-actions'],
    },
    {
      file: 'college/anna-university.html',
      uni: 'anna',
      headerTitle: 'Anna University CGPA Calculator',
      discussionTerm: '6',
      hasClassicLink: false,
      pageIds: spaSharedIds,
    },
    {
      file: 'college/ktu.html',
      uni: 'ktu',
      headerTitle: 'KTU CGPA Calculator',
      discussionTerm: '7',
      hasClassicLink: false,
      pageIds: spaSharedIds,
    },
    {
      file: 'college/srm.html',
      uni: 'srm',
      headerTitle: 'SRM CGPA Calculator',
      discussionTerm: '8',
      hasClassicLink: false,
      pageIds: spaSharedIds,
    },
    {
      file: 'college/vtu.html',
      uni: 'vtu',
      headerTitle: 'VTU CGPA Calculator',
      discussionTerm: '38',
      hasClassicLink: false,
      pageIds: spaSharedIds,
    },
    {
      file: 'college/manipal.html',
      uni: 'manipal',
      headerTitle: 'Manipal CGPA Calculator',
      discussionTerm: '10',
      hasClassicLink: false,
      pageIds: spaSharedIds,
    },
  ];

  const commonRequiredIds = [
    'header-games-link',
    'footer-games-link',
    'footer-contributors-link',
    'theme-selector',
    'install-app-btn',
    'share-app-btn',
    'thisYear',
    'announcement-banner',
    'personal-promo-slot',
    'contribute-section',
    'contribute-hall-link',
    'contribute-repo-link',
    'contribute-issue-link',
    'ad-slot-optin',
    'ad-slot-left-secondary',
    'ad-slot-post-calc',
    'ad-slot-footer',
    'comments-section',
    'giscus-container',
  ];

  for (const page of pages) {
    const html = readRepoFile(page.file);
    assert.match(html, new RegExp(`data-university="${page.uni}"`));
    assert.match(html, /<meta name="google-adsense-account" content="ca-pub-8598751574376549">/);
    assert.match(html, /G-65WDQ61WWG/);
    assert.doesNotMatch(html, /G-8SGELQM6QV/);
    assert.match(html, /Google\+Sans:wght@400;500/);
    assert.doesNotMatch(html, /Google\+Sans:wght@[^"']*700/);
    assert.match(html, /Space\+Grotesk/);
    assert.match(html, /\/src\/css\/vendor\/pico\.min\.css/);
    assert.match(html, /\/src\/css\/app\.css\?v=31/);
    assert.match(html, /<link rel="modulepreload" href="\/src\/js\/app\.js\?v=39">/);
    assert.match(html, /<link rel="modulepreload" href="\/src\/js\/promos\.js\?v=4">/);
    assert.match(html, /<link rel="modulepreload" href="\/src\/js\/color-tile-funnel\.js\?v=3">/);
    assert.match(html, /<script src="\/src\/js\/analytics\.js\?v=29" defer fetchpriority="low"><\/script>/);
    assert.match(html, /<script type="module" src="\/src\/js\/app\.js\?v=39" fetchpriority="high"><\/script>/);
    assert.ok((html.match(/app_version:\s*'v45'/g) || []).length >= 2, `${page.file} must set inline app_version: 'v45'`);
    assert.match(html, /ga-disable-G-65WDQ61WWG/);
    assert.match(html, /navigator\.webdriver === true/);
    assert.match(html, /agent_bypass/);
    assert.match(html, /rc_analytics_optout=1/);
    assert.match(html, /__cgpaRedirecting/);
    assert.match(html, /pwa_launch/);
    assert.match(html, /app_surface:\s*'app'/);
    assert.match(html, /display_mode:\s*dm/);
    assert.match(html, /is_pwa:\s*isPwa/);
    assert.match(html, /launch_source:\s*ls/);
    assert.match(html, /content_group:\s*cg/);
    assert.match(html, /gtag\('set',\s*'user_properties'/);
    assert.doesNotMatch(
      html,
      /<script async fetchpriority="low" src="https:\/\/www\.googletagmanager\.com\/gtag\/js/,
      `${page.file} must dynamically inject gtag.js only when not suppressed`
    );
    assert.match(
      html,
      /href="https:\/\/rajchandra\.me\?utm_source=cgpa-calculator&amp;utm_medium=footer" target="_blank" rel="noopener"/,
      `${page.file} footer rajchandra.me link must preserve referrer with rel="noopener" and footer UTMs`
    );

    // Header uses original logo image + college H1 title; no cross-college uni-nav or page-hero
    assert.match(html, /<img class="brand-logo" src="\/src\/images\/icons\/icon-96x96\.png"/);
    assert.match(html, new RegExp(`<h1 class="brand-title">${page.headerTitle}<\\/h1>`));
    assert.doesNotMatch(html, /class="uni-nav"/);
    assert.doesNotMatch(html, /class="page-hero"/);
    assert.doesNotMatch(html, /class="footer-links"/);
    assert.doesNotMatch(html, /percentage-converter/);
    assert.doesNotMatch(html, /ad-control-card|data-ad-toggle|Hide ads/);

    // Center starts directly with mode-tabs (nav or role=tablist); Left pane holds desktop rail ads only; Right pane has Contribute ABOVE Discussions
    assert.match(html, /<div class="workspace-center">\s*<(?:nav|div) class="mode-tabs"/);
    const leftMatch = html.match(/<aside class="workspace-left"[\s\S]*?<\/aside>/);
    assert.ok(leftMatch, `${page.file} missing .workspace-left`);
    assert.match(leftMatch[0], /id="ad-slot-optin"/);
    assert.match(leftMatch[0], /id="ad-slot-left-secondary"/);
    assert.doesNotMatch(leftMatch[0], /id="ad-control-card"/);
    assert.doesNotMatch(leftMatch[0], /id="contribute-section"/);

    const rightMatch = html.match(/<aside class="workspace-right"[\s\S]*?<\/aside>/);
    assert.ok(rightMatch, `${page.file} missing .workspace-right`);
    const contributeIdx = rightMatch[0].indexOf('id="contribute-section"');
    const commentsIdx = rightMatch[0].indexOf('id="comments-section"');
    assert.ok(contributeIdx !== -1 && commentsIdx !== -1 && contributeIdx < commentsIdx, `${page.file} must place #contribute-section above #comments-section in .workspace-right`);

    assert.match(html, new RegExp(`https:\\/\\/github\\.com\\/rajchandra3\\/cgpa-calculator\\/discussions\\/${page.discussionTerm}`));
    assert.match(html, /id="giscus-container"/);
    assert.match(html, /data-repo="rajchandra3\/cgpa-calculator"/);
    assert.match(html, /data-repo-id="R_kgDOGqICXQ"/);
    assert.match(html, /data-category="General"/);
    assert.match(html, /data-category-id="DIC_kwDOGqICXc4DL4Gy"/);
    assert.match(html, /data-mapping="number"/);
    assert.match(html, new RegExp(`data-term="${page.discussionTerm}"`));

    // Grade Scale card removed; 5 managed responsive ad slots (desktop announcement + 2 left desktop rails + action-unlocked post-calc + lazy below-faq)
    assert.doesNotMatch(html, /grade-scale-card/);
    assert.doesNotMatch(html, /ad-slot-left-rail/);
    assert.match(
      html,
      /<section id="announcement-banner" class="announcement-banner ad-slot ad-slot--announcement"[^>]*data-ad-managed="true"[^>]*data-ad-location="announcement-banner"[^>]*data-ad-slot="4654433674"[^>]*data-ad-min-width="1280"[^>]*data-ad-load="eager">/
    );
    assert.match(
      html,
      /<section id="personal-promo-slot" class="personal-promo"[^>]*hidden><\/section>/
    );
    assert.match(
      html,
      /id="contribute-hall-link"[^>]*data-contribute-action="contributors_page"[^>]*href="\/contributors\/"/
    );
    assert.match(html, /class="contribute-credits"[\s\S]*?@xeyynon[\s\S]*?@Saad07Khan[\s\S]*?@Nikhila-Dhevi-R/);
    assert.match(
      html,
      /id="contribute-repo-link"[^>]*data-contribute-action="repo"[^>]*href="https:\/\/github\.com\/rajchandra3\/cgpa-calculator"/
    );
    assert.match(
      html,
      /id="contribute-issue-link"[^>]*data-contribute-action="issue"[^>]*href="https:\/\/github\.com\/rajchandra3\/cgpa-calculator\/issues\/new"/
    );
    assert.match(html, /<span id="thisYear"><\/span>/);
    assert.doesNotMatch(html, /<span id="thisYear">\d+<\/span>/);

    const adSlotMatches = html.match(/<section\b[^>]*class="[^"]*\bad-slot(?:\s|")/g) || [];
    assert.equal(adSlotMatches.length, 5, `${page.file} must have strictly 5 .ad-slot containers (announcement, left primary, left secondary, post-calc, footer)`);
    assert.match(
      html,
      /<section id="ad-slot-optin" class="ad-slot ad-slot--optin ad-slot--sidebar ad-slot--desktop-only"[^>]*data-ad-managed="true"[^>]*data-ad-location="left-rail-primary"[^>]*data-ad-slot-desktop="7637288848"[^>]*data-ad-format-desktop="vertical"[^>]*data-ad-load="eager">/
    );
    assert.match(
      html,
      /<section id="ad-slot-left-secondary" class="ad-slot ad-slot--sidebar ad-slot--desktop-only"[^>]*data-ad-managed="true"[^>]*data-ad-location="left-rail-secondary"[^>]*data-ad-slot-desktop="7637288848"[^>]*data-ad-format-desktop="rectangle"[^>]*data-ad-load="lazy">/
    );
    assert.match(
      html,
      /<section id="ad-slot-post-calc" class="ad-slot ad-slot--post-calc"[^>]*data-ad-managed="true"[^>]*data-ad-location="post-calc"[^>]*data-ad-slot-desktop="4654433674"[^>]*data-ad-slot-mobile="6993669367"[^>]*data-ad-load="action"[^>]*hidden>/
    );
    assert.match(
      html,
      /<section id="ad-slot-footer" class="ad-slot ad-slot--footer"[^>]*data-ad-managed="true"[^>]*data-ad-location="below-faq"[^>]*data-ad-slot-desktop="4654433674"[^>]*data-ad-slot-mobile="6993669367"[^>]*data-ad-load="lazy"[^>]*hidden>/
    );
    assert.doesNotMatch(html, /360px/);

    const promoIdx = html.indexOf('id="personal-promo-slot"');
    const postCalcIdx = html.indexOf('id="ad-slot-post-calc"');
    const faqIdx = html.indexOf('class="faq-section');
    const footerAdIdx = html.indexOf('id="ad-slot-footer"');
    assert.ok(promoIdx !== -1 && postCalcIdx !== -1 && faqIdx !== -1 && footerAdIdx !== -1);
    assert.ok(promoIdx < postCalcIdx && postCalcIdx < faqIdx && faqIdx < footerAdIdx, `${page.file} center flow must be promo -> post-calc -> faq -> footer`);

    const calcShellMatch = html.match(/<article class="calculator-shell"[\s\S]*?<\/article>/);
    assert.ok(calcShellMatch, `${page.file} missing .calculator-shell`);
    assert.doesNotMatch(calcShellMatch[0], /ad-slot/);
    assert.doesNotMatch(calcShellMatch[0], /personal-promo-slot/);

    const commentsMatch = html.match(/<section id="comments-section"[\s\S]*?<\/section>/);
    assert.ok(commentsMatch, `${page.file} missing #comments-section`);
    assert.doesNotMatch(commentsMatch[0], /ad-slot/);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, `${page.file} missing JSON-LD`);
    const ldGraph = JSON.parse(ldMatch[1])['@graph'];
    const faqSchema = ldGraph.find((node) => node['@type'] === 'FAQPage');
    assert.ok(faqSchema && Array.isArray(faqSchema.mainEntity), `${page.file} missing FAQPage JSON-LD`);
    const visibleFaqAnswers = Array.from(
      html.matchAll(/<details class="faq-item">\s*<summary>[\s\S]*?<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g),
      (m) => m[1].replace(/&amp;/g, '&').trim()
    );
    assert.deepEqual(
      visibleFaqAnswers,
      faqSchema.mainEntity.map((q) => q.acceptedAnswer.text),
      `${page.file} visible FAQ answers must match JSON-LD 1:1`
    );

    for (const id of [...commonRequiredIds, ...page.pageIds]) {
      assert.match(html, new RegExp(`id="${id}"`), `${page.file} missing #${id}`);
    }

    const footerMatch = html.match(/<footer class="site-footer"[\s\S]*?<\/footer>/);
    assert.ok(footerMatch, `${page.file} missing .site-footer`);
    assert.match(footerMatch[0], /id="install-app-btn"/, `${page.file} #install-app-btn must live in .site-footer`);
    assert.match(
      footerMatch[0],
      new RegExp(`id="footer-games-link"[^>]*href="https:\\/\\/games\\.rajchandra\\.me\\/\\?utm_source=cgpa-calculator&amp;utm_medium=footer&amp;utm_campaign=gaming_hub&amp;ref_uni=${page.uni}"[^>]*target="_blank" rel="noopener"`),
      `${page.file} missing #footer-games-link with ref_uni=${page.uni}`
    );

    const headerMatch = html.match(/<header class="site-header"[\s\S]*?<\/header>/);
    assert.ok(headerMatch, `${page.file} missing .site-header`);
    assert.doesNotMatch(headerMatch[0], /id="install-app-btn"/, `${page.file} #install-app-btn must not live in .site-header`);
    assert.match(
      headerMatch[0],
      new RegExp(`id="header-games-link"[^>]*class="btn btn-subtle btn-games-nav"[^>]*href="https:\\/\\/games\\.rajchandra\\.me\\/\\?utm_source=cgpa-calculator&amp;utm_medium=header&amp;utm_campaign=gaming_hub&amp;ref_uni=${page.uni}"[^>]*target="_blank" rel="noopener"`),
      `${page.file} missing #header-games-link (.btn-games-nav) with ref_uni=${page.uni}`
    );

    if (page.hasClassicLink) {
      assert.match(html, /id="legacy-ui-link"[^>]*href="\/legacy\//);
      if (page.hasLegacyRedirect) {
        assert.match(html, /cgpa_ui_version/);
      }
    } else {
      assert.doesNotMatch(html, /id="expected-marks-form"/);
      assert.doesNotMatch(html, /id="legacy-ui-link"/);
    }
  }

  // XML sitemap covers all canonical VIT routes + college routes + contributors page (and excludes removed percentage converter)
  const sitemapXml = readRepoFile('sitemap.xml');
  for (const route of ['/', '/quick-cgpa/', '/expected-marks/', '/all-semester-cgpa/', '/target-cgpa/', '/contributors/', '/college/vtu.html', '/college/manipal.html']) {
    assert.match(sitemapXml, new RegExp(`https:\\/\\/cgpa-calculator\\.rajchandra\\.me${route.replace(/\//g, '\\/')}`));
  }
  assert.doesNotMatch(sitemapXml, /percentage-converter/);
  assert.equal(repoFileExists('percentage-converter/index.html'), false);
});

test('VIT /legacy/ Classic UI snapshot exists, uses manual AdSense slots (no Auto Ads), is noindex, and has safe JS + 2.0 switch toggle', () => {
  const legacyFiles = [
    'legacy/index.html',
    'legacy/js/legacy.js',
    'legacy/css/style.css',
    'legacy/css/mobile.css',
    'legacy/css/themes/light.css',
    'legacy/css/themes/dark.css',
  ];
  for (const file of legacyFiles) {
    assert.equal(repoFileExists(file), true, `Missing legacy file: ${file}`);
  }

  const sitemapHtml = readRepoFile('sitemap.html');
  assert.match(sitemapHtml, /<body data-page="sitemap" data-university="all">/);
  assert.match(sitemapHtml, /ga-disable-G-65WDQ61WWG/);
  assert.match(sitemapHtml, /var cg = 'sitemap'/);
  assert.ok((sitemapHtml.match(/app_version:\s*'v45'/g) || []).length >= 2, 'sitemap.html must set app_version: v45');
  assert.match(sitemapHtml, /navigator\.webdriver === true/);
  assert.match(sitemapHtml, /agent_bypass/);
  assert.match(sitemapHtml, /rc_analytics_optout=1/);
  assert.match(sitemapHtml, /\/src\/css\/app\.css\?v=31/);
  assert.match(sitemapHtml, /\/src\/js\/analytics\.js\?v=29/);
  assert.match(sitemapHtml, /\/src\/js\/app\.js\?v=39/);
  assert.match(sitemapHtml, /href="\/contributors\/"/);
  assert.match(
    sitemapHtml,
    /id="header-games-link"[^>]*class="btn btn-subtle btn-games-nav"[^>]*href="https:\/\/games\.rajchandra\.me\/\?utm_source=cgpa-calculator&amp;utm_medium=header&amp;utm_campaign=gaming_hub&amp;ref_uni=all"[^>]*target="_blank" rel="noopener"/
  );
  assert.match(
    sitemapHtml,
    /id="footer-games-link"[^>]*href="https:\/\/games\.rajchandra\.me\/\?utm_source=cgpa-calculator&amp;utm_medium=footer&amp;utm_campaign=gaming_hub&amp;ref_uni=all"[^>]*target="_blank" rel="noopener"/
  );
  assert.match(
    sitemapHtml,
    /href="https:\/\/rajchandra\.me\?utm_source=cgpa-calculator&amp;utm_medium=footer" target="_blank" rel="noopener"/
  );

  const legacyHtml = readRepoFile('legacy/index.html');
  assert.match(legacyHtml, /<meta name="robots" content="noindex, follow">/);
  assert.match(legacyHtml, /<link rel="canonical" href="https:\/\/cgpa-calculator\.rajchandra\.me\/">/);
  assert.match(legacyHtml, /<meta name="google-adsense-account" content="ca-pub-8598751574376549">/);
  assert.match(legacyHtml, /G-65WDQ61WWG/);
  assert.match(legacyHtml, /ga-disable-G-65WDQ61WWG/);
  assert.match(legacyHtml, /var cg = 'vit_legacy'/);
  assert.match(legacyHtml, /app_surface:\s*'legacy'/);
  assert.ok((legacyHtml.match(/app_version:\s*'v45'/g) || []).length >= 2, 'legacy/index.html must set app_version: v45');
  assert.match(legacyHtml, /navigator\.webdriver === true/);
  assert.match(legacyHtml, /agent_bypass/);
  assert.match(legacyHtml, /rc_analytics_optout=1/);
  assert.match(legacyHtml, /gtag\('set',\s*'user_properties'/);
  assert.doesNotMatch(legacyHtml, /G-8SGELQM6QV/);
  assert.match(legacyHtml, /\/src\/js\/analytics\.js\?v=29/);
  assert.match(legacyHtml, /\/legacy\/js\/legacy\.js\?v=25/);
  assert.match(
    legacyHtml,
    /href="https:\/\/rajchandra\.me\?utm_source=cgpa-calculator&amp;utm_medium=footer" target="_blank" rel="noopener"/
  );
  assert.match(legacyHtml, /id="switch-to-v2-btn"/);
  assert.match(legacyHtml, /id="banner-switch-v2"/);
  assert.match(legacyHtml, /\[data-bs-theme="dark"\] \.legacy-v2-banner/);
  assert.match(legacyHtml, /\[data-bs-theme="dark"\] \.legacy-games-card/);
  assert.match(
    legacyHtml,
    /id="legacy-nav-games"[^>]*href="https:\/\/games\.rajchandra\.me\/\?utm_source=cgpa-calculator&amp;utm_medium=legacy_nav&amp;utm_campaign=gaming_hub&amp;ref_uni=vit&amp;ref_page=vit_legacy"[^>]*target="_blank" rel="noopener"/
  );
  const legacyGamesCardMatch = legacyHtml.match(/<section id="legacy-games-card" class="legacy-games-card"[\s\S]*?<\/section>/);
  assert.ok(legacyGamesCardMatch, 'Missing #legacy-games-card in legacy/index.html');
  const legacyGameChips = Array.from(
    legacyGamesCardMatch[0].matchAll(/<a\b[^>]*data-legacy-game="([^"]+)"[^>]*>/g)
  );
  assert.equal(legacyGameChips.length, 4, '#legacy-games-card must have 4 game chips');
  assert.deepEqual(
    legacyGameChips.map((m) => m[1]),
    ['world-cricket-league', 'reaction-tap', '2048', 'all']
  );
  for (const chipMatch of legacyGameChips) {
    assert.match(chipMatch[0], /target="_blank" rel="noopener"/);
    assert.match(chipMatch[0], /ref_uni=vit&amp;ref_page=vit_legacy/);
  }
  assert.match(
    legacyHtml,
    /id="legacy-footer-games"[^>]*href="https:\/\/games\.rajchandra\.me\/\?utm_source=cgpa-calculator&amp;utm_medium=legacy_footer&amp;utm_campaign=gaming_hub&amp;ref_uni=vit&amp;ref_page=vit_legacy"[^>]*target="_blank" rel="noopener"/
  );
  assert.match(legacyHtml, /\.common-footer-container footer/);
  assert.match(legacyHtml, /data-ad-slot="4654433674"/);
  assert.match(legacyHtml, /data-ad-slot="6993669367"/);
  assert.match(legacyHtml, /data-ad-slot="7637288848"/);
  assert.match(legacyHtml, /legacy-ad-banner-wrap/);
  assert.match(legacyHtml, /d-none d-lg-flex/);
  for (const loc of [
    'legacy_top_banner',
    'legacy_left_rail_1',
    'legacy_left_rail_2',
    'legacy_left_rail_3',
    'legacy_right_rail_1',
    'legacy_right_rail_2',
    'legacy_right_rail_3',
    'legacy_post_calc_banner',
    'legacy_bottom_banner',
  ]) {
    assert.match(legacyHtml, new RegExp(`data-ad-location="${loc}"`), `Missing legacy ad location ${loc}`);
  }
  assert.doesNotMatch(legacyHtml, /\(ad-free snapshot\)/);
  assert.doesNotMatch(legacyHtml, /card-container col-lg-6 mx-auto/);
  assert.match(legacyHtml, /id="gbtn"/);
  assert.match(legacyHtml, /id="submit"/);
  assert.match(legacyHtml, /id="ec-submit"/);
  assert.match(legacyHtml, /id="sem-cgpa-btn"/);
  assert.match(legacyHtml, /<span id="thisYear"><\/span>/);
  assert.doesNotMatch(legacyHtml, /enable_page_level_ads|fb-comments|connect\.facebook|AW-16729760450|files\.rajchandra\.me/);

  const legacyJs = readRepoFile('legacy/js/legacy.js');
  assert.doesNotMatch(legacyJs, /innerHTML|outerHTML|document\.write|insertAdjacentHTML|\beval\(|alert\(|enable_page_level_ads/);
  assert.match(legacyJs, /IntersectionObserver/);
  assert.match(legacyJs, /adMounted/);
  assert.match(legacyJs, /ca-pub-8598751574376549/);
  assert.match(legacyJs, /offsetWidth <= 0/);
  assert.match(legacyJs, /adsbygoogle/);
  assert.match(legacyJs, /ad_slot_requested/);
  assert.match(legacyJs, /ad_slot_viewable/);
  assert.match(legacyJs, /viewport_bucket/);
  assert.match(legacyJs, /no_fill/);
  assert.match(legacyJs, /script_blocked/);
  assert.match(legacyJs, /ui_version_switched/);
  assert.match(legacyJs, /calculation_completed/);
  assert.match(legacyJs, /session_calc_index/);
  assert.match(legacyJs, /entry_source/);
  assert.match(legacyJs, /session_milestone/);
  assert.match(legacyJs, /form_validation_error/);
  assert.match(legacyJs, /calculator_input_started/);
  assert.match(legacyJs, /time_to_calc_ms/);
  assert.match(legacyJs, /Theory Only \(100%\)/);
  assert.match(legacyJs, /ga-disable-G-65WDQ61WWG/);
  assert.match(legacyJs, /display_mode/);
  assert.match(legacyJs, /legacy_games_clicked/);
  assert.match(legacyJs, /legacy-nav-games/);
  assert.match(legacyJs, /legacy-games-card/);
  assert.match(legacyJs, /legacy-footer-games/);
  assert.match(legacyJs, /legacy_gaming_hub/);
});

test('inline <head> GA4 bootstrap sets PWA surface params before gtag config, strips pwa_launch, honors ?uni= on /target-cgpa/, suppresses webdriver/non-prod, and preserves UTMs on legacy redirect', () => {
  function extractHeadScripts(filePath) {
    const html = readRepoFile(filePath);
    const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
    return Array.from(head.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1]);
  }

  function runInlineScript(code, {
    hostname = 'cgpa-calculator.rajchandra.me',
    pathname = '/',
    search = '',
    hash = '',
    referrer = '',
    cookie = '',
    webdriver = false,
    standalone = false,
    matchedMedia = '',
    localStorageData = {},
    sessionStorageData = {},
  } = {}) {
    const headAppended = [];
    const replacedUrls = [];
    const replacedHistory = [];
    const locStore = new Map(Object.entries(localStorageData));
    const sessStore = new Map(Object.entries(sessionStorageData));
    const win = {
      location: {
        hostname,
        pathname,
        search,
        hash,
        replace(url) {
          replacedUrls.push(url);
        },
      },
      navigator: { webdriver, standalone },
      matchMedia: (q) => ({ matches: q === matchedMedia }),
      localStorage: {
        getItem: (k) => (locStore.has(k) ? locStore.get(k) : null),
        setItem: (k, v) => locStore.set(k, String(v)),
      },
      sessionStorage: {
        getItem: (k) => (sessStore.has(k) ? sessStore.get(k) : null),
        setItem: (k, v) => sessStore.set(k, String(v)),
      },
      history: {
        replaceState(_state, _title, url) {
          replacedHistory.push(url);
        },
      },
      document: {
        referrer,
        cookie,
        head: { appendChild: (n) => headAppended.push(n) },
        createElement: (tag) => ({ tagName: tag.toUpperCase() }),
        querySelector: () => ({ content: '' }),
        documentElement: { dataset: {} },
      },
      URLSearchParams,
      Date,
    };
    win.window = win;
    const scripts = Array.isArray(code) ? code : [code];
    for (const s of scripts) {
      vm.runInNewContext(s, win);
    }
    return { win, headAppended, replacedUrls, replacedHistory, sessStore };
  }

  // 1. index.html PWA standalone launch: sets display_mode/is_pwa/launch_source BEFORE gtag('config'), strips pwa_launch
  const indexScripts = extractHeadScripts('index.html');
  const indexGaScript = indexScripts.find((s) => s.includes('G-65WDQ61WWG'));
  const pwaRun = runInlineScript(indexGaScript, {
    search: '?pwa_launch=homescreen&utm_source=organic',
    matchedMedia: '(display-mode: standalone)',
  });
  assert.equal(pwaRun.headAppended.length, 1);
  assert.equal(pwaRun.headAppended[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-65WDQ61WWG');
  assert.deepEqual(pwaRun.replacedHistory, ['/?utm_source=organic']);
  assert.equal(pwaRun.sessStore.get('cgpa_launch_source'), 'homescreen');
  const dl = pwaRun.win.dataLayer.map((args) => Array.from(args));
  const setIdx = dl.findIndex((entry) => entry[0] === 'set' && entry[1] && typeof entry[1] === 'object');
  const cfgIdx = dl.findIndex((entry) => entry[0] === 'config' && entry[1] === 'G-65WDQ61WWG');
  assert.ok(setIdx !== -1 && cfgIdx !== -1 && setIdx < cfgIdx, 'gtag(set) must run strictly before gtag(config)');
  assert.equal(dl[setIdx][1].display_mode, 'pwa_standalone');
  assert.equal(dl[setIdx][1].is_pwa, true);
  assert.equal(dl[setIdx][1].launch_source, 'homescreen');
  assert.equal(dl[setIdx][1].app_surface, 'app');
  assert.equal(dl[setIdx][1].app_version, 'v45');
  assert.equal(pwaRun.win.__cgpaAnalyticsCtx.app_version, 'v45');

  // 2. index.html suppresses gtag.js injection on webdriver, localhost, ?agent_bypass, and rc_analytics_optout=1 (even with ?ga_debug=1)
  const botRun = runInlineScript(indexGaScript, { webdriver: true });
  assert.equal(botRun.win['ga-disable-G-65WDQ61WWG'], true);
  assert.equal(botRun.headAppended.length, 0);
  assert.equal(botRun.win.dataLayer.length, 0);

  const localRun = runInlineScript(indexGaScript, { hostname: 'localhost' });
  assert.equal(localRun.win['ga-disable-G-65WDQ61WWG'], true);
  assert.equal(localRun.headAppended.length, 0);

  const bypassRun = runInlineScript(indexGaScript, {
    hostname: 'cgpa-staging.rajchandra.me',
    search: '?agent_bypass=auto&ga_debug=1',
  });
  assert.equal(bypassRun.win['ga-disable-G-65WDQ61WWG'], true);
  assert.equal(bypassRun.headAppended.length, 0);
  assert.equal(bypassRun.win.dataLayer.length, 0);

  const optOutRun = runInlineScript(indexGaScript, {
    hostname: 'cgpa-calculator.rajchandra.me',
    cookie: 'rc_analytics_optout=1',
  });
  assert.equal(optOutRun.win['ga-disable-G-65WDQ61WWG'], true);
  assert.equal(optOutRun.headAppended.length, 0);
  assert.equal(optOutRun.win.dataLayer.length, 0);

  // 3. target-cgpa/index.html honors ?uni=anna before gtag('config')
  const targetGaScript = extractHeadScripts('target-cgpa/index.html').find((s) => s.includes('G-65WDQ61WWG'));
  const targetRun = runInlineScript(targetGaScript, {
    pathname: '/target-cgpa/',
    search: '?cgpa=8.60&credits=90&uni=anna',
  });
  const targetDl = targetRun.win.dataLayer.map((args) => Array.from(args));
  const targetSet = targetDl.find((entry) => entry[0] === 'set' && entry[1] && typeof entry[1] === 'object');
  assert.equal(targetSet[1].university, 'anna');
  assert.equal(targetSet[1].content_group, 'college_anna_target_cgpa');

  // 4. Legacy & ?tab= redirects preserve UTMs/gclid AND short-circuit subsequent GA4 script (zero phantom page_view / zero replaceState)
  const indexRedirectScript = indexScripts.find((s) => s.includes('cgpa_ui_version'));
  const redirRun = runInlineScript([indexRedirectScript, indexGaScript], {
    search: '?tab=gc&utm_source=whatsapp&gclid=g123&fbclid=f456&pwa_launch=homescreen',
    localStorageData: { cgpa_ui_version: 'legacy' },
  });
  assert.deepEqual(redirRun.replacedUrls, [
    '/legacy/?tab=gc&utm_source=whatsapp&gclid=g123&fbclid=f456&pwa_launch=homescreen',
  ]);
  assert.equal(redirRun.win.__cgpaRedirecting, true);
  assert.equal(redirRun.win['ga-disable-G-65WDQ61WWG'], true);
  assert.equal(redirRun.headAppended.length, 0, 'Redirecting page must not inject gtag.js');
  assert.equal(redirRun.win.dataLayer.length, 0, 'Redirecting page must not fire phantom v2 page_view');
  assert.equal(redirRun.replacedHistory.length, 0, 'Redirecting page must not run premature replaceState');

  const tabRedirRun = runInlineScript([indexRedirectScript, indexGaScript], {
    search: '?tab=gc&pwa_launch=shortcut_quick_cgpa&utm_source=ig',
  });
  assert.deepEqual(tabRedirRun.replacedUrls, [
    '/quick-cgpa/?pwa_launch=shortcut_quick_cgpa&utm_source=ig',
  ]);
  assert.equal(tabRedirRun.win.__cgpaRedirecting, true);
  assert.equal(tabRedirRun.headAppended.length, 0);
  assert.equal(tabRedirRun.win.dataLayer.length, 0);
  assert.equal(tabRedirRun.replacedHistory.length, 0);

  const quickScripts = extractHeadScripts('quick-cgpa/index.html');
  const quickRedirectScript = quickScripts.find((s) => s.includes('cgpa_ui_version'));
  const quickGaScript = quickScripts.find((s) => s.includes('G-65WDQ61WWG'));
  const quickRedirRun = runInlineScript([quickRedirectScript, quickGaScript], {
    pathname: '/quick-cgpa/',
    search: '?gpa=9.2&c=22&utm_source=ig&gclid=xyz&pwa_launch=shortcut_quick_cgpa',
    localStorageData: { cgpa_ui_version: 'legacy' },
  });
  assert.deepEqual(quickRedirRun.replacedUrls, [
    '/legacy/?gpa=9.2&c=22&utm_source=ig&gclid=xyz&pwa_launch=shortcut_quick_cgpa&tab=gc',
  ]);
  assert.equal(quickRedirRun.win.__cgpaRedirecting, true);
  assert.equal(quickRedirRun.headAppended.length, 0);
  assert.equal(quickRedirRun.win.dataLayer.length, 0);
  assert.equal(quickRedirRun.replacedHistory.length, 0);
});

test('src/css/app.css keeps .row-list single-column at all viewports and cleans up obsolete rules', () => {
  const css = readRepoFile('src/css/app.css');
  assert.doesNotMatch(css, /\.row-list\s*\{[^}]*grid-template-columns\s*:/);
  assert.doesNotMatch(css, /@container[\s\S]*?\.row-list[\s\S]*?repeat\(2/);
  assert.doesNotMatch(css, /\.grade-scale-card/);
  assert.doesNotMatch(css, /\.ad-slot--banner/);
  assert.doesNotMatch(css, /\.ad-slot--rail/);
  assert.match(css, /\.table-wrap/);
  assert.match(css, /\.grade-table/);
  assert.match(css, /\.side-card/);
  assert.match(css, /:is\(button, a\)\.mode-tab/);
  assert.match(css, /\.result-next-actions/);
  assert.match(css, /\.btn-next-step/);
  assert.match(css, /\.prefill-note/);
  assert.match(css, /\.result-panel\.is-warning/);
  assert.match(css, /\.ad-slot--optin/);
  assert.match(css, /\.ad-slot--sidebar/);
  assert.match(css, /\.ad-slot--desktop-only/);
  assert.match(css, /\.ad-slot--post-calc/);
  assert.match(css, /\.ad-slot--footer/);
  assert.match(css, /\.ad-slot-bar/);
  assert.doesNotMatch(css, /button\.ad-hide-btn|\.ad-control-card/);
  assert.match(css, /\.personal-promo-card/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*?\.header-inner\s*\{\s*flex-wrap:\s*nowrap;/);
  assert.match(css, /\.header-actions \.theme-toggle-mobile/);
  assert.match(css, /#legacy-ui-link \.btn-icon-svg\s*\{\s*display:\s*none;/);
  assert.match(css, /\.header-actions \.btn-responsive \.btn-label\s*\{\s*display:\s*none;/);
  assert.doesNotMatch(css, /#0b1120|#38bdf8/i, 'Generic AI slate/cyan colors must not return');
  assert.match(css, /--surface-recessed:/);
  assert.match(css, /\.side-card\s*\{[\s\S]*?background:\s*transparent;/);
  const desktopMq = css.match(/@media \(min-width: 1120px\)\s*\{([\s\S]*?)^\}/m);
  assert.ok(desktopMq, 'Missing @media (min-width: 1120px) block');
  assert.doesNotMatch(desktopMq[1], /position:\s*sticky/, 'Sidebars/display ad must scroll with the page and never stick on desktop');
  const wideDesktopMq = css.match(/@media \(min-width: 1200px\)\s*\{([\s\S]*?)^\}/m);
  assert.ok(wideDesktopMq, 'Missing @media (min-width: 1200px) block');
  assert.match(wideDesktopMq[1], /302px/);
  assert.doesNotMatch(wideDesktopMq[1], /position:\s*sticky/, 'Wide desktop layout must never stick on desktop');
  assert.match(css, /--text-title:/);
  assert.match(css, /--text-ui:/);
  assert.doesNotMatch(css, /ct-funnel/, 'Obsolete .ct-funnel-* rules must be removed from app.css');
  assert.match(css, /\.gh-shelf\s*\{/);
  assert.match(css, /\.gh-shelf-top/);
  assert.match(css, /\.gh-shelf-eyebrow/);
  assert.match(css, /\.gh-game-chip-icon/);
  assert.match(css, /\.workspace-right > \.gh-shelf/);
  assert.match(css, /\.gh-shelf-grid/);
  assert.match(css, /a\.gh-game-chip/);
  assert.match(css, /@container \(min-width: 500px\)/);
  assert.match(css, /@container \(max-width: 240px\)/);
  assert.match(css, /\.header-actions \.btn-games-nav/);
  assert.match(css, /\.btn-next-step--game/);
  assert.match(css, /@keyframes gh-shelf-pulse/);
  assert.match(css, /\.gh-shelf\.gh-shelf-highlight/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*?\.brand\s*\{[^}]*min-inline-size:\s*0;/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*?\.brand-title\s*\{[^}]*white-space:\s*nowrap;/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*?\.header-actions \.btn-games-nav \.btn-label\s*\{\s*display:\s*none;/);
  assert.match(css, /@media \(width < 360px\)[\s\S]*?\.brand-title\s*\{\s*font-size:\s*0\.8125rem;/);
  assert.doesNotMatch(css, /\.brand-title\s*\{[^}]*white-space:\s*normal/);
  assert.doesNotMatch(css, /@layer\b/, 'CSS must remain unlayered');
  assert.doesNotMatch(css, /prefers-color-scheme:\s*dark/, 'Use light-dark() and data-theme tokens only');
  assert.doesNotMatch(css, /font-weight:\s*700/, 'Google Sans must stay at 400/500 with zero heavy 700 weights');
});

test('CONTRIBUTING.md, README.md, AGENTS.md, CLAUDE.md, /contributors/ page, and .github issue/PR templates exist and credit student contributors', () => {
  const requiredDocs = [
    'README.md',
    'CONTRIBUTING.md',
    'AGENTS.md',
    'CLAUDE.md',
    'contributors/index.html',
    '.github/PULL_REQUEST_TEMPLATE.md',
    '.github/ISSUE_TEMPLATE/bug_report.yml',
    '.github/ISSUE_TEMPLATE/grade_scale_update.yml',
    '.github/ISSUE_TEMPLATE/new_university.yml',
    '.github/ISSUE_TEMPLATE/config.yml',
  ];
  for (const file of requiredDocs) {
    assert.equal(repoFileExists(file), true, `Missing contributor doc/template: ${file}`);
  }
  const readme = readRepoFile('README.md');
  assert.match(readme, /vit_grades/);
  assert.match(readme, /Shipped by Student Contributors/);
  assert.match(readme, /@xeyynon/);
  assert.match(readme, /@Saad07Khan/);
  assert.match(readme, /@Nikhila-Dhevi-R/);
  assert.match(readme, /cgpa-calculator\.rajchandra\.me\/contributors\//);
  assert.match(readme, /node --test --experimental-test-coverage test\/\*\.test\.mjs/);

  const contributorsHtml = readRepoFile('contributors/index.html');
  assert.match(contributorsHtml, /<body data-page="contributors" data-university="all">/);
  assert.match(contributorsHtml, /<link rel="canonical" href="https:\/\/cgpa-calculator\.rajchandra\.me\/contributors\/">/);
  assert.match(contributorsHtml, /var cg = 'contributors'/);
  assert.ok((contributorsHtml.match(/app_version:\s*'v45'/g) || []).length >= 2);
  assert.match(contributorsHtml, /\/src\/css\/app\.css\?v=31/);
  assert.match(contributorsHtml, /\/src\/js\/app\.js\?v=39/);
  assert.match(contributorsHtml, /\/src\/js\/analytics\.js\?v=29/);
  assert.match(contributorsHtml, /@xeyynon/);
  assert.match(contributorsHtml, /@Saad07Khan/);
  assert.match(contributorsHtml, /@Nikhila-Dhevi-R/);
  assert.doesNotMatch(contributorsHtml, /class="[^"]*\bad-slot\b/);
  const contributorsLd = JSON.parse(contributorsHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(Array.isArray(contributorsLd['@graph']), true);

  const newUniTemplate = readRepoFile('.github/ISSUE_TEMPLATE/new_university.yml');
  assert.match(newUniTemplate, /good first issue/);
  assert.match(newUniTemplate, /Official Academic Regulations Link/);

  const contributing = readRepoFile('CONTRIBUTING.md');
  assert.match(contributing, /AGENTS\.md/);
  assert.match(contributing, /node --test/);
  assert.match(contributing, /serviceWorker\.js/);
  assert.match(contributing, /320×568/);
  assert.match(contributing, /Contributor Recognition & Attribution/);

  const agentsGuide = readRepoFile('AGENTS.md');
  assert.match(agentsGuide, /node --test --experimental-test-coverage test\/\*\.test\.mjs/);
  assert.match(agentsGuide, /CACHE_NAME/);
  assert.match(agentsGuide, /test\/app-structure\.test\.mjs/);
  assert.match(agentsGuide, /320×568/);

  const claudeGuide = readRepoFile('CLAUDE.md');
  assert.match(claudeGuide, /AGENTS\.md/);

  const prTemplate = readRepoFile('.github/PULL_REQUEST_TEMPLATE.md');
  assert.match(prTemplate, /AGENTS\.md/);
  assert.match(prTemplate, /node --test test\/\*\.test\.mjs/);
  assert.match(prTemplate, /CACHE_NAME/);
});

test('Manipal does not display a percentage for semester or cumulative scores', () => {
  assert.equal(percentageNote('manipal', { gpa: 7.4, percentage: '74.00' }), '');
  assert.equal(percentageNote('manipal', { cgpa: 8.2, percentage: '82.00' }), '');
});

test('KTU labels only cumulative results and keeps approximations for other universities', () => {
  const semester = { gpa: 8.82, percentage: '88.23' };
  const cumulative = { cgpa: 8.82, percentage: '88.23' };
  assert.equal(percentageNote('ktu', semester), '');
  assert.equal(percentageNote('ktu', cumulative), ' · 88.20% (KTU B.Tech 2015, 2019 and 2024 schemes)');
  assert.match(percentageNote('ktu', { cgpa: 0 }), /0\.00%/);
  for (const uni of ['vit', 'anna', 'srm', 'vtu']) {
    assert.equal(percentageNote(uni, semester), ' · ~88.23%');
    assert.equal(percentageNote(uni, cumulative), ' · ~88.23%');
  }
});

test('KTU conversion FAQ links each B.Tech scheme to the applicable university order or regulation', () => {
  const html = readRepoFile('college/ktu.html');
  const answer = html.match(/<summary>How do I convert KTU CGPA to percentage\?<\/summary>\s*<p>(.*?)<\/p>/)[1];
  assert.match(answer, /CGPA × 10/);
  assert.doesNotMatch(answer, /3\.75|approximation/);
  const links = Array.from(answer.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g));
  for (const [url, clause] of [
    ['https://blog.civilianz.com/wp-content/uploads/2023/11/KTU-cgpa-to-percentage-1.pdf#page=1', '1867/2023/KTU'],
    ['https://www.ee.cet.ac.in/downloads/ktuDocs/1584-2023-KTU_R.6.21%20CGPA%20to%20Percentage%20Conversion.pdf#page=1', '1584/2023/KTU'],
    ['https://stthomaskannur.ac.in/stm2/B.TechRegulations_2024.pdf#page=42', 'R9.5'],
  ]) {
    assert.ok(links.some(([, href, label]) => href === url && label.includes(clause)), clause);
  }
});

test('src/js/app.js states the 2-decimal rounding rule in Semester GPA, Quick CGPA, and All-Sem CGPA result metadata', () => {
  const appSource = readRepoFile('src/js/app.js');
  assert.match(appSource, /const ROUNDING_NOTE = ' · Rounded to 2 decimal places';/);
  assert.match(appSource, /\$\{res\.courseCount\} \$\{courseWord\} · \$\{res\.totalCredits\} credits\$\{percentageNote\(config\.id, res\)\}\$\{ROUNDING_NOTE\}\$\{unfinishedNote\(unfinished\)\}/);
  assert.match(appSource, /\$\{res\.totalCredits\} total credits\$\{percentageNote\(config\.id, res\)\}\$\{ROUNDING_NOTE\}/);
  assert.match(appSource, /\$\{res\.semesterCount\} \$\{semWord\} · \$\{res\.totalCredits\} credits\$\{percentageNote\(config\.id, res\)\}\$\{ROUNDING_NOTE\}\$\{unfinishedNote\(unfinished\)\}/);
});

