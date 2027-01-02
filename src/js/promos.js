/**
 * Declarative Wow-Moment Personal & Affiliate Promo Rule Engine
 * + Announcement Banner Config.
 *
 * Announcement Banner (`ANNOUNCEMENT_BANNER`):
 * - By default `enabled: false`, so `#announcement-banner` automatically falls back
 *   to a Google AdSense display banner.
 * - Set `enabled: true` and fill `badge`, `text`, `ctaLabel`, `ctaUrl`, and `universities`
 *   to replace the top Google Ad with your own announcement or affiliate push.
 *
 * Wow-Moment Promos (`PERSONAL_PROMOS`):
 * 1. Add an entry to PERSONAL_PROMOS below (higher `priority` wins when multiple rules match).
 * 2. Set `enabled: true` (or `false` to disable a template without deleting it).
 * 3. Configure `when`:
 *    - `tabs`: array of tab IDs ('sc', 'gc', 'ec', 'fc'), aliases ('gpa', 'cgpa', 'quick-cgpa', 'all-sem', 'expected-marks'), or ['*'].
 *    - `universities`: array of university keys ('vit', 'anna', 'ktu', 'srm', 'vtu') or ['*'] (omit for any university).
 *    - `result`: optional numeric bounds `{ gt, gte, lt, lte }` matched against computed GPA / CGPA / expected marks.
 *    - `credits`: optional numeric bounds `{ gt, gte, lt, lte }` matched against computed credits.
 * 4. Set `disclosure`: use 'By Raj Chandra' for own projects or 'Affiliate' for affiliate links
 *    ('Affiliate' automatically adds `rel="noopener noreferrer sponsored"` on the CTA link).
 * 5. Always provide an absolute `https://` or `http://` URL in `ctaUrl`.
 */

export const ANNOUNCEMENT_BANNER = Object.freeze({
  id: 'custom-announcement',
  enabled: false, // Set to true to display a custom announcement banner
  adFallbackEnabled: true, // Fallback to desktop-only (>= 1280px) horizontal leaderboard when custom banner is disabled
  universities: Object.freeze(['*']),
  badge: 'Announcement',
  disclosure: 'By Raj Chandra',
  text: 'Replace this text and set enabled: true to display a custom announcement banner.',
  ctaLabel: 'Learn more ↗',
  ctaUrl: 'https://rajchandra.me/',
});

// Master switch for post-calculation Wow-Moment personal/affiliate promos.
// Flip to `false` to disable all PERSONAL_PROMOS below without deleting rules.
export const PERSONAL_PROMOS_ENABLED = true;

export const TAB_ALIASES = Object.freeze({
  gpa: Object.freeze(['sc']),
  cgpa: Object.freeze(['gc', 'fc']),
  'quick-cgpa': Object.freeze(['gc']),
  'all-sem': Object.freeze(['fc']),
  'expected-marks': Object.freeze(['ec']),
});

export const PERSONAL_PROMOS = Object.freeze([
  Object.freeze({
    id: 'personal-color-tile',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: 'Two Minute Break',
    disclosure: 'By Raj Chandra',
    title: 'Take a two-minute break',
    body: '12 free browser games (5 in 3D) — Prism Rush, World Cricket 3D, Snake Zen, 2048 & Reaction Tap.',
    ctaLabel: 'Open Two Minute Break ↗',
    ctaUrl: 'https://games.rajchandra.me/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  Object.freeze({
    id: 'personal-gaming-cube-runner',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: 'Addictive 3D',
    disclosure: 'By Raj Chandra',
    title: 'Dodge hurdles at speed in Prism Rush',
    body: 'Switch lanes, leap glowing hurdles, and collect golden prisms in your browser.',
    ctaLabel: 'Play Prism Rush ↗',
    ctaUrl: 'https://games.rajchandra.me/games/cube-runner-3d/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  Object.freeze({
    id: 'personal-gaming-cricket',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: '3D Cricket',
    disclosure: 'By Raj Chandra',
    title: 'Play a quick 2-Over Cricket Blitz in 3D',
    body: 'Face express pace and spin in World Cricket League 3D right in your browser.',
    ctaLabel: 'Play Cricket 3D ↗',
    ctaUrl: 'https://games.rajchandra.me/games/world-cricket-league/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  Object.freeze({
    id: 'personal-gaming-reaction',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: 'Reflex Challenge',
    disclosure: 'By Raj Chandra',
    title: 'Test your reflexes and beat 190 ms',
    body: 'Challenge the live Reaction Tap leaderboard in a quick 30-second study break.',
    ctaLabel: 'Play Reaction Tap ↗',
    ctaUrl: 'https://games.rajchandra.me/games/reaction-tap/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  Object.freeze({
    id: 'personal-gaming-snake-zen',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: 'Arcade Classic',
    disclosure: 'By Raj Chandra',
    title: 'Unwind with a quick round of Snake Zen',
    body: 'Glide across a full-screen emerald board in wrap-around Zen or Classic wall mode.',
    ctaLabel: 'Play Snake Zen ↗',
    ctaUrl: 'https://games.rajchandra.me/games/snake-zen/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  Object.freeze({
    id: 'personal-gaming-2048',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: 'Calm Puzzle',
    disclosure: 'By Raj Chandra',
    title: 'Slide and merge tiles in 2048 Chill',
    body: 'Take a calm two-minute puzzle break with undo support and zero downloads.',
    ctaLabel: 'Play 2048 Chill ↗',
    ctaUrl: 'https://games.rajchandra.me/games/2048/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  Object.freeze({
    id: 'personal-gaming-color-tile-3d',
    enabled: true,
    priority: 100,
    when: Object.freeze({
      tabs: Object.freeze(['*']),
      universities: Object.freeze(['*']),
      result: Object.freeze({ gte: 0 }),
    }),
    badge: '3D Color Studio',
    disclosure: 'By Raj Chandra',
    title: 'Test your color eye in Color Tile 3D',
    body: 'Read Red, Green, and Blue light channels and match the target tile in 60 seconds.',
    ctaLabel: 'Play Color Tile ↗',
    ctaUrl: 'https://games.rajchandra.me/color-tile/play/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=gaming_hub',
  }),
  // Ready-to-use affiliate template: flip `enabled: true` and replace copy/URL when active.
  Object.freeze({
    id: 'affiliate-template-expected-marks',
    enabled: false,
    priority: 70,
    when: Object.freeze({
      tabs: Object.freeze(['expected-marks']),
      universities: Object.freeze(['vit']),
      result: Object.freeze({ lt: 75 }),
    }),
    badge: 'Study Pick',
    disclosure: 'Affiliate',
    title: 'Need a fast revision boost before FAT?',
    body: 'Replace this template with your favorite course, book, or study-tool affiliate link.',
    ctaLabel: 'View Recommended Guide ↗',
    ctaUrl: 'https://rajchandra.me/?utm_source=cgpa-calculator&utm_medium=wow-promo&utm_campaign=affiliate_template',
  }),
]);

export function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isInternalRajchandraUrl(rawUrl) {
  if (!isSafeHttpUrl(rawUrl)) return false;
  const host = new URL(rawUrl).hostname.toLowerCase();
  return host === 'rajchandra.me' || host.endsWith('.rajchandra.me');
}

export function resolvePromoAffiliation(disclosure) {
  const normalized = typeof disclosure === 'string' ? disclosure.trim().toLowerCase() : '';
  if (normalized === 'affiliate') return 'affiliate';
  if (normalized === 'sponsored') return 'sponsor';
  return 'raj_chandra';
}

export function resolveLinkRel(rawUrl, disclosure) {
  const isAffiliate = resolvePromoAffiliation(disclosure) === 'affiliate';
  if (isInternalRajchandraUrl(rawUrl)) {
    return isAffiliate ? 'noopener sponsored' : 'noopener';
  }
  return isAffiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer';
}

export function resolvePromoCtaUrl(promo, context = null) {
  const rawUrl = promo?.ctaUrl;
  if (!isSafeHttpUrl(rawUrl)) return '';
  if (!context || typeof context !== 'object' || !isInternalRajchandraUrl(rawUrl)) {
    return rawUrl;
  }
  const uni =
    typeof context.university === 'string'
      ? context.university.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '')
      : '';
  const tab =
    typeof context.tab === 'string'
      ? context.tab.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '')
      : '';
  if (!uni && !tab) return rawUrl;
  const parsed = new URL(rawUrl);
  if (parsed.searchParams.get('utm_source') === 'cgpa-calculator' && !parsed.searchParams.has('utm_content')) {
    const content = [uni, tab].filter(Boolean).join('_');
    parsed.searchParams.set('utm_content', content);
  }
  return parsed.toString();
}

export function expandTabs(tabs) {
  const expanded = new Set();
  if (!Array.isArray(tabs)) return expanded;

  for (const rawTab of tabs) {
    if (typeof rawTab !== 'string') continue;
    const key = rawTab.trim().toLowerCase();
    if (!key) continue;
    if (Object.hasOwn(TAB_ALIASES, key)) {
      for (const mappedId of TAB_ALIASES[key]) {
        expanded.add(mappedId);
      }
    } else {
      expanded.add(key);
    }
  }

  return expanded;
}

export function matchesNumericRule(value, rule) {
  if (!rule) return true;
  if (!Number.isFinite(value)) return false;
  if (typeof rule.gt === 'number' && !(value > rule.gt)) return false;
  if (typeof rule.gte === 'number' && !(value >= rule.gte)) return false;
  if (typeof rule.lt === 'number' && !(value < rule.lt)) return false;
  if (typeof rule.lte === 'number' && !(value <= rule.lte)) return false;
  return true;
}

export function matchesPromoRule(promo, context = {}) {
  if (!promo || typeof promo !== 'object') return false;
  if (promo.enabled === false) return false;
  if (!isSafeHttpUrl(promo.ctaUrl)) return false;

  const ctx = context && typeof context === 'object' ? context : {};
  const when = promo.when && typeof promo.when === 'object' ? promo.when : {};

  const allowedTabs = expandTabs(when.tabs);
  const tabId = typeof ctx.tab === 'string' ? ctx.tab.trim().toLowerCase() : '';
  if (!allowedTabs.has('*') && (!tabId || !allowedTabs.has(tabId))) {
    return false;
  }

  if (when.universities) {
    const allowedUniversities = new Set(
      (Array.isArray(when.universities) ? when.universities : [])
        .map((u) => (typeof u === 'string' ? u.trim().toLowerCase() : ''))
        .filter(Boolean)
    );
    const uniId = typeof ctx.university === 'string' ? ctx.university.trim().toLowerCase() : '';
    if (!allowedUniversities.has('*') && (!uniId || !allowedUniversities.has(uniId))) {
      return false;
    }
  }

  if (!matchesNumericRule(ctx.result, when.result)) return false;
  if (!matchesNumericRule(ctx.credits, when.credits)) return false;

  return true;
}

export function matchPromos(
  context,
  promos = PERSONAL_PROMOS,
  dismissedIds = new Set(),
  { enabled = PERSONAL_PROMOS_ENABLED } = {}
) {
  if (!enabled) return [];
  if (!Array.isArray(promos)) return [];
  const dismissed =
    dismissedIds instanceof Set
      ? dismissedIds
      : new Set(Array.isArray(dismissedIds) ? dismissedIds : []);

  const matches = [];
  for (const promo of promos) {
    if (!promo || dismissed.has(promo.id)) continue;
    if (!matchesPromoRule(promo, context)) continue;
    matches.push({
      promo,
      priority: Number.isFinite(promo.priority) ? promo.priority : 0,
    });
  }

  matches.sort((a, b) => b.priority - a.priority);
  return matches.map((entry) => entry.promo);
}

export function matchPromo(
  context,
  promos = PERSONAL_PROMOS,
  dismissedIds = new Set(),
  options = {}
) {
  return matchPromos(context, promos, dismissedIds, options)[0] || null;
}

export function pickNextPromo(
  context,
  {
    promos = PERSONAL_PROMOS,
    dismissedIds = new Set(),
    lastPromoId = '',
    enabled = PERSONAL_PROMOS_ENABLED,
    random = Math.random,
  } = {}
) {
  const matches = matchPromos(context, promos, dismissedIds, { enabled });
  if (matches.length === 0) return null;

  const topPriority = Number.isFinite(matches[0].priority) ? matches[0].priority : 0;
  const topTier = matches.filter(
    (p) => (Number.isFinite(p.priority) ? p.priority : 0) === topPriority
  );
  if (topTier.length === 1) return topTier[0];

  const pool = topTier.filter((p) => p.id !== lastPromoId);
  const candidates = pool.length > 0 ? pool : topTier;
  const rawRoll = Number(random());
  const roll = Number.isFinite(rawRoll) ? Math.min(Math.max(rawRoll, 0), 0.999999999) : 0;
  return candidates[Math.floor(roll * candidates.length)];
}

function clearPromoContainer(container) {
  if (typeof container.replaceChildren === 'function') {
    container.replaceChildren();
  } else {
    container.textContent = '';
  }
}

export function renderPersonalPromo(
  container,
  promo,
  { onCtaClick, onDismiss, doc = document, context = null } = {}
) {
  if (!container) return false;

  const ctaUrl = resolvePromoCtaUrl(promo, context);
  if (!promo || !ctaUrl) {
    container.hidden = true;
    clearPromoContainer(container);
    return false;
  }

  const card = doc.createElement('div');
  card.className = 'personal-promo-card';
  card.setAttribute('data-promo-id', promo.id);

  const meta = doc.createElement('div');
  meta.className = 'personal-promo-meta';

  if (promo.badge) {
    const badge = doc.createElement('span');
    badge.className = 'promo-badge';
    badge.textContent = promo.badge;
    meta.appendChild(badge);
  }

  if (promo.disclosure) {
    const disclosure = doc.createElement('span');
    disclosure.className = 'promo-disclosure';
    disclosure.textContent = promo.disclosure;
    meta.appendChild(disclosure);
  }

  const dismissBtn = doc.createElement('button');
  dismissBtn.className = 'promo-dismiss';
  dismissBtn.setAttribute('type', 'button');
  dismissBtn.setAttribute('aria-label', 'Dismiss recommendation');
  dismissBtn.textContent = '×';
  dismissBtn.addEventListener('click', () => {
    container.hidden = true;
    onDismiss?.(promo);
  });
  meta.appendChild(dismissBtn);

  const title = doc.createElement('h3');
  title.className = 'personal-promo-title';
  title.textContent = promo.title || '';

  const body = doc.createElement('p');
  body.className = 'personal-promo-body';
  body.textContent = promo.body || '';

  const cta = doc.createElement('a');
  cta.className = 'btn btn-secondary personal-promo-cta';
  cta.setAttribute('href', ctaUrl);
  cta.setAttribute('target', '_blank');
  cta.setAttribute('rel', resolveLinkRel(ctaUrl, promo.disclosure));
  cta.textContent = promo.ctaLabel || 'Learn more ↗';
  cta.addEventListener('click', () => {
    onCtaClick?.(promo, ctaUrl);
  });

  card.append(meta, title, body, cta);

  if (typeof container.replaceChildren === 'function') {
    container.replaceChildren(card);
  } else {
    container.textContent = '';
    container.appendChild(card);
  }

  container.hidden = false;
  return true;
}

export function resolveAnnouncementBanner(university, config = ANNOUNCEMENT_BANNER) {
  if (!config || typeof config !== 'object' || config.enabled !== true) return null;
  const text = typeof config.text === 'string' ? config.text.trim() : '';
  if (!text) return null;
  if (config.ctaUrl && !isSafeHttpUrl(config.ctaUrl)) return null;

  if (config.universities) {
    const allowed = new Set(
      (Array.isArray(config.universities) ? config.universities : [])
        .map((u) => (typeof u === 'string' ? u.trim().toLowerCase() : ''))
        .filter(Boolean)
    );
    const uniId = typeof university === 'string' ? university.trim().toLowerCase() : '';
    if (!allowed.has('*') && (!uniId || !allowed.has(uniId))) {
      return null;
    }
  }

  return config;
}

export function renderAnnouncementBanner(
  container,
  announcement,
  { onCtaClick, doc = document, context = null } = {}
) {
  if (!container) return false;
  const text = typeof announcement?.text === 'string' ? announcement.text.trim() : '';
  if (!announcement || !text || (announcement.ctaUrl && !isSafeHttpUrl(announcement.ctaUrl))) {
    container.hidden = true;
    clearPromoContainer(container);
    return false;
  }

  const bar = doc.createElement('div');
  bar.className = 'announcement-custom';
  bar.setAttribute('data-announcement-id', announcement.id || 'custom-announcement');

  if (announcement.badge) {
    const badge = doc.createElement('span');
    badge.className = 'promo-badge';
    badge.textContent = announcement.badge;
    bar.appendChild(badge);
  }

  const message = doc.createElement('p');
  message.className = 'announcement-text';
  message.textContent = text;
  bar.appendChild(message);

  if (announcement.ctaUrl) {
    const ctaUrl = resolvePromoCtaUrl(announcement, context);
    const cta = doc.createElement('a');
    cta.className = 'btn btn-secondary announcement-cta';
    cta.setAttribute('href', ctaUrl);
    cta.setAttribute('target', '_blank');
    cta.setAttribute('rel', resolveLinkRel(ctaUrl, announcement.disclosure));
    cta.textContent = announcement.ctaLabel || 'Learn more ↗';
    cta.addEventListener('click', () => {
      onCtaClick?.(announcement, ctaUrl);
    });
    bar.appendChild(cta);
  }

  if (typeof container.replaceChildren === 'function') {
    container.replaceChildren(bar);
  } else {
    container.textContent = '';
    container.appendChild(bar);
  }

  container.classList?.add('is-custom-announcement');
  container.classList?.remove('is-unfilled', 'is-inactive');
  container.hidden = false;
  return true;
}
