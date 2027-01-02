import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ANNOUNCEMENT_BANNER,
  PERSONAL_PROMOS,
  PERSONAL_PROMOS_ENABLED,
  TAB_ALIASES,
  expandTabs,
  isInternalRajchandraUrl,
  isSafeHttpUrl,
  matchPromo,
  matchPromos,
  matchesNumericRule,
  matchesPromoRule,
  pickNextPromo,
  renderAnnouncementBanner,
  renderPersonalPromo,
  resolveAnnouncementBanner,
  resolveLinkRel,
  resolvePromoAffiliation,
  resolvePromoCtaUrl,
} from '../src/js/promos.js';

function createFakeElement(tagName) {
  const attrs = new Map();
  const listeners = new Map();
  return {
    tagName: tagName.toUpperCase(),
    className: '',
    textContent: '',
    hidden: false,
    children: [],
    setAttribute(name, value) {
      attrs.set(name, String(value));
    },
    getAttribute(name) {
      return attrs.get(name) ?? null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    click() {
      for (const fn of listeners.get('click') || []) fn({});
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
  };
}

function createFakeDoc() {
  return {
    createElement(tag) {
      return createFakeElement(tag);
    },
  };
}

test('TAB_ALIASES and PERSONAL_PROMOS expose frozen rule definitions and defaults', () => {
  assert.deepEqual(TAB_ALIASES.gpa, ['sc']);
  assert.deepEqual(TAB_ALIASES.cgpa, ['gc', 'fc']);
  assert.deepEqual(TAB_ALIASES['quick-cgpa'], ['gc']);
  assert.deepEqual(TAB_ALIASES['all-sem'], ['fc']);
  assert.deepEqual(TAB_ALIASES['expected-marks'], ['ec']);

  assert.equal(PERSONAL_PROMOS.length, 8);
  const activePromos = PERSONAL_PROMOS.filter((p) => p.enabled !== false);
  assert.equal(activePromos.length, 7);
  for (const promo of activePromos) {
    assert.equal(new URL(promo.ctaUrl).hostname, 'games.rajchandra.me');
    assert.equal(promo.priority, 100);
    assert.equal(promo.disclosure, 'By Raj Chandra');
    assert.doesNotMatch(promo.id, /day20|linkedin|twitter|forkfolio/i);
  }

  const colorTile = PERSONAL_PROMOS.find((p) => p.id === 'personal-color-tile');
  assert.equal(colorTile.enabled, true);
  assert.equal(colorTile.priority, 100);
  assert.equal(colorTile.badge, 'Two Minute Break');
  assert.equal(colorTile.title, 'Take a two-minute break');
  assert.equal(
    colorTile.body,
    '12 free browser games (5 in 3D) — Prism Rush, World Cricket 3D, Snake Zen, 2048 & Reaction Tap.'
  );
  assert.equal(colorTile.ctaLabel, 'Open Two Minute Break ↗');
  assert.equal(
    colorTile.ctaUrl,
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const prismRush = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-cube-runner');
  assert.equal(prismRush.enabled, true);
  assert.equal(prismRush.priority, 100);
  assert.equal(prismRush.title, 'Dodge hurdles at speed in Prism Rush');
  assert.equal(prismRush.ctaLabel, 'Play Prism Rush ↗');
  assert.equal(
    prismRush.ctaUrl,
    'https://games.rajchandra.me/games/cube-runner-3d/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const cricket = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-cricket');
  assert.equal(cricket.enabled, true);
  assert.equal(cricket.priority, 100);
  assert.equal(cricket.badge, '3D Cricket');
  assert.equal(cricket.ctaLabel, 'Play Cricket 3D ↗');
  assert.equal(
    cricket.ctaUrl,
    'https://games.rajchandra.me/games/world-cricket-league/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const reaction = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-reaction');
  assert.equal(reaction.enabled, true);
  assert.equal(reaction.priority, 100);
  assert.equal(reaction.badge, 'Reflex Challenge');
  assert.equal(reaction.ctaLabel, 'Play Reaction Tap ↗');
  assert.equal(
    reaction.ctaUrl,
    'https://games.rajchandra.me/games/reaction-tap/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const snakeZen = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-snake-zen');
  assert.equal(snakeZen.enabled, true);
  assert.equal(snakeZen.priority, 100);
  assert.equal(snakeZen.badge, 'Arcade Classic');
  assert.equal(snakeZen.ctaLabel, 'Play Snake Zen ↗');
  assert.equal(
    snakeZen.ctaUrl,
    'https://games.rajchandra.me/games/snake-zen/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const chill2048 = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-2048');
  assert.equal(chill2048.enabled, true);
  assert.equal(chill2048.priority, 100);
  assert.equal(chill2048.badge, 'Calm Puzzle');
  assert.equal(chill2048.ctaLabel, 'Play 2048 Chill ↗');
  assert.equal(
    chill2048.ctaUrl,
    'https://games.rajchandra.me/games/2048/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const colorTile3d = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-color-tile-3d');
  assert.equal(colorTile3d.enabled, true);
  assert.equal(colorTile3d.priority, 100);
  assert.equal(colorTile3d.badge, '3D Color Studio');
  assert.equal(colorTile3d.ctaLabel, 'Play Color Tile ↗');
  assert.equal(
    colorTile3d.ctaUrl,
    'https://games.rajchandra.me/color-tile/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub'
  );
  const affiliate = PERSONAL_PROMOS.find((p) => p.id === 'affiliate-template-expected-marks');
  assert.equal(affiliate.enabled, false);
  assert.equal(affiliate.priority, 70);
  assert.equal(affiliate.disclosure, 'Affiliate');
});

test('isSafeHttpUrl allows only http/https URLs and rejects unsafe schemes or malformed inputs', () => {
  assert.equal(isSafeHttpUrl('https://day20.rajchandra.me/?x=1'), true);
  assert.equal(isSafeHttpUrl('http://localhost:3000/test'), true);

  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('mailto:test@example.com'), false);
  assert.equal(isSafeHttpUrl('/relative/path'), false);
  assert.equal(isSafeHttpUrl('http://[invalid'), false);
  assert.equal(isSafeHttpUrl(''), false);
  assert.equal(isSafeHttpUrl('   '), false);
  assert.equal(isSafeHttpUrl(null), false);
  assert.equal(isSafeHttpUrl(42), false);
});

test('internal rajchandra.me detection, rel resolution, affiliation, and dynamic utm_content work cleanly', () => {
  assert.equal(isInternalRajchandraUrl('https://rajchandra.me/'), true);
  assert.equal(isInternalRajchandraUrl('https://day20.rajchandra.me/students/'), true);
  assert.equal(isInternalRajchandraUrl('https://notrajchandra.me/'), false);
  assert.equal(isInternalRajchandraUrl('https://linkedin.com/in/rajchandra3/'), false);
  assert.equal(isInternalRajchandraUrl('javascript:alert(1)'), false);

  assert.equal(resolvePromoAffiliation('By Raj Chandra'), 'raj_chandra');
  assert.equal(resolvePromoAffiliation('Affiliate'), 'affiliate');
  assert.equal(resolvePromoAffiliation('Sponsored'), 'sponsor');
  assert.equal(resolvePromoAffiliation(null), 'raj_chandra');

  assert.equal(resolveLinkRel('https://day20.rajchandra.me/students/', 'By Raj Chandra'), 'noopener');
  assert.equal(resolveLinkRel('https://day20.rajchandra.me/students/', 'Affiliate'), 'noopener sponsored');
  assert.equal(resolveLinkRel('https://www.linkedin.com/in/rajchandra3/', 'By Raj Chandra'), 'noopener noreferrer');
  assert.equal(resolveLinkRel('https://example.com/deal', 'Affiliate'), 'noopener noreferrer sponsored');

  const snakeZen = PERSONAL_PROMOS.find((p) => p.id === 'personal-gaming-snake-zen');
  assert.equal(
    resolvePromoCtaUrl(snakeZen, { university: 'vit', tab: 'sc' }),
    'https://games.rajchandra.me/games/snake-zen/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub&utm_content=vit_sc'
  );
  const gamingHubPromo = PERSONAL_PROMOS.find((p) => p.id === 'personal-color-tile');
  assert.equal(
    resolvePromoCtaUrl(gamingHubPromo, { university: 'vit', tab: 'sc' }),
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub&utm_content=vit_sc'
  );
  assert.equal(resolveLinkRel(gamingHubPromo.ctaUrl, gamingHubPromo.disclosure), 'noopener');
  assert.equal(
    resolvePromoCtaUrl(snakeZen, { university: 'ANNA', tab: 'target' }),
    'https://games.rajchandra.me/games/snake-zen/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub&utm_content=anna_target'
  );
  // Preserves existing utm_content and skips non-internal or contextless calls
  assert.equal(
    resolvePromoCtaUrl(
      { ctaUrl: 'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_content=fixed' },
      { university: 'vit', tab: 'gc' }
    ),
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_content=fixed'
  );
  assert.equal(
    resolvePromoCtaUrl(snakeZen, { university: '', tab: '' }),
    snakeZen.ctaUrl
  );
  assert.equal(
    resolvePromoCtaUrl(snakeZen, { university: 123, tab: null }),
    snakeZen.ctaUrl
  );
  assert.equal(
    resolvePromoCtaUrl({ ctaUrl: 'https://rajchandra.me/?utm_source=other' }, { university: 'vit', tab: 'sc' }),
    'https://rajchandra.me/?utm_source=other'
  );
  assert.equal(
    resolvePromoCtaUrl({ ctaUrl: 'https://www.linkedin.com/in/rajchandra3/' }, { university: 'vit', tab: 'sc' }),
    'https://www.linkedin.com/in/rajchandra3/'
  );
  assert.equal(resolvePromoCtaUrl({ ctaUrl: 'javascript:bad()' }, { university: 'vit', tab: 'sc' }), '');
  assert.equal(resolvePromoCtaUrl(null), '');
});

test('expandTabs maps aliases and lowercased tab IDs into a Set', () => {
  assert.deepEqual(Array.from(expandTabs(['cgpa'])), ['gc', 'fc']);
  assert.deepEqual(Array.from(expandTabs(['gpa', 'quick-cgpa', 'all-sem', 'expected-marks'])), [
    'sc',
    'gc',
    'fc',
    'ec',
  ]);
  assert.deepEqual(Array.from(expandTabs(['*', ' SC ', '', null, 123, 'toString'])), [
    '*',
    'sc',
    'tostring',
  ]);
  assert.deepEqual(Array.from(expandTabs(null)), []);
  assert.deepEqual(Array.from(expandTabs('cgpa')), []);
});

test('matchesNumericRule enforces strict gt/gte/lt/lte bounds and rejects non-finite values', () => {
  assert.equal(matchesNumericRule(undefined, null), true);
  assert.equal(matchesNumericRule(NaN, undefined), true);

  assert.equal(matchesNumericRule(NaN, { gt: 0 }), false);
  assert.equal(matchesNumericRule(Infinity, { gt: 0 }), false);
  assert.equal(matchesNumericRule('9.5', { gt: 9 }), false);
  assert.equal(matchesNumericRule(null, { gte: 0 }), false);

  assert.equal(matchesNumericRule(9, { gt: 9 }), false);
  assert.equal(matchesNumericRule(9.0, { gt: 9 }), false);
  assert.equal(matchesNumericRule(9.01, { gt: 9 }), true);

  assert.equal(matchesNumericRule(8.49, { gte: 8.5 }), false);
  assert.equal(matchesNumericRule(8.5, { gte: 8.5 }), true);
  assert.equal(matchesNumericRule(0, { gte: 0 }), true);

  assert.equal(matchesNumericRule(75, { lt: 75 }), false);
  assert.equal(matchesNumericRule(74.99, { lt: 75 }), true);

  assert.equal(matchesNumericRule(20.01, { lte: 20 }), false);
  assert.equal(matchesNumericRule(20, { lte: 20 }), true);

  assert.equal(matchesNumericRule(15, { gte: 10, lte: 20 }), true);
  assert.equal(matchesNumericRule(21, { gte: 10, lte: 20 }), false);
});

test('matchesPromoRule validates enabled flag, URL safety, tabs, universities, result, and credits', () => {
  const baseRule = {
    id: 'test-rule',
    enabled: true,
    ctaUrl: 'https://example.com',
    when: {
      tabs: ['cgpa'],
      universities: ['vit', 'ktu'],
      result: { gt: 9 },
      credits: { gte: 15, lte: 30 },
    },
  };

  assert.equal(matchesPromoRule(null, {}), false);
  assert.equal(matchesPromoRule({ ...baseRule, enabled: false }, { tab: 'gc', university: 'vit', result: 9.5, credits: 20 }), false);
  assert.equal(matchesPromoRule({ ...baseRule, ctaUrl: 'javascript:alert(1)' }, { tab: 'gc', university: 'vit', result: 9.5, credits: 20 }), false);

  // Matching Quick CGPA & All-Sem CGPA via 'cgpa' alias
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', university: 'VIT', result: 9.1, credits: 20 }), true);
  assert.equal(matchesPromoRule(baseRule, { tab: 'FC', university: 'ktu', result: 9.5, credits: 15 }), true);

  // Boundary & mismatch checks
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', university: 'vit', result: 9.0, credits: 20 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: 'sc', university: 'vit', result: 9.5, credits: 20 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', university: 'anna', result: 9.5, credits: 20 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', university: '', result: 9.5, credits: 20 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', result: 9.5, credits: 20 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', university: 'vit', result: 9.5, credits: 14 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: 'gc', university: 'vit', result: 9.5, credits: 31 }), false);
  assert.equal(matchesPromoRule(baseRule, { tab: null, university: 'vit', result: 9.5, credits: 20 }), false);
  assert.equal(matchesPromoRule(baseRule, null), false);

  // Omitted universities matches any; non-array universities rejects; missing `when` fails tab check
  assert.equal(
    matchesPromoRule(
      { id: 'any-uni', ctaUrl: 'https://example.com', when: { tabs: ['*'] } },
      { tab: 'sc' }
    ),
    true
  );
  assert.equal(
    matchesPromoRule(
      { id: 'bad-uni', ctaUrl: 'https://example.com', when: { tabs: ['*'], universities: 'vit' } },
      { tab: 'sc', university: 'vit' }
    ),
    false
  );
  assert.equal(
    matchesPromoRule(
      { id: 'non-str-uni', ctaUrl: 'https://example.com', when: { tabs: ['*'], universities: [123] } },
      { tab: 'sc', university: 'vit' }
    ),
    false
  );
  assert.equal(matchesPromoRule({ id: 'no-when', ctaUrl: 'https://example.com' }, { tab: 'sc' }), false);
});

test('matchPromos & pickNextPromo rotate all 7 priority-100 Two Minute Break game promos (100% Two Minute Break share) without non-game promos', () => {
  assert.equal(PERSONAL_PROMOS_ENABLED, true);
  assert.equal(ANNOUNCEMENT_BANNER.enabled, false);
  assert.equal(ANNOUNCEMENT_BANNER.adFallbackEnabled, true);

  // Explicit kill-switch suppresses all personal promos
  assert.deepEqual(
    matchPromos({ tab: 'gc', university: 'vit', result: 9.5, credits: 22 }, PERSONAL_PROMOS, new Set(), {
      enabled: false,
    }),
    []
  );
  assert.equal(
    pickNextPromo({ tab: 'gc', university: 'vit', result: 9.5 }, { enabled: false }),
    null
  );

  const expectedActiveIds = [
    'personal-color-tile',
    'personal-gaming-cube-runner',
    'personal-gaming-cricket',
    'personal-gaming-reaction',
    'personal-gaming-snake-zen',
    'personal-gaming-2048',
    'personal-gaming-color-tile-3d',
  ];

  // Every tab and score (0, 6.5, 9.8) matches all 7 active Two Minute Break promos
  for (const ctx of [
    { tab: 'sc', university: 'vit', result: 0, credits: 4 },
    { tab: 'gc', university: 'anna', result: 6.5, credits: 80 },
    { tab: 'ec', university: 'vit', result: 42 },
    { tab: 'fc', university: 'ktu', result: 9.8, credits: 140 },
  ]) {
    const matched = matchPromos(ctx);
    assert.deepEqual(
      matched.map((p) => p.id),
      expectedActiveIds
    );
    assert.equal(matchPromo(ctx)?.id, 'personal-color-tile');
  }

  // Top-tier priority-100 pool has 7 entries (100% Two Minute Break share)
  const topTierPicks = [0, 1 / 7, 2 / 7, 3 / 7, 4 / 7, 5 / 7, 6 / 7].map(
    (roll) => pickNextPromo({ tab: 'sc', university: 'vit', result: 8.8 }, { random: () => roll + 0.01 })?.id
  );
  assert.deepEqual(topTierPicks, expectedActiveIds);

  // Disabled affiliate template can still be enabled for targeted rules
  const withAffiliateEnabled = PERSONAL_PROMOS.map((p) =>
    p.id === 'affiliate-template-expected-marks' ? { ...p, enabled: true, priority: 150 } : p
  );
  assert.equal(
    matchPromo({ tab: 'ec', university: 'vit', result: 74.9 }, withAffiliateEnabled)?.id,
    'affiliate-template-expected-marks'
  );

  // Dismissed IDs filter out dismissed promos cleanly
  assert.deepEqual(
    matchPromos(
      { tab: 'gc', university: 'vit', result: 7.5 },
      PERSONAL_PROMOS,
      new Set(['personal-color-tile'])
    ).map((p) => p.id),
    expectedActiveIds.slice(1)
  );
  assert.equal(
    pickNextPromo(
      { tab: 'gc', university: 'vit', result: 7.5 },
      { dismissedIds: expectedActiveIds.slice(0, 6) }
    )?.id,
    'personal-gaming-color-tile-3d'
  );
  assert.equal(
    pickNextPromo(
      { tab: 'gc', university: 'vit', result: 7.5 },
      { dismissedIds: expectedActiveIds }
    ),
    null
  );
  assert.equal(
    matchPromo({ tab: 'gc', university: 'vit', result: 9.5 }, PERSONAL_PROMOS, null)?.id,
    'personal-color-tile'
  );

  // Consecutive pickNextPromo calls NEVER repeat lastPromoId when 2+ candidates exist
  const first = pickNextPromo(
    { tab: 'sc', university: 'vit', result: 7.0 },
    { lastPromoId: '', random: () => 0 }
  );
  assert.equal(first.id, 'personal-color-tile');

  const second = pickNextPromo(
    { tab: 'sc', university: 'vit', result: 7.0 },
    { lastPromoId: first.id, random: () => 0 }
  );
  assert.equal(second.id, 'personal-gaming-cube-runner');
  assert.notEqual(second.id, first.id);

  const third = pickNextPromo(
    { tab: 'sc', university: 'vit', result: 7.0 },
    { lastPromoId: second.id, random: () => 0.99 }
  );
  assert.equal(third.id, 'personal-gaming-color-tile-3d');
  assert.notEqual(third.id, second.id);

  // Out-of-bounds / non-finite random() and single-item fallback when filtered pool empties
  assert.equal(
    pickNextPromo(
      { tab: 'sc', university: 'vit', result: 7.0 },
      { lastPromoId: 'personal-color-tile', random: () => Number.NaN }
    )?.id,
    'personal-gaming-cube-runner'
  );
  assert.equal(
    pickNextPromo(
      { tab: 'sc', university: 'vit', result: 7.0 },
      {
        promos: [
          { id: 'only-a', priority: 10, ctaUrl: 'https://example.com/a', when: { tabs: ['*'] } },
          { id: 'only-a', priority: 10, ctaUrl: 'https://example.com/a', when: { tabs: ['*'] } },
        ],
        lastPromoId: 'only-a',
        random: () => 5,
      }
    )?.id,
    'only-a'
  );

  // Priority sorting & tie-breaking + non-finite priority coverage
  const tiedPromos = [
    null,
    { id: 'first', priority: 'bad', ctaUrl: 'https://example.com/1', when: { tabs: ['*'] } },
    { id: 'second', priority: 0, ctaUrl: 'https://example.com/2', when: { tabs: ['*'] } },
    { id: 'third', priority: 5, ctaUrl: 'https://example.com/3', when: { tabs: ['*'] } },
  ];
  assert.equal(matchPromo({ tab: 'sc' }, tiedPromos)?.id, 'third');
  assert.equal(
    pickNextPromo({ tab: 'sc' }, { promos: tiedPromos, lastPromoId: 'first', random: () => 0 })?.id,
    'third'
  );
  assert.deepEqual(
    pickNextPromo(
      { tab: 'sc' },
      { promos: [tiedPromos[1], tiedPromos[2]], lastPromoId: 'second', random: () => -1 }
    )?.id,
    'first'
  );
  assert.equal(matchPromo({ tab: 'sc' }, 'not-an-array'), null);
});

test('renderPersonalPromo mounts safe DOM, sets affiliate rel, fires callbacks, and clears invalid states', () => {
  const doc = createFakeDoc();
  const container = createFakeElement('section');
  container.hidden = true;

  assert.equal(renderPersonalPromo(null, PERSONAL_PROMOS[0], { doc }), false);

  // Null promo or unsafe URL hides & clears container (both replaceChildren and textContent fallback)
  container.hidden = false;
  container.children = [createFakeElement('div')];
  assert.equal(renderPersonalPromo(container, null, { doc }), false);
  assert.equal(container.hidden, true);
  assert.equal(container.children.length, 0);

  const fallbackContainer = createFakeElement('section');
  delete fallbackContainer.replaceChildren;
  fallbackContainer.hidden = false;
  fallbackContainer.textContent = 'stale';
  assert.equal(
    renderPersonalPromo(fallbackContainer, { id: 'bad', ctaUrl: 'javascript:evil()' }, { doc }),
    false
  );
  assert.equal(fallbackContainer.hidden, true);
  assert.equal(fallbackContainer.textContent, '');

  // Render creator promo (internal .rajchandra.me -> rel="noopener")
  const clicks = [];
  const dismissals = [];
  const hubPromo = PERSONAL_PROMOS[0];
  assert.equal(
    renderPersonalPromo(container, hubPromo, {
      doc,
      onCtaClick: (p) => clicks.push(p.id),
      onDismiss: (p) => dismissals.push(p.id),
    }),
    true
  );
  assert.equal(container.hidden, false);
  assert.equal(container.children.length, 1);

  const card = container.children[0];
  assert.equal(card.className, 'personal-promo-card');
  assert.equal(card.getAttribute('data-promo-id'), 'personal-color-tile');

  const [meta, title, body, cta] = card.children;
  assert.equal(meta.className, 'personal-promo-meta');
  assert.equal(meta.children[0].className, 'promo-badge');
  assert.equal(meta.children[0].textContent, 'Two Minute Break');
  assert.equal(meta.children[1].className, 'promo-disclosure');
  assert.equal(meta.children[1].textContent, 'By Raj Chandra');
  const dismissBtn = meta.children[2];
  assert.equal(dismissBtn.className, 'promo-dismiss');
  assert.equal(dismissBtn.getAttribute('type'), 'button');
  assert.equal(dismissBtn.getAttribute('aria-label'), 'Dismiss recommendation');
  assert.equal(dismissBtn.textContent, '×');

  assert.equal(title.className, 'personal-promo-title');
  assert.equal(title.textContent, hubPromo.title);
  assert.equal(body.className, 'personal-promo-body');
  assert.equal(body.textContent, hubPromo.body);

  assert.equal(cta.className, 'btn btn-secondary personal-promo-cta');
  assert.equal(cta.getAttribute('href'), hubPromo.ctaUrl);
  assert.equal(cta.getAttribute('target'), '_blank');
  assert.equal(cta.getAttribute('rel'), 'noopener');
  assert.equal(cta.textContent, hubPromo.ctaLabel);

  // Rendering with context appends utm_content=<uni>_<tab> for internal .rajchandra.me game links
  assert.equal(
    renderPersonalPromo(container, hubPromo, {
      doc,
      context: { university: 'ktu', tab: 'gc' },
      onCtaClick: (p) => clicks.push(p.id),
      onDismiss: (p) => dismissals.push(p.id),
    }),
    true
  );
  const ctxCard = container.children[0];
  const ctxCta = ctxCard.children[3];
  assert.equal(
    ctxCta.getAttribute('href'),
    'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub&utm_content=ktu_gc'
  );
  assert.equal(ctxCta.getAttribute('rel'), 'noopener');

  // External promo keeps noopener noreferrer
  const externalPromo = {
    id: 'external-test',
    badge: 'External',
    disclosure: 'By Raj Chandra',
    title: 'External Resource',
    body: 'Non-rajchandra domain test',
    ctaLabel: 'Visit ↗',
    ctaUrl: 'https://example.org/resource',
  };
  assert.equal(renderPersonalPromo(container, externalPromo, { doc }), true);
  assert.equal(container.children[0].children[3].getAttribute('rel'), 'noopener noreferrer');

  cta.click();
  assert.deepEqual(clicks, ['personal-color-tile']);

  dismissBtn.click();
  assert.equal(container.hidden, true);
  assert.deepEqual(dismissals, ['personal-color-tile']);

  // Affiliate promo adds `sponsored` to rel, and fallback container mounts without optional fields or callbacks
  const affiliatePromo = {
    id: 'aff',
    disclosure: 'Affiliate',
    ctaUrl: 'https://example.com/study',
  };
  assert.equal(renderPersonalPromo(fallbackContainer, affiliatePromo, { doc }), true);
  assert.equal(fallbackContainer.hidden, false);
  const affCard = fallbackContainer.children[0];
  const [affMeta, affTitle, affBody, affCta] = affCard.children;
  assert.equal(affMeta.children.length, 2); // disclosure + dismiss (no badge)
  assert.equal(affTitle.textContent, '');
  assert.equal(affBody.textContent, '');
  assert.equal(affCta.getAttribute('rel'), 'noopener noreferrer sponsored');
  assert.equal(affCta.textContent, 'Learn more ↗');

  // Calling click & dismiss without callbacks does not throw
  affCta.click();
  affMeta.children[1].click();
  assert.equal(fallbackContainer.hidden, true);
});

test('resolveAnnouncementBanner & renderAnnouncementBanner handle default disabled, university filters, safe URLs, and custom rendering', () => {
  // Default config is disabled so Google Ad fallback runs
  assert.equal(ANNOUNCEMENT_BANNER.enabled, false);
  assert.equal(resolveAnnouncementBanner('vit'), null);
  assert.equal(resolveAnnouncementBanner('vit', null), null);

  // Blank/non-string text or unsafe URL rejected
  assert.equal(resolveAnnouncementBanner('vit', { enabled: true, text: '   ' }), null);
  assert.equal(resolveAnnouncementBanner('vit', { enabled: true, text: 123 }), null);
  assert.equal(
    resolveAnnouncementBanner('vit', { enabled: true, text: 'Hi', ctaUrl: 'javascript:alert(1)' }),
    null
  );

  // University targeting
  const vitOnly = {
    id: 'vit-banner',
    enabled: true,
    universities: ['VIT', 123],
    badge: 'Update',
    text: 'FAT schedule updated!',
    ctaLabel: 'See details ↗',
    ctaUrl: 'https://rajchandra.me/news',
  };
  assert.equal(resolveAnnouncementBanner('vit', vitOnly), vitOnly);
  assert.equal(resolveAnnouncementBanner('ktu', vitOnly), null);
  assert.equal(resolveAnnouncementBanner('', vitOnly), null);
  assert.equal(resolveAnnouncementBanner(null, vitOnly), null);
  assert.equal(
    resolveAnnouncementBanner('vit', { enabled: true, text: 'Bad uni', universities: 'vit' }),
    null
  );

  const anyUni = { enabled: true, text: 'All students notice' };
  assert.equal(resolveAnnouncementBanner('srm', anyUni), anyUni);
  assert.equal(
    resolveAnnouncementBanner('srm', { enabled: true, universities: ['*'], text: 'Global notice' })?.text,
    'Global notice'
  );

  // renderAnnouncementBanner validation & DOM output
  const doc = createFakeDoc();
  const container = createFakeElement('section');
  container.classList = {
    set: new Set(['is-unfilled']),
    add(c) { this.set.add(c); },
    remove(...cs) { cs.forEach((c) => this.set.delete(c)); },
    contains(c) { return this.set.has(c); },
  };
  assert.equal(renderAnnouncementBanner(null, vitOnly, { doc }), false);
  assert.equal(renderAnnouncementBanner(container, null, { doc }), false);
  assert.equal(container.hidden, true);
  assert.equal(
    renderAnnouncementBanner(container, { text: 'Bad', ctaUrl: 'javascript:void(0)' }, { doc }),
    false
  );

  const clicked = [];
  assert.equal(
    renderAnnouncementBanner(container, vitOnly, {
      doc,
      onCtaClick: (item) => clicked.push(item.id),
    }),
    true
  );
  assert.equal(container.hidden, false);
  assert.equal(container.classList.contains('is-custom-announcement'), true);
  assert.equal(container.classList.contains('is-unfilled'), false);
  const bar = container.children[0];
  assert.equal(bar.className, 'announcement-custom');
  assert.equal(bar.getAttribute('data-announcement-id'), 'vit-banner');
  assert.equal(bar.children[0].textContent, 'Update');
  assert.equal(bar.children[1].textContent, 'FAT schedule updated!');
  assert.equal(bar.children[2].getAttribute('rel'), 'noopener');
  bar.children[2].click();
  assert.deepEqual(clicked, ['vit-banner']);

  // Fallback without replaceChildren, affiliate disclosure, default CTA label, and text-only banner without CTA
  const fallback = createFakeElement('section');
  delete fallback.replaceChildren;
  assert.equal(
    renderAnnouncementBanner(
      fallback,
      { text: 'Affiliate deal', disclosure: 'Affiliate', ctaUrl: 'https://example.com/deal' },
      { doc }
    ),
    true
  );
  assert.equal(fallback.children[0].getAttribute('data-announcement-id'), 'custom-announcement');
  const affLink = fallback.children[0].children[1];
  assert.equal(affLink.getAttribute('rel'), 'noopener noreferrer sponsored');
  assert.equal(affLink.textContent, 'Learn more ↗');
  affLink.click();

  assert.equal(renderAnnouncementBanner(container, { text: 'Plain notice only' }, { doc }), true);
  assert.equal(container.children[0].children.length, 1);
});
