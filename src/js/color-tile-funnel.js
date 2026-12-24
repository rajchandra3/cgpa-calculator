const FUNNEL_SESSION_NUDGE_KEY = 'cgpa_ct_funnel_nudge_shown';
const GAMING_HUB_BASE_URL = 'https://games.rajchandra.me';
const DESKTOP_MEDIA_QUERY = '(min-width: 1120px)';

export const FEATURED_FUNNEL_GAMES = Object.freeze([
  Object.freeze({
    id: 'cube-runner-3d',
    title: 'Prism Rush',
    meta: '3D · Endless Run',
    path: '/games/cube-runner-3d/',
    badge: 'Hot 3D',
    accent: '#00B8D9',
    icon: '/src/images/games/cube-runner-3d.webp',
  }),
  Object.freeze({
    id: 'world-cricket-league',
    title: 'World Cricket',
    meta: '3D · 2-Over Blitz',
    path: '/games/world-cricket-league/',
    badge: '3D',
    accent: '#15803D',
    icon: '/src/images/games/world-cricket-league.webp',
  }),
  Object.freeze({
    id: 'reaction-tap',
    title: 'Reaction Tap',
    meta: 'Reflex · Beat 190ms',
    path: '/games/reaction-tap/',
    badge: 'Fast',
    accent: '#10B981',
    icon: '/src/images/games/reaction-tap.webp',
  }),
  Object.freeze({
    id: 'snake-zen',
    title: 'Snake Zen',
    meta: 'Arcade · 2 min',
    path: '/games/snake-zen/',
    badge: 'Chill',
    accent: '#16A34A',
    icon: '/src/images/games/snake-zen.webp',
  }),
]);

function sanitizeQueryToken(value, fallback) {
  const cleaned =
    typeof value === 'string'
      ? value
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
      : '';
  return cleaned || fallback;
}

function normalizeHubPath(path) {
  if (typeof path !== 'string') return '/';
  const trimmed = path.trim();
  if (!trimmed || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return '/';
  }
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const parsed = new URL(withLeadingSlash, GAMING_HUB_BASE_URL);
  return parsed.origin === GAMING_HUB_BASE_URL ? parsed.pathname : '/';
}

export function buildGamingHubUrl({
  path = '/',
  medium = 'game_shelf',
  campaign = 'gaming_hub',
  content = 'all_games',
  university = 'vit',
  contentGroup = 'vit_gpa',
} = {}) {
  const refUni = sanitizeQueryToken(university, 'vit');
  const refPage = sanitizeQueryToken(contentGroup, `${refUni}_gpa`);
  const utmMedium = sanitizeQueryToken(medium, 'game_shelf');
  const utmCampaign = sanitizeQueryToken(campaign, 'gaming_hub');
  const utmContent = sanitizeQueryToken(content, 'all_games');
  const normalizedPath = normalizeHubPath(path);

  const url = new URL(`${GAMING_HUB_BASE_URL}${normalizedPath}`);
  url.searchParams.set('utm_source', 'cgpa-calculator');
  url.searchParams.set('utm_medium', utmMedium);
  url.searchParams.set('utm_campaign', utmCampaign);
  url.searchParams.set('utm_content', utmContent);
  url.searchParams.set('ref_uni', refUni);
  url.searchParams.set('ref_page', refPage);
  return url.toString();
}

export function buildColorTileFunnelUrls({
  university = 'vit',
  contentGroup = 'vit_gpa',
} = {}) {
  const build = (path, content) =>
    buildGamingHubUrl({
      path,
      medium: 'game_shelf',
      campaign: 'gaming_hub',
      content,
      university,
      contentGroup,
    });

  return {
    hub: build('/', 'all_games'),
    cricket: build('/games/world-cricket-league/', 'world-cricket-league'),
    reaction: build('/games/reaction-tap/', 'reaction-tap'),
    snake: build('/games/snake-zen/', 'snake-zen'),
    game2048: build('/games/2048/', '2048'),
    daily: build('/daily/', 'daily_cta'),
    classic: build('/', 'classic_cta'),
  };
}

function parseFiniteScore(score) {
  if (score === null || score === undefined || typeof score === 'boolean') {
    return null;
  }
  if (typeof score === 'string' && score.trim() === '') {
    return null;
  }
  const num = typeof score === 'number' ? score : Number(score);
  return Number.isFinite(num) ? num : null;
}

export function buildScoreGameNudge({
  tab = 'sc',
  score,
  university = 'vit',
  contentGroup = 'vit_gpa',
} = {}) {
  const normalizedTab = typeof tab === 'string' ? tab.trim().toLowerCase() : 'sc';
  const numericScore = parseFiniteScore(score);
  const isCelebratory =
    numericScore !== null &&
    (normalizedTab === 'ec'
      ? numericScore >= 80
      : normalizedTab === 'target'
        ? numericScore <= 8.5
        : numericScore >= 8.5);

  if (isCelebratory) {
    return {
      label: 'Celebrate with 2-Over Cricket 3D ↗',
      href: buildGamingHubUrl({
        path: '/games/world-cricket-league/',
        medium: 'result_nudge',
        content: 'celebrate_cricket',
        university,
        contentGroup,
      }),
      actionName: 'result_nudge_cricket',
      gameId: 'world-cricket-league',
      variant: 'celebrate',
      external: true,
    };
  }

  return {
    label: 'Quick 60s rush: Prism Rush ↗',
    href: buildGamingHubUrl({
      path: '/games/cube-runner-3d/',
      medium: 'result_nudge',
      content: 'reset_cube_runner_3d',
      university,
      contentGroup,
    }),
    actionName: 'result_nudge_cube_runner_3d',
    gameId: 'cube-runner-3d',
    variant: 'reset',
    external: true,
  };
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function createEl(doc, tag, attrs = {}, text = null) {
  const el = doc.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val !== null && val !== undefined) {
      el.setAttribute(key, String(val));
    }
  }
  if (text !== null) {
    el.textContent = text;
  }
  return el;
}

function createSvgEl(doc, tag, attrs) {
  const el =
    typeof doc.createElementNS === 'function'
      ? doc.createElementNS(SVG_NS, tag)
      : doc.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, val);
  }
  return el;
}

function createBrandGamepadMark(doc) {
  const svg = createSvgEl(doc, 'svg', {
    class: 'gh-shelf-brand-mark',
    width: '20',
    height: '20',
    viewBox: '0 0 32 32',
    fill: 'none',
    'aria-hidden': 'true',
  });
  const body = createSvgEl(doc, 'rect', {
    x: '3',
    y: '7',
    width: '26',
    height: '18',
    rx: '7',
    fill: '#FFC943',
    stroke: '#182B49',
    'stroke-width': '2.2',
  });
  const dpadH = createSvgEl(doc, 'path', {
    d: 'M9.5 16h5M12 13.5v5',
    stroke: '#182B49',
    'stroke-width': '2.2',
    'stroke-linecap': 'round',
  });
  const btnA = createSvgEl(doc, 'circle', {
    cx: '20.2',
    cy: '14.5',
    r: '1.45',
    fill: '#182B49',
  });
  const btnB = createSvgEl(doc, 'circle', {
    cx: '23',
    cy: '17.3',
    r: '1.45',
    fill: '#182B49',
  });
  svg.append(body, dpadH, btnA, btnB);
  return svg;
}

function safeSessionGet(win, key) {
  try {
    return win?.sessionStorage?.getItem?.(key) ?? null;
  } catch {
    return null;
  }
}

function safeSessionSet(win, key, value) {
  try {
    win?.sessionStorage?.setItem?.(key, value);
  } catch {
    // Ignore blocked sessionStorage
  }
}

function defaultTrack(win, eventName, props) {
  try {
    if (typeof win?.track === 'function') {
      win.track(eventName, props);
    }
  } catch {
    // Ignore analytics errors
  }
}

function defaultTrackPromotionSelected(win, params) {
  try {
    if (typeof win?.trackPromotionSelected === 'function') {
      win.trackPromotionSelected(params);
    }
  } catch {
    // Ignore analytics errors
  }
}

export function initColorTileFunnel({
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
  university = 'vit',
  contentGroup = 'vit_gpa',
  pageType = '',
  track = null,
  trackPromotionSelected = null,
} = {}) {
  if (!doc || !doc.body) return null;

  const paramPageType = String(pageType || '').trim().toLowerCase();
  const bodyPageType = String(doc.body?.dataset?.page || '').trim().toLowerCase();
  if (paramPageType === 'sitemap' || bodyPageType === 'sitemap') return null;

  if (doc.getElementById?.('ct-funnel-root')) return null;

  const uni = sanitizeQueryToken(university || doc.body?.dataset?.university, 'vit');
  const pageGroup = sanitizeQueryToken(contentGroup, `${uni}_gpa`);
  const urls = buildColorTileFunnelUrls({ university: uni, contentGroup: pageGroup });

  const emitEvent = (eventName, props = {}) => {
    if (typeof track === 'function') {
      track(eventName, props);
      return;
    }
    defaultTrack(win, eventName, props);
  };

  const emitSelectPromotion = (params) => {
    if (typeof trackPromotionSelected === 'function') {
      trackPromotionSelected(params);
      return;
    }
    defaultTrackPromotionSelected(win, params);
  };

  const root = createEl(doc, 'section', {
    id: 'ct-funnel-root',
    class: 'gh-shelf',
    'aria-labelledby': 'ct-funnel-title',
  });

  const topBar = createEl(doc, 'div', { class: 'gh-shelf-top' });
  const eyebrow = createEl(doc, 'span', { class: 'gh-shelf-eyebrow' });
  const brandMark = createBrandGamepadMark(doc);
  const brandName = createEl(doc, 'span', { class: 'gh-shelf-brand-name' }, 'Two Minute Break');
  const monogram = createEl(doc, 'span', { class: 'gh-shelf-monogram' }, '2MB');
  eyebrow.append(brandMark, brandName, monogram);

  const allLink = createEl(
    doc,
    'a',
    {
      id: 'ct-funnel-cta-all',
      class: 'gh-shelf-all-link',
      href: urls.hub,
      target: '_blank',
      rel: 'noopener',
      'aria-label': 'Play all 12 games on Two Minute Break',
      'data-game-id': 'all',
    },
    'All 12 ↗'
  );
  topBar.append(eyebrow, allLink);

  const header = createEl(doc, 'div', { class: 'gh-shelf-header' });
  const titleEl = createEl(
    doc,
    'h2',
    { id: 'ct-funnel-title', class: 'gh-shelf-title' },
    'Take a two-minute break.'
  );
  const subtitleEl = createEl(
    doc,
    'p',
    { class: 'gh-shelf-subtitle' },
    '12 free browser games · 5 in 3D · No downloads'
  );
  header.append(titleEl, subtitleEl);

  const grid = createEl(doc, 'ul', {
    class: 'gh-shelf-grid',
    role: 'list',
  });

  const gameLinks = FEATURED_FUNNEL_GAMES.map((game) => {
    const gameUrl = buildGamingHubUrl({
      path: game.path,
      medium: 'game_shelf',
      campaign: 'gaming_hub',
      content: game.id,
      university: uni,
      contentGroup: pageGroup,
    });
    const li = createEl(doc, 'li');
    const chip = createEl(doc, 'a', {
      id: `ct-funnel-cta-${game.id}`,
      class: 'gh-game-chip',
      href: gameUrl,
      target: '_blank',
      rel: 'noopener',
      'data-game-id': game.id,
    });
    const card = createEl(doc, 'article', { class: 'gh-game-chip-card' });
    const top = createEl(doc, 'span', { class: 'gh-game-chip-top' });
    const icon = createEl(doc, 'img', {
      class: 'gh-game-chip-icon',
      src: game.icon,
      alt: '',
      width: '38',
      height: '38',
      loading: 'lazy',
      decoding: 'async',
    });
    const badge = createEl(doc, 'span', { class: 'gh-game-chip-badge' }, game.badge);
    top.append(icon, badge);

    const cardTitle = createEl(doc, 'span', { class: 'gh-game-chip-title' }, game.title);
    const cardMeta = createEl(doc, 'span', { class: 'gh-game-chip-meta' }, game.meta);
    card.append(top, cardTitle, cardMeta);
    chip.append(card);
    li.append(chip);
    grid.append(li);
    return chip;
  });

  root.append(topBar, header, grid);

  let mediaQueryList = null;
  try {
    mediaQueryList = win?.matchMedia?.(DESKTOP_MEDIA_QUERY) ?? null;
  } catch {
    mediaQueryList = null;
  }

  function resolveIsDesktop(event) {
    if (typeof event?.matches === 'boolean') {
      return event.matches;
    }
    try {
      return Boolean(win?.matchMedia?.(DESKTOP_MEDIA_QUERY)?.matches);
    } catch {
      return false;
    }
  }

  function placeShelf(event) {
    const isDesktop = resolveIsDesktop(event);
    const rightRail = isDesktop ? doc.querySelector?.('.workspace-right') : null;
    if (isDesktop && rightRail && typeof rightRail.prepend === 'function') {
      rightRail.prepend(root);
      return 'desktop_right_rail';
    }
    const calcShell = doc.querySelector?.('.calculator-shell');
    if (calcShell && typeof calcShell.insertAdjacentElement === 'function') {
      calcShell.insertAdjacentElement('afterend', root);
      return 'mobile_below_calc';
    }
    doc.body.append(root);
    return 'body_fallback';
  }

  const initialPlacement = placeShelf();

  const onMediaChange = (event) => {
    placeShelf(event);
  };
  mediaQueryList?.addEventListener?.('change', onMediaChange);

  let sessionNudged = safeSessionGet(win, FUNNEL_SESSION_NUDGE_KEY) === '1';

  function notifyCalculationCompleted() {
    if (sessionNudged) return;
    sessionNudged = true;
    safeSessionSet(win, FUNNEL_SESSION_NUDGE_KEY, '1');
    root.classList?.add?.('gh-shelf-highlight');
  }

  function handleGameClick(gameId) {
    emitEvent('funnel_game_clicked', {
      target_app: 'gaming_hub',
      game_id: gameId,
      cta_variant: gameId,
      university: uni,
      content_group: pageGroup,
    });
    emitSelectPromotion({
      promotion_id: 'funnel_gaming_hub_shelf',
      promotion_name: 'Two Minute Break',
      creative_name: gameId,
      creative_slot: 'game_shelf',
      affiliation: 'raj_chandra',
      university: uni,
      content_group: pageGroup,
    });
  }

  const clickHandlers = [];
  function wireGameClick(linkEl, gameId) {
    const onClick = () => handleGameClick(gameId);
    linkEl.addEventListener('click', onClick);
    clickHandlers.push([linkEl, onClick]);
  }

  wireGameClick(allLink, 'all');
  for (let i = 0; i < gameLinks.length; i += 1) {
    wireGameClick(gameLinks[i], FEATURED_FUNNEL_GAMES[i].id);
  }

  win?.addEventListener?.('cgpa:calculation_completed', notifyCalculationCompleted);

  emitEvent('funnel_shelf_shown', {
    university: uni,
    content_group: pageGroup,
    placement: initialPlacement,
  });

  function destroy() {
    win?.removeEventListener?.('cgpa:calculation_completed', notifyCalculationCompleted);
    mediaQueryList?.removeEventListener?.('change', onMediaChange);
    for (const [el, onClick] of clickHandlers) {
      el.removeEventListener?.('click', onClick);
    }
    root.remove?.();
  }

  return {
    root,
    allLink,
    gameLinks,
    placeShelf,
    notifyCalculationCompleted,
    destroy,
  };
}
