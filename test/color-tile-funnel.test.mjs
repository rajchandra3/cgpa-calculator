import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  buildColorTileFunnelUrls,
  initColorTileFunnel,
} from '../src/js/color-tile-funnel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function createFakeClassList() {
  const set = new Set();
  return {
    add(...cls) {
      cls.forEach((c) => set.add(c));
    },
    remove(...cls) {
      cls.forEach((c) => set.delete(c));
    },
    contains(c) {
      return set.has(c);
    },
    toggle(c, force) {
      if (force === undefined) {
        if (set.has(c)) set.delete(c);
        else set.add(c);
        return set.has(c);
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    },
    toArray() {
      return Array.from(set);
    },
  };
}

function createFakeElement(tagName, registry) {
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: tagName.toUpperCase(),
    className: '',
    classList: createFakeClassList(),
    dataset: {},
    textContent: '',
    hidden: false,
    children: [],
    focused: false,
    setAttribute(name, value) {
      const str = String(value);
      attrs.set(name, str);
      if (name === 'id') {
        el.id = str;
        registry.set(str, el);
      }
      if (name === 'class') {
        el.className = str;
        str
          .split(/\s+/)
          .filter(Boolean)
          .forEach((c) => el.classList.add(c));
      }
    },
    getAttribute(name) {
      return attrs.get(name) ?? null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      listeners.set(
        type,
        list.filter((entry) => entry !== fn)
      );
    },
    dispatchEvent(event = {}) {
      for (const fn of listeners.get(event.type) || []) {
        fn(event);
      }
    },
    click() {
      for (const fn of listeners.get('click') || []) {
        fn({ target: el, preventDefault() {} });
      }
    },
    focus() {
      el.focused = true;
      registry._activeElement = el;
    },
    append(...nodes) {
      for (const n of nodes) {
        this.children.push(n);
      }
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    remove() {
      if (el.id) registry.delete(el.id);
    },
  };
  return el;
}

function createFakeEnv({ pageType = '', university = 'vit', storageThrows = false } = {}) {
  const registry = new Map();
  registry._activeElement = null;
  const docListeners = new Map();
  const winListeners = new Map();
  const sessionData = new Map();

  const body = createFakeElement('body', registry);
  body.dataset = { university };
  if (pageType) body.dataset.page = pageType;

  const doc = {
    body,
    createElement(tag) {
      return createFakeElement(tag, registry);
    },
    getElementById(id) {
      return registry.get(id) || null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type);
      if (!list) return;
      docListeners.set(
        type,
        list.filter((entry) => entry !== fn)
      );
    },
    emitKeydown(key) {
      let prevented = false;
      const evt = {
        type: 'keydown',
        key,
        preventDefault() {
          prevented = true;
        },
      };
      for (const fn of docListeners.get('keydown') || []) {
        fn(evt);
      }
      return prevented;
    },
  };

  const sessionStorage = storageThrows
    ? {
        getItem() {
          throw new Error('blocked');
        },
        setItem() {
          throw new Error('blocked');
        },
      }
    : {
        getItem: (k) => (sessionData.has(k) ? sessionData.get(k) : null),
        setItem: (k, v) => sessionData.set(k, String(v)),
      };

  const win = {
    sessionStorage,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type);
      if (!list) return;
      winListeners.set(
        type,
        list.filter((entry) => entry !== fn)
      );
    },
    dispatchCustom(type) {
      for (const fn of winListeners.get(type) || []) {
        fn({ type });
      }
    },
  };

  return { doc, win, sessionData, registry };
}

test('color-tile-funnel.js has zero innerHTML/unsafe DOM sinks and builds exact UTM + ref URLs', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/js/color-tile-funnel.js'), 'utf8');
  assert.doesNotMatch(
    source,
    /innerHTML|outerHTML|document\.write|insertAdjacentHTML|\beval\(|alert\(|confirm\(|prompt\(/
  );

  const vitUrls = buildColorTileFunnelUrls({ university: 'vit', contentGroup: 'vit_gpa' });
  assert.equal(
    vitUrls.daily,
    'https://color-tile.rajchandra.me/daily/?utm_source=cgpa-calculator&utm_medium=funnel_sidebar&utm_campaign=study_break&utm_content=daily_cta&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.classic,
    'https://color-tile.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=funnel_sidebar&utm_campaign=study_break&utm_content=classic_cta&ref_uni=vit&ref_page=vit_gpa'
  );

  const annaUrls = buildColorTileFunnelUrls({
    university: 'ANNA',
    contentGroup: 'college_anna_target_cgpa',
  });
  const parsedAnna = new URL(annaUrls.daily);
  assert.equal(parsedAnna.searchParams.get('ref_uni'), 'anna');
  assert.equal(parsedAnna.searchParams.get('ref_page'), 'college_anna_target_cgpa');

  const fallbackUrls = buildColorTileFunnelUrls({ university: '', contentGroup: '///' });
  const parsedFallback = new URL(fallbackUrls.classic);
  assert.equal(parsedFallback.searchParams.get('ref_uni'), 'vit');
  assert.equal(parsedFallback.searchParams.get('ref_page'), 'vit_gpa');
});

test('initColorTileFunnel skips sitemap and missing body, and prevents duplicate mount', () => {
  assert.equal(initColorTileFunnel({ doc: null }), null);
  assert.equal(initColorTileFunnel({ doc: {} }), null);

  const sitemapEnv = createFakeEnv({ pageType: 'sitemap', university: 'all' });
  assert.equal(initColorTileFunnel({ doc: sitemapEnv.doc, win: sitemapEnv.win }), null);
  assert.equal(sitemapEnv.doc.getElementById('ct-funnel-root'), null);

  const calcEnv = createFakeEnv({ university: 'ktu' });
  const first = initColorTileFunnel({
    doc: calcEnv.doc,
    win: calcEnv.win,
    university: 'ktu',
    contentGroup: 'college_ktu',
  });
  assert.ok(first);
  assert.equal(
    initColorTileFunnel({
      doc: calcEnv.doc,
      win: calcEnv.win,
      university: 'ktu',
      contentGroup: 'college_ktu',
    }),
    null
  );
});

test('open, close, backdrop, Escape key, rel="noopener", and post-calc pulse nudge behave cleanly', () => {
  const { doc, win, sessionData } = createFakeEnv({ university: 'srm' });
  const events = [];
  const promoEvents = [];

  const ctrl = initColorTileFunnel({
    doc,
    win,
    university: 'srm',
    contentGroup: 'college_srm',
    track: (name, props) => events.push({ name, props }),
    trackPromotionSelected: (params) => promoEvents.push(params),
  });

  assert.ok(ctrl);
  assert.equal(ctrl.drawer.hidden, true);
  assert.equal(ctrl.backdrop.hidden, true);
  assert.equal(ctrl.tabBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(ctrl.drawer.getAttribute('aria-hidden'), 'true');
  assert.equal(ctrl.tabBtn.children[0].textContent, '🎨');
  assert.equal(ctrl.tabBtn.children[1].textContent, 'Color Tile 3D');
  assert.equal(ctrl.tabBtn.children[2].textContent, 'Study Break ›');
  assert.equal(ctrl.tabBtn.children[2].getAttribute('aria-hidden'), 'true');

  // Verify initial shown event fires once on load
  assert.deepEqual(events, [
    {
      name: 'funnel_sidebar_shown',
      props: { university: 'srm', content_group: 'college_srm' },
    },
  ]);

  // Verify CTAs have target="_blank", rel="noopener" (NEVER noreferrer), and exact UTMs
  for (const cta of [ctrl.dailyCta, ctrl.classicCta]) {
    assert.equal(cta.getAttribute('target'), '_blank');
    assert.equal(cta.getAttribute('rel'), 'noopener');
    assert.doesNotMatch(cta.getAttribute('rel'), /noreferrer/);
  }
  assert.equal(
    ctrl.dailyCta.getAttribute('href'),
    'https://color-tile.rajchandra.me/daily/?utm_source=cgpa-calculator&utm_medium=funnel_sidebar&utm_campaign=study_break&utm_content=daily_cta&ref_uni=srm&ref_page=college_srm'
  );
  assert.equal(
    ctrl.classicCta.getAttribute('href'),
    'https://color-tile.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=funnel_sidebar&utm_campaign=study_break&utm_content=classic_cta&ref_uni=srm&ref_page=college_srm'
  );

  // Post-calculation pulse nudge applies once per session and NEVER auto-opens drawer
  win.dispatchCustom('cgpa:calculation_completed');
  assert.equal(ctrl.tabBtn.classList.contains('ct-funnel-pulse'), true);
  assert.equal(ctrl.drawer.hidden, true);
  assert.equal(sessionData.get('cgpa_ct_funnel_nudge_shown'), '1');

  // Clicking tab clears pulse, opens drawer, sets trigger='post_calc_nudge'
  ctrl.tabBtn.click();
  assert.equal(ctrl.drawer.hidden, false);
  assert.equal(ctrl.backdrop.hidden, false);
  assert.equal(ctrl.tabBtn.classList.contains('ct-funnel-pulse'), false);
  assert.equal(ctrl.tabBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(ctrl.drawer.getAttribute('aria-hidden'), 'false');
  assert.equal(ctrl.closeBtn.focused, true);
  assert.deepEqual(events.at(-1), {
    name: 'funnel_sidebar_opened',
    props: { university: 'srm', content_group: 'college_srm', trigger: 'post_calc_nudge' },
  });

  // Calling notifyCalculationCompleted while open or again in session is a no-op
  ctrl.notifyCalculationCompleted();
  assert.equal(ctrl.tabBtn.classList.contains('ct-funnel-pulse'), false);

  // Escape closes drawer and restores focus to tab
  const prevented = doc.emitKeydown('Escape');
  assert.equal(prevented, true);
  assert.equal(ctrl.drawer.hidden, true);
  assert.equal(ctrl.backdrop.hidden, true);
  assert.equal(ctrl.tabBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(ctrl.tabBtn.focused, true);
  assert.deepEqual(events.at(-1), {
    name: 'funnel_sidebar_dismissed',
    props: { university: 'srm', content_group: 'college_srm' },
  });

  // Non-Escape key does nothing; backdrop click and close button dismiss cleanly
  assert.equal(doc.emitKeydown('Enter'), false);
  ctrl.tabBtn.click();
  assert.deepEqual(events.at(-1), {
    name: 'funnel_sidebar_opened',
    props: { university: 'srm', content_group: 'college_srm', trigger: 'tab_click' },
  });
  ctrl.backdrop.click();
  assert.equal(ctrl.drawer.hidden, true);

  ctrl.open('tab_click');
  ctrl.open('tab_click'); // no-op when already open
  ctrl.dailyCta.click();
  assert.equal(promoEvents.length, 1);
  assert.equal(promoEvents[0].promotion_id, 'funnel_color_tile_sidebar');
  ctrl.closeBtn.click();
  ctrl.close(); // no-op when already closed
  assert.equal(ctrl.drawer.hidden, true);

  // Toggle closes when open
  ctrl.toggle();
  assert.equal(ctrl.drawer.hidden, false);
  ctrl.toggle();
  assert.equal(ctrl.drawer.hidden, true);

  // Cleanup removes listeners cleanly
  ctrl.destroy();
  assert.equal(doc.getElementById('ct-funnel-root'), null);
});

test('funnel integrates with analytics.js for GA4 (beacon) + Mixpanel dual-write and handles blocked storage', () => {
  const analyticsSource = fs.readFileSync(path.join(ROOT, 'src/js/analytics.js'), 'utf8');
  const gtagCalls = [];
  const loadListeners = [];

  const mockAnalyticsDoc = {
    title: 'CGPA Calculator',
    readyState: 'interactive',
    cookie: '',
    createElement(tag) {
      return { tagName: tag.toUpperCase() };
    },
    getElementsByTagName() {
      return [];
    },
    head: {
      appendChild() {},
    },
  };

  const mockAnalyticsWin = {
    location: { hostname: 'cgpa-calculator.rajchandra.me', hash: '', pathname: '/', search: '' },
    navigator: { webdriver: false },
    document: mockAnalyticsDoc,
    gtag(...args) {
      gtagCalls.push(JSON.parse(JSON.stringify(args)));
    },
    addEventListener(type, fn) {
      if (type === 'load') loadListeners.push(fn);
    },
    clearTimeout() {},
  };

  vm.runInNewContext(analyticsSource, {
    window: mockAnalyticsWin,
    document: mockAnalyticsDoc,
    history: { replaceState() {} },
    URLSearchParams,
    RegExp,
    Array,
    JSON,
    decodeURIComponent,
  });

  const { doc, win } = createFakeEnv({ university: 'vit', storageThrows: true });
  win.track = mockAnalyticsWin.track;
  win.trackPromotionSelected = mockAnalyticsWin.trackPromotionSelected;

  const ctrl = initColorTileFunnel({
    doc,
    win,
    university: 'vit',
    contentGroup: 'vit_quick_cgpa',
  });

  assert.equal(gtagCalls[0][1], 'funnel_sidebar_shown');
  assert.deepEqual(gtagCalls[0][2], {
    university: 'vit',
    content_group: 'vit_quick_cgpa',
  });

  ctrl.tabBtn.click();
  assert.equal(gtagCalls[1][1], 'funnel_sidebar_opened');
  assert.deepEqual(gtagCalls[1][2], {
    university: 'vit',
    content_group: 'vit_quick_cgpa',
    trigger: 'tab_click',
  });

  ctrl.dailyCta.click();
  const clickedGa = gtagCalls.find((call) => call[1] === 'funnel_sidebar_clicked');
  assert.ok(clickedGa);
  assert.deepEqual(clickedGa[2], {
    target_app: 'color_tile',
    cta_variant: 'daily',
    university: 'vit',
    content_group: 'vit_quick_cgpa',
    transport_type: 'beacon',
  });

  const selectPromoGa = gtagCalls.find((call) => call[1] === 'select_promotion');
  assert.ok(selectPromoGa);
  assert.equal(selectPromoGa[2].promotion_id, 'funnel_color_tile_sidebar');
  assert.equal(selectPromoGa[2].promotion_name, 'Color Tile 3D Study Break');
  assert.equal(selectPromoGa[2].creative_slot, 'popout_sidebar');
  assert.equal(selectPromoGa[2].affiliation, 'raj_chandra');
  assert.equal(selectPromoGa[2].transport_type, 'beacon');

  ctrl.classicCta.click();
  const classicGa = gtagCalls.filter((call) => call[1] === 'funnel_sidebar_clicked').at(-1);
  assert.equal(classicGa[2].cta_variant, 'classic');
  assert.equal(classicGa[2].transport_type, 'beacon');

  // Mixpanel queue received all funnel events
  const mixpanelEvents = mockAnalyticsWin.mixpanel
    .filter((entry) => Array.isArray(entry) && entry[0] === 'track')
    .map((entry) => entry[1]);
  assert.equal(mixpanelEvents.includes('funnel_sidebar_shown'), true);
  assert.equal(mixpanelEvents.includes('funnel_sidebar_opened'), true);
  assert.equal(mixpanelEvents.includes('funnel_sidebar_clicked'), true);
  assert.equal(mixpanelEvents.includes('select_promotion'), true);

  // Blocked sessionStorage still allows pulse nudge safely
  ctrl.closeBtn.click();
  ctrl.notifyCalculationCompleted();
  assert.equal(ctrl.tabBtn.classList.contains('ct-funnel-pulse'), true);

  // Analytics throwing inside defaultTrack / defaultTrackPromotionSelected never breaks UI
  const errEnv = createFakeEnv({ university: 'vit' });
  errEnv.win.track = () => {
    throw new Error('ga blocked');
  };
  errEnv.win.trackPromotionSelected = () => {
    throw new Error('promo blocked');
  };
  const errCtrl = initColorTileFunnel({
    doc: errEnv.doc,
    win: errEnv.win,
    university: '',
    contentGroup: '',
  });
  errCtrl.open();
  errCtrl.dailyCta.click();
  errCtrl.close();
  assert.equal(errCtrl.drawer.hidden, true);
});

test('initColorTileFunnel inserts after .calculator-shell when present, falls back to body, and CSS keeps mobile in-flow + desktop 1120px gutter', () => {
  const { doc, win } = createFakeEnv({ university: 'vit' });
  const insertions = [];
  const calcShell = {
    insertAdjacentElement(pos, node) {
      insertions.push({ pos, node });
    },
  };
  doc.querySelector = (sel) => (sel === '.calculator-shell' ? calcShell : null);

  const ctrl = initColorTileFunnel({
    doc,
    win,
    university: 'vit',
    contentGroup: 'vit_gpa',
  });
  assert.equal(insertions.length, 1);
  assert.equal(insertions[0].pos, 'afterend');
  assert.equal(insertions[0].node, ctrl.root);
  assert.equal(doc.body.children.includes(ctrl.root), false);

  // Fallback to doc.body when .calculator-shell is absent
  const fallbackEnv = createFakeEnv({ university: 'anna' });
  fallbackEnv.doc.querySelector = () => null;
  const fallbackCtrl = initColorTileFunnel({
    doc: fallbackEnv.doc,
    win: fallbackEnv.win,
    university: 'anna',
    contentGroup: 'college_anna',
  });
  assert.equal(fallbackEnv.doc.body.children.includes(fallbackCtrl.root), true);

  // CSS rules: mobile in-flow static bar, mobile bottom-sheet drawer, desktop >= 1120px right gutter + vertical tab
  const css = fs.readFileSync(path.join(ROOT, 'src/css/app.css'), 'utf8');
  assert.match(css, /button\.ct-funnel-tab,\s*button\.ct-funnel-tab:focus\s*\{[\s\S]*?position:\s*static;\s*width:\s*100%;/);
  assert.match(css, /\.ct-funnel-drawer\s*\{[\s\S]*?bottom:\s*0;[\s\S]*?border-radius:\s*20px 20px 0 0;/);
  assert.match(css, /@media \(min-width: 1120px\)\s*\{[\s\S]*?\.page-main\s*\{[\s\S]*?padding-inline-end:\s*max\(clamp\(1rem, 2vw, 1\.75rem\), 3rem\);/);
  assert.match(css, /@media \(min-width: 1120px\)\s*\{[\s\S]*?\.ct-funnel-tab-hint\s*\{\s*display:\s*none;\s*\}/);
  assert.doesNotMatch(css, /padding-block-end:\s*calc\(4rem \+ env\(safe-area-inset-bottom/);
});
