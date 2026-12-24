import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  FEATURED_FUNNEL_GAMES,
  buildGamingHubUrl,
  buildColorTileFunnelUrls,
  buildScoreGameNudge,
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

function detachFromParent(node) {
  if (!node || !node.parentNode) return;
  const siblings = node.parentNode.children;
  if (Array.isArray(siblings)) {
    const idx = siblings.indexOf(node);
    if (idx !== -1) siblings.splice(idx, 1);
  }
  if (node.parentNode._afterend && Array.isArray(node.parentNode._afterend)) {
    const idx = node.parentNode._afterend.indexOf(node);
    if (idx !== -1) node.parentNode._afterend.splice(idx, 1);
  }
  node.parentNode = null;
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
    _afterend: [],
    parentNode: null,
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
    listenerCount(type) {
      return (listeners.get(type) || []).length;
    },
    click() {
      for (const fn of listeners.get('click') || []) {
        fn({ target: el, preventDefault() {} });
      }
    },
    append(...nodes) {
      for (const n of nodes) {
        detachFromParent(n);
        n.parentNode = this;
        this.children.push(n);
      }
    },
    prepend(...nodes) {
      for (let i = nodes.length - 1; i >= 0; i -= 1) {
        const n = nodes[i];
        detachFromParent(n);
        n.parentNode = this;
        this.children.unshift(n);
      }
    },
    appendChild(node) {
      detachFromParent(node);
      node.parentNode = this;
      this.children.push(node);
      return node;
    },
    insertAdjacentElement(pos, node) {
      detachFromParent(node);
      node.parentNode = this;
      if (pos === 'afterend') {
        this._afterend.push(node);
      } else {
        this.children.push(node);
      }
      return node;
    },
    remove() {
      detachFromParent(el);
      if (el.id) registry.delete(el.id);
    },
  };
  return el;
}

function createFakeEnv({
  pageType = '',
  university = 'vit',
  storageThrows = false,
  initialSession = {},
  desktopMatches = false,
  hasRightRail = true,
  hasCalcShell = true,
  matchMediaThrows = false,
} = {}) {
  const registry = new Map();
  const winListeners = new Map();
  const sessionData = new Map(Object.entries(initialSession));

  const body = createFakeElement('body', registry);
  body.dataset = { university };
  if (pageType) body.dataset.page = pageType;

  const rightRail = hasRightRail ? createFakeElement('aside', registry) : null;
  if (rightRail) {
    rightRail.setAttribute('class', 'workspace-right');
    rightRail.children.push(createFakeElement('section', registry));
  }

  const calcShell = hasCalcShell ? createFakeElement('article', registry) : null;
  if (calcShell) {
    calcShell.setAttribute('class', 'calculator-shell');
  }

  const desktopQueryListeners = new Set();
  let isDesktop = desktopMatches;
  const desktopMql = {
    media: '(min-width: 1120px)',
    get matches() {
      return isDesktop;
    },
    addEventListener(type, fn) {
      if (type === 'change') desktopQueryListeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === 'change') desktopQueryListeners.delete(fn);
    },
  };

  const doc = {
    body,
    createElement(tag) {
      return createFakeElement(tag, registry);
    },
    createElementNS(_ns, tag) {
      return createFakeElement(tag, registry);
    },
    getElementById(id) {
      return registry.get(id) || null;
    },
    querySelector(sel) {
      if (sel === '.workspace-right') return rightRail;
      if (sel === '.calculator-shell') return calcShell;
      return null;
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
    matchMedia(query) {
      if (matchMediaThrows) {
        throw new Error('matchMedia blocked');
      }
      if (query === '(min-width: 1120px)') {
        return desktopMql;
      }
      return { matches: false, addEventListener() {}, removeEventListener() {} };
    },
    emitDesktopChange(nextMatches) {
      isDesktop = Boolean(nextMatches);
      for (const fn of Array.from(desktopQueryListeners)) {
        fn({ matches: isDesktop, media: '(min-width: 1120px)' });
      }
    },
    getDesktopListenerCount() {
      return desktopQueryListeners.size;
    },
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
    getListenerCount(type) {
      return (winListeners.get(type) || []).length;
    },
    dispatchCustom(type) {
      for (const fn of winListeners.get(type) || []) {
        fn({ type });
      }
    },
  };

  return { doc, win, sessionData, registry, rightRail, calcShell };
}

test('color-tile-funnel.js has zero unsafe DOM sinks, freezes 4 FEATURED_FUNNEL_GAMES, and builds Gaming Hub URLs', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/js/color-tile-funnel.js'), 'utf8');
  assert.doesNotMatch(
    source,
    /innerHTML|outerHTML|document\.write|insertAdjacentHTML|\beval\(|alert\(|confirm\(|prompt\(/
  );

  assert.equal(Object.isFrozen(FEATURED_FUNNEL_GAMES), true);
  assert.deepEqual(
    FEATURED_FUNNEL_GAMES.map((g) => g.id),
    ['cube-runner-3d', 'world-cricket-league', 'reaction-tap', 'snake-zen']
  );
  for (const game of FEATURED_FUNNEL_GAMES) {
    assert.equal(Object.isFrozen(game), true);
    assert.ok(game.title && game.meta && game.path.startsWith('/games/') && game.badge && game.accent && game.icon);
    assert.equal(fs.existsSync(path.join(ROOT, game.icon.replace(/^\//, ''))), true, `Missing game icon ${game.icon}`);
  }

  assert.equal(
    buildGamingHubUrl(),
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=all_games&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    buildGamingHubUrl({
      path: 'games/snake-zen/',
      medium: 'Header!',
      campaign: 'Gaming Hub',
      content: 'snake-zen',
      university: 'KTU',
      contentGroup: 'college_ktu',
    }),
    'https://games.rajchandra.me/games/snake-zen/?utm_source=cgpa-calculator&utm_medium=header&utm_campaign=gaming_hub&utm_content=snake-zen&ref_uni=ktu&ref_page=college_ktu'
  );

  // Path normalization blocks external origins, schemes, and protocol-relative paths
  for (const unsafePath of [
    'https://evil.com/phish',
    'javascript:alert(1)',
    '//evil.com/phish',
    '   ',
    null,
  ]) {
    const parsed = new URL(buildGamingHubUrl({ path: unsafePath }));
    assert.equal(parsed.origin, 'https://games.rajchandra.me');
    assert.equal(parsed.pathname, '/');
  }

  // Token sanitization falls back cleanly on blank/invalid tokens
  const sanitizedFallback = new URL(
    buildGamingHubUrl({
      medium: '///',
      campaign: '',
      content: null,
      university: 123,
      contentGroup: '///',
    })
  );
  assert.equal(sanitizedFallback.searchParams.get('utm_medium'), 'game_shelf');
  assert.equal(sanitizedFallback.searchParams.get('utm_campaign'), 'gaming_hub');
  assert.equal(sanitizedFallback.searchParams.get('utm_content'), 'all_games');
  assert.equal(sanitizedFallback.searchParams.get('ref_uni'), 'vit');
  assert.equal(sanitizedFallback.searchParams.get('ref_page'), 'vit_gpa');

  const vitUrls = buildColorTileFunnelUrls({ university: 'vit', contentGroup: 'vit_gpa' });
  assert.equal(
    vitUrls.hub,
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=all_games&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.cricket,
    'https://games.rajchandra.me/games/world-cricket-league/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=world-cricket-league&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.reaction,
    'https://games.rajchandra.me/games/reaction-tap/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=reaction-tap&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.snake,
    'https://games.rajchandra.me/games/snake-zen/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=snake-zen&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.game2048,
    'https://games.rajchandra.me/games/2048/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=2048&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.daily,
    'https://games.rajchandra.me/daily/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=daily_cta&ref_uni=vit&ref_page=vit_gpa'
  );
  assert.equal(
    vitUrls.classic,
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=classic_cta&ref_uni=vit&ref_page=vit_gpa'
  );

  const annaUrls = buildColorTileFunnelUrls({
    university: 'ANNA',
    contentGroup: 'college_anna_target_cgpa',
  });
  const parsedAnna = new URL(annaUrls.cricket);
  assert.equal(parsedAnna.searchParams.get('ref_uni'), 'anna');
  assert.equal(parsedAnna.searchParams.get('ref_page'), 'college_anna_target_cgpa');

  const defaultUrls = buildColorTileFunnelUrls();
  assert.equal(defaultUrls.hub, vitUrls.hub);
});

test('buildScoreGameNudge picks celebrate vs reset across ec, target, sc/gc/fc thresholds and invalid scores', () => {
  const assertCelebrate = (nudge, uni = 'vit', page = 'vit_gpa') => {
    assert.equal(nudge.label, 'Celebrate with 2-Over Cricket 3D ↗');
    assert.equal(nudge.actionName, 'result_nudge_cricket');
    assert.equal(nudge.gameId, 'world-cricket-league');
    assert.equal(nudge.variant, 'celebrate');
    assert.equal(nudge.external, true);
    assert.equal(
      nudge.href,
      `https://games.rajchandra.me/games/world-cricket-league/?utm_source=cgpa-calculator&utm_medium=result_nudge&utm_campaign=gaming_hub&utm_content=celebrate_cricket&ref_uni=${uni}&ref_page=${page}`
    );
  };

  const assertReset = (nudge, uni = 'vit', page = 'vit_gpa') => {
    assert.equal(nudge.label, 'Quick 60s rush: Prism Rush ↗');
    assert.equal(nudge.actionName, 'result_nudge_cube_runner_3d');
    assert.equal(nudge.gameId, 'cube-runner-3d');
    assert.equal(nudge.variant, 'reset');
    assert.equal(nudge.external, true);
    assert.equal(
      nudge.href,
      `https://games.rajchandra.me/games/cube-runner-3d/?utm_source=cgpa-calculator&utm_medium=result_nudge&utm_campaign=gaming_hub&utm_content=reset_cube_runner_3d&ref_uni=${uni}&ref_page=${page}`
    );
  };

  // Expected Marks (ec): >= 80 celebrates, < 80 resets
  assertCelebrate(buildScoreGameNudge({ tab: 'ec', score: 80, university: 'vit', contentGroup: 'vit_expected_marks' }), 'vit', 'vit_expected_marks');
  assertCelebrate(buildScoreGameNudge({ tab: 'EC', score: '91.5' }));
  assertReset(buildScoreGameNudge({ tab: 'ec', score: 79.99, university: 'vit', contentGroup: 'vit_expected_marks' }), 'vit', 'vit_expected_marks');
  assertReset(buildScoreGameNudge({ tab: 'ec', score: 0 }));

  // Target CGPA (target): <= 8.5 celebrates, > 8.5 resets
  assertCelebrate(buildScoreGameNudge({ tab: 'target', score: 8.5, university: 'anna', contentGroup: 'college_anna_target_cgpa' }), 'anna', 'college_anna_target_cgpa');
  assertCelebrate(buildScoreGameNudge({ tab: 'target', score: 0 }));
  assertReset(buildScoreGameNudge({ tab: 'target', score: 8.51, university: 'anna', contentGroup: 'college_anna_target_cgpa' }), 'anna', 'college_anna_target_cgpa');
  assertReset(buildScoreGameNudge({ tab: 'target', score: 10.5 }));

  // GPA / Quick CGPA / All-Sem CGPA (sc/gc/fc): >= 8.5 celebrates, < 8.5 resets
  for (const tab of ['sc', 'gc', 'fc']) {
    assertCelebrate(buildScoreGameNudge({ tab, score: 8.5, university: 'ktu', contentGroup: 'college_ktu' }), 'ktu', 'college_ktu');
    assertCelebrate(buildScoreGameNudge({ tab, score: '9.40', university: 'srm', contentGroup: 'college_srm' }), 'srm', 'college_srm');
    assertReset(buildScoreGameNudge({ tab, score: 8.49, university: 'ktu', contentGroup: 'college_ktu' }), 'ktu', 'college_ktu');
    assertReset(buildScoreGameNudge({ tab, score: 6.2 }));
  }

  // Non-string tab defaults to 'sc'
  assertCelebrate(buildScoreGameNudge({ tab: null, score: 8.6 }));
  assertReset(buildScoreGameNudge({ tab: 123, score: 8.4 }));

  // Invalid / non-finite / missing scores always fall back to reset
  assertReset(buildScoreGameNudge());
  for (const badScore of [null, undefined, true, false, '', '   ', Number.NaN, Number.POSITIVE_INFINITY, 'not-a-number']) {
    assertReset(buildScoreGameNudge({ tab: 'ec', score: badScore }));
    assertReset(buildScoreGameNudge({ tab: 'target', score: badScore }));
    assertReset(buildScoreGameNudge({ tab: 'sc', score: badScore }));
  }
});

test('initColorTileFunnel skips sitemap/missing doc, prevents duplicate mount, and builds 4-game Gaming Hub shelf DOM', () => {
  assert.equal(initColorTileFunnel(), null);
  assert.equal(initColorTileFunnel({ doc: null }), null);
  assert.equal(initColorTileFunnel({ doc: {} }), null);

  const sitemapBodyEnv = createFakeEnv({ pageType: 'sitemap', university: 'all' });
  assert.equal(initColorTileFunnel({ doc: sitemapBodyEnv.doc, win: sitemapBodyEnv.win }), null);
  assert.equal(sitemapBodyEnv.doc.getElementById('ct-funnel-root'), null);

  const sitemapParamEnv = createFakeEnv({ university: 'vit' });
  assert.equal(
    initColorTileFunnel({ doc: sitemapParamEnv.doc, win: sitemapParamEnv.win, pageType: 'sitemap' }),
    null
  );

  // Body dataset university fallback + duplicate mount protection
  const calcEnv = createFakeEnv({ university: 'ktu' });
  const first = initColorTileFunnel({
    doc: calcEnv.doc,
    win: calcEnv.win,
    university: '',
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

  const root = calcEnv.doc.getElementById('ct-funnel-root');
  assert.equal(root, first.root);
  assert.equal(root.tagName, 'SECTION');
  assert.equal(root.className, 'gh-shelf');
  assert.equal(root.getAttribute('aria-labelledby'), 'ct-funnel-title');

  const [topBar, header, grid] = root.children;
  assert.equal(topBar.className, 'gh-shelf-top');
  assert.equal(topBar.children[0].className, 'gh-shelf-eyebrow');
  assert.equal(topBar.children[0].children[0].tagName, 'SVG');
  assert.equal(topBar.children[0].children[0].getAttribute('aria-hidden'), 'true');
  assert.equal(topBar.children[0].children[1].textContent, 'Two Minute Break');
  assert.equal(topBar.children[0].children[2].textContent, '2MB');
  assert.equal(topBar.children[1], first.allLink);

  assert.equal(header.className, 'gh-shelf-header');
  assert.equal(header.children[0].id, 'ct-funnel-title');
  assert.equal(header.children[0].textContent, 'Take a two-minute break.');
  assert.equal(header.children[1].textContent, '12 free browser games · 5 in 3D · No downloads');

  const allLink = first.allLink;
  assert.equal(allLink.id, 'ct-funnel-cta-all');
  assert.equal(allLink.getAttribute('target'), '_blank');
  assert.equal(allLink.getAttribute('rel'), 'noopener');
  assert.equal(allLink.getAttribute('aria-label'), 'Play all 12 games on Two Minute Break');
  assert.doesNotMatch(allLink.getAttribute('rel'), /noreferrer/);
  assert.equal(allLink.getAttribute('data-game-id'), 'all');
  assert.equal(allLink.textContent, 'All 12 ↗');
  assert.equal(
    allLink.getAttribute('href'),
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=all_games&ref_uni=ktu&ref_page=college_ktu'
  );

  assert.equal(grid.tagName, 'UL');
  assert.equal(grid.className, 'gh-shelf-grid');
  assert.equal(grid.getAttribute('role'), 'list');
  assert.equal(grid.children.length, 4);
  assert.equal(first.gameLinks.length, 4);

  FEATURED_FUNNEL_GAMES.forEach((game, idx) => {
    const li = grid.children[idx];
    assert.equal(li.tagName, 'LI');
    const chip = first.gameLinks[idx];
    assert.equal(li.children[0], chip);
    assert.equal(chip.id, `ct-funnel-cta-${game.id}`);
    assert.equal(chip.className, 'gh-game-chip');
    assert.equal(chip.getAttribute('target'), '_blank');
    assert.equal(chip.getAttribute('rel'), 'noopener');
    assert.doesNotMatch(chip.getAttribute('rel'), /noreferrer/);
    assert.equal(chip.getAttribute('data-game-id'), game.id);
    assert.equal(
      chip.getAttribute('href'),
      `https://games.rajchandra.me${game.path}?utm_source=cgpa-calculator&utm_medium=game_shelf&utm_campaign=gaming_hub&utm_content=${game.id}&ref_uni=ktu&ref_page=college_ktu`
    );
    const card = chip.children[0];
    assert.equal(card.tagName, 'ARTICLE');
    assert.equal(card.className, 'gh-game-chip-card');
    assert.equal(card.children[0].children[0].tagName, 'IMG');
    assert.equal(card.children[0].children[0].getAttribute('src'), game.icon);
    assert.equal(card.children[0].children[0].getAttribute('alt'), '');
    assert.equal(card.children[0].children[0].getAttribute('width'), '38');
    assert.equal(card.children[0].children[0].getAttribute('height'), '38');
    assert.equal(card.children[0].children[1].textContent, game.badge);
    assert.equal(card.children[1].textContent, game.title);
    assert.equal(card.children[2].textContent, game.meta);
  });
});

test('initColorTileFunnel places shelf by viewport (desktop rail vs below calc vs body fallback), relocates on matchMedia change, and cleans up on destroy()', () => {
  // 1. Desktop (>= 1120px) prepends into .workspace-right
  const desktopEnv = createFakeEnv({ university: 'vit', desktopMatches: true });
  const desktopEvents = [];
  const desktopCtrl = initColorTileFunnel({
    doc: desktopEnv.doc,
    win: desktopEnv.win,
    university: 'vit',
    contentGroup: 'vit_gpa',
    track: (name, props) => desktopEvents.push({ name, props }),
  });
  assert.equal(desktopEnv.rightRail.children[0], desktopCtrl.root);
  assert.equal(desktopEnv.calcShell._afterend.length, 0);
  assert.deepEqual(desktopEvents, [
    {
      name: 'funnel_shelf_shown',
      props: { university: 'vit', content_group: 'vit_gpa', placement: 'desktop_right_rail' },
    },
  ]);

  // 2. Mobile (< 1120px) mounts afterend of .calculator-shell and relocates dynamically on matchMedia change
  const mobileEnv = createFakeEnv({ university: 'srm', desktopMatches: false });
  const mobileEvents = [];
  const mobileCtrl = initColorTileFunnel({
    doc: mobileEnv.doc,
    win: mobileEnv.win,
    university: 'srm',
    contentGroup: 'college_srm',
    track: (name, props) => mobileEvents.push({ name, props }),
  });
  assert.equal(mobileEnv.calcShell._afterend[0], mobileCtrl.root);
  assert.equal(mobileEnv.rightRail.children.includes(mobileCtrl.root), false);
  assert.deepEqual(mobileEvents, [
    {
      name: 'funnel_shelf_shown',
      props: { university: 'srm', content_group: 'college_srm', placement: 'mobile_below_calc' },
    },
  ]);

  // Resize mobile -> desktop moves shelf to .workspace-right prepend
  mobileEnv.win.emitDesktopChange(true);
  assert.equal(mobileEnv.rightRail.children[0], mobileCtrl.root);
  assert.equal(mobileEnv.calcShell._afterend.includes(mobileCtrl.root), false);

  // Resize desktop -> mobile moves shelf back to .calculator-shell afterend
  mobileEnv.win.emitDesktopChange(false);
  assert.equal(mobileEnv.calcShell._afterend[0], mobileCtrl.root);
  assert.equal(mobileEnv.rightRail.children.includes(mobileCtrl.root), false);

  // Direct placeShelf() without event reads current matchMedia().matches
  assert.equal(mobileCtrl.placeShelf(), 'mobile_below_calc');

  // Listeners are registered before destroy()
  assert.equal(mobileEnv.win.getDesktopListenerCount(), 1);
  assert.equal(mobileEnv.win.getListenerCount('cgpa:calculation_completed'), 1);
  assert.equal(mobileCtrl.allLink.listenerCount('click'), 1);

  // destroy() unregisters all listeners and removes #ct-funnel-root
  mobileCtrl.destroy();
  assert.equal(mobileEnv.doc.getElementById('ct-funnel-root'), null);
  assert.equal(mobileEnv.win.getDesktopListenerCount(), 0);
  assert.equal(mobileEnv.win.getListenerCount('cgpa:calculation_completed'), 0);
  assert.equal(mobileCtrl.allLink.listenerCount('click'), 0);
  for (const link of mobileCtrl.gameLinks) {
    assert.equal(link.listenerCount('click'), 0);
  }
  mobileEnv.win.emitDesktopChange(true);
  assert.equal(mobileEnv.rightRail.children.includes(mobileCtrl.root), false);

  // 3. Body fallback when both .workspace-right and .calculator-shell are absent, even if matchMedia throws
  const fallbackEnv = createFakeEnv({
    university: 'anna',
    hasRightRail: false,
    hasCalcShell: false,
    matchMediaThrows: true,
  });
  const fallbackEvents = [];
  const fallbackCtrl = initColorTileFunnel({
    doc: fallbackEnv.doc,
    win: fallbackEnv.win,
    university: 'anna',
    contentGroup: 'college_anna',
    track: (name, props) => fallbackEvents.push({ name, props }),
  });
  assert.equal(fallbackEnv.doc.body.children.includes(fallbackCtrl.root), true);
  assert.deepEqual(fallbackEvents, [
    {
      name: 'funnel_shelf_shown',
      props: { university: 'anna', content_group: 'college_anna', placement: 'body_fallback' },
    },
  ]);
});

test('notifyCalculationCompleted highlights shelf once per session and tolerates blocked sessionStorage', () => {
  const env = createFakeEnv({ university: 'vit' });
  const ctrl = initColorTileFunnel({
    doc: env.doc,
    win: env.win,
    university: 'vit',
    contentGroup: 'vit_gpa',
  });

  assert.equal(ctrl.root.classList.contains('gh-shelf-highlight'), false);
  env.win.dispatchCustom('cgpa:calculation_completed');
  assert.equal(ctrl.root.classList.contains('gh-shelf-highlight'), true);
  assert.equal(env.sessionData.get('cgpa_ct_funnel_nudge_shown'), '1');

  ctrl.root.classList.remove('gh-shelf-highlight');
  ctrl.notifyCalculationCompleted();
  assert.equal(ctrl.root.classList.contains('gh-shelf-highlight'), false);

  // Subsequent init in same session remembers cgpa_ct_funnel_nudge_shown === '1'
  const secondEnv = createFakeEnv({
    university: 'vit',
    initialSession: { cgpa_ct_funnel_nudge_shown: '1' },
  });
  const secondCtrl = initColorTileFunnel({
    doc: secondEnv.doc,
    win: secondEnv.win,
    university: 'vit',
    contentGroup: 'vit_gpa',
  });
  secondCtrl.notifyCalculationCompleted();
  assert.equal(secondCtrl.root.classList.contains('gh-shelf-highlight'), false);

  // Blocked sessionStorage still highlights once in memory without throwing
  const blockedEnv = createFakeEnv({ university: 'vit', storageThrows: true });
  const blockedCtrl = initColorTileFunnel({
    doc: blockedEnv.doc,
    win: blockedEnv.win,
    university: 'vit',
    contentGroup: 'vit_gpa',
  });
  blockedCtrl.notifyCalculationCompleted();
  assert.equal(blockedCtrl.root.classList.contains('gh-shelf-highlight'), true);
  blockedCtrl.root.classList.remove('gh-shelf-highlight');
  blockedCtrl.notifyCalculationCompleted();
  assert.equal(blockedCtrl.root.classList.contains('gh-shelf-highlight'), false);
});

test('funnel integrates with analytics.js for GA4 (beacon) + Mixpanel dual-write and catches emitter errors', () => {
  const analyticsSource = fs.readFileSync(path.join(ROOT, 'src/js/analytics.js'), 'utf8');
  const gtagCalls = [];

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
    addEventListener() {},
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

  const { doc, win } = createFakeEnv({ university: 'vit', desktopMatches: true });
  win.track = mockAnalyticsWin.track;
  win.trackPromotionSelected = mockAnalyticsWin.trackPromotionSelected;

  const ctrl = initColorTileFunnel({
    doc,
    win,
    university: 'vit',
    contentGroup: 'vit_quick_cgpa',
  });

  assert.equal(gtagCalls[0][1], 'funnel_shelf_shown');
  assert.deepEqual(gtagCalls[0][2], {
    university: 'vit',
    content_group: 'vit_quick_cgpa',
    placement: 'desktop_right_rail',
  });

  // Click each featured game link + all-games link
  for (const link of [ctrl.allLink, ...ctrl.gameLinks]) {
    const gameId = link.getAttribute('data-game-id');
    link.click();

    const clickedGa = gtagCalls.filter((call) => call[1] === 'funnel_game_clicked').at(-1);
    assert.ok(clickedGa);
    assert.deepEqual(clickedGa[2], {
      target_app: 'gaming_hub',
      game_id: gameId,
      cta_variant: gameId,
      university: 'vit',
      content_group: 'vit_quick_cgpa',
      transport_type: 'beacon',
    });

    const selectPromoGa = gtagCalls.filter((call) => call[1] === 'select_promotion').at(-1);
    assert.ok(selectPromoGa);
    assert.equal(selectPromoGa[2].promotion_id, 'funnel_gaming_hub_shelf');
    assert.equal(selectPromoGa[2].promotion_name, 'Two Minute Break');
    assert.equal(selectPromoGa[2].creative_name, gameId);
    assert.equal(selectPromoGa[2].creative_slot, 'game_shelf');
    assert.equal(selectPromoGa[2].affiliation, 'raj_chandra');
    assert.equal(selectPromoGa[2].transport_type, 'beacon');
    assert.equal(selectPromoGa[2].items[0].item_id, 'funnel_gaming_hub_shelf');
  }

  // Mixpanel queue received funnel_shelf_shown, funnel_game_clicked, and select_promotion
  const mixpanelEvents = mockAnalyticsWin.mixpanel
    .filter((entry) => Array.isArray(entry) && entry[0] === 'track')
    .map((entry) => entry[1]);
  assert.equal(mixpanelEvents.includes('funnel_shelf_shown'), true);
  assert.equal(mixpanelEvents.includes('funnel_game_clicked'), true);
  assert.equal(mixpanelEvents.includes('select_promotion'), true);

  // Custom callbacks + analytics error tolerance when default emitters throw
  const customPromoEvents = [];
  const customEnv = createFakeEnv({ university: 'anna' });
  const customCtrl = initColorTileFunnel({
    doc: customEnv.doc,
    win: customEnv.win,
    university: 'anna',
    contentGroup: 'college_anna',
    trackPromotionSelected: (p) => customPromoEvents.push(p),
  });
  customCtrl.allLink.click();
  assert.equal(customPromoEvents.length, 1);
  assert.equal(customPromoEvents[0].creative_slot, 'game_shelf');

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
  errCtrl.allLink.click();
  errCtrl.gameLinks[0].click();
  errCtrl.destroy();
  assert.equal(errEnv.doc.getElementById('ct-funnel-root'), null);

  // Tolerates win=null, missing dataset/querySelector/prepend/insertAdjacentElement, and absent win.track
  const bareRegistry = new Map();
  const bareBody = createFakeElement('body', bareRegistry);
  delete bareBody.dataset;
  const bareDoc = {
    body: bareBody,
    createElement: (tag) => createFakeElement(tag, bareRegistry),
    querySelector: (sel) => (sel === '.workspace-right' || sel === '.calculator-shell' ? {} : null),
  };
  const bareCtrl = initColorTileFunnel({
    doc: bareDoc,
    win: null,
    university: '',
    contentGroup: '',
  });
  assert.ok(bareCtrl);
  assert.equal(bareBody.children.includes(bareCtrl.root), true);
  bareCtrl.allLink.click();
  bareCtrl.notifyCalculationCompleted();
  assert.equal(bareCtrl.root.classList.contains('gh-shelf-highlight'), true);
  bareCtrl.destroy();
});
