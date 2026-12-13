const FUNNEL_SESSION_NUDGE_KEY = 'cgpa_ct_funnel_nudge_shown';
const COLOR_TILE_BASE_URL = 'https://color-tile.rajchandra.me/';
const COLOR_TILE_DAILY_URL = 'https://color-tile.rajchandra.me/daily/';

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

export function buildColorTileFunnelUrls({
  university = 'vit',
  contentGroup = 'vit_gpa',
} = {}) {
  const refUni = sanitizeQueryToken(university, 'vit');
  const refPage = sanitizeQueryToken(contentGroup, `${refUni}_gpa`);

  const build = (baseUrl, ctaContent) => {
    const url = new URL(baseUrl);
    url.searchParams.set('utm_source', 'cgpa-calculator');
    url.searchParams.set('utm_medium', 'funnel_sidebar');
    url.searchParams.set('utm_campaign', 'study_break');
    url.searchParams.set('utm_content', ctaContent);
    url.searchParams.set('ref_uni', refUni);
    url.searchParams.set('ref_page', refPage);
    return url.toString();
  };

  return {
    daily: build(COLOR_TILE_DAILY_URL, 'daily_cta'),
    classic: build(COLOR_TILE_BASE_URL, 'classic_cta'),
  };
}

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

  const resolvedPageType = String(pageType || doc.body?.dataset?.page || '')
    .trim()
    .toLowerCase();
  if (resolvedPageType === 'sitemap') return null;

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

  const root = createEl(doc, 'div', { id: 'ct-funnel-root', class: 'ct-funnel-root' });

  const tabBtn = createEl(doc, 'button', {
    type: 'button',
    id: 'ct-funnel-tab',
    class: 'ct-funnel-tab',
    'aria-expanded': 'false',
    'aria-controls': 'ct-funnel-drawer',
    'aria-label': 'Open Color Tile 3D study break panel',
  });
  const tabEmoji = createEl(doc, 'span', { class: 'ct-funnel-tab-emoji', 'aria-hidden': 'true' }, '🎨');
  const tabLabel = createEl(doc, 'span', { class: 'ct-funnel-tab-label' }, 'Color Tile 3D');
  const tabHint = createEl(doc, 'span', { class: 'ct-funnel-tab-hint', 'aria-hidden': 'true' }, 'Study Break ›');
  tabBtn.append(tabEmoji, tabLabel, tabHint);

  const backdrop = createEl(doc, 'div', {
    id: 'ct-funnel-backdrop',
    class: 'ct-funnel-backdrop',
    'aria-hidden': 'true',
  });
  backdrop.hidden = true;

  const drawer = createEl(doc, 'aside', {
    id: 'ct-funnel-drawer',
    class: 'ct-funnel-drawer',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'ct-funnel-title',
    'aria-hidden': 'true',
    tabindex: '-1',
  });
  drawer.hidden = true;

  const header = createEl(doc, 'div', { class: 'ct-funnel-header' });
  const brand = createEl(doc, 'div', { class: 'ct-funnel-brand' });
  const icon = createEl(doc, 'span', { class: 'ct-funnel-rgb-icon', 'aria-hidden': 'true' });
  icon.append(
    createEl(doc, 'span', { class: 'ct-funnel-rgb-tile ct-funnel-rgb-tile--r' }),
    createEl(doc, 'span', { class: 'ct-funnel-rgb-tile ct-funnel-rgb-tile--g' }),
    createEl(doc, 'span', { class: 'ct-funnel-rgb-tile ct-funnel-rgb-tile--b' })
  );
  const kicker = createEl(doc, 'span', { class: 'ct-funnel-kicker' }, 'Study Break · By Raj Chandra');
  brand.append(icon, kicker);

  const closeBtn = createEl(
    doc,
    'button',
    {
      type: 'button',
      id: 'ct-funnel-close',
      class: 'ct-funnel-close',
      'aria-label': 'Close Color Tile 3D panel',
    },
    '×'
  );
  header.append(brand, closeBtn);

  const title = createEl(doc, 'h2', { id: 'ct-funnel-title', class: 'ct-funnel-title' }, 'Color Tile 3D');
  const copy = createEl(
    doc,
    'p',
    { class: 'ct-funnel-copy' },
    'Done calculating your grades? Take a 60-second visual reset — match target RGB shades in 3D space between study blocks.'
  );

  const actions = createEl(doc, 'div', { class: 'ct-funnel-actions' });

  const dailyCta = createEl(
    doc,
    'a',
    {
      id: 'ct-funnel-cta-daily',
      class: 'btn btn-primary ct-funnel-cta ct-funnel-cta--primary',
      href: urls.daily,
      target: '_blank',
      rel: 'noopener',
      'data-cta-variant': 'daily',
    },
    'Play Daily Challenge ↗'
  );

  const classicCta = createEl(
    doc,
    'a',
    {
      id: 'ct-funnel-cta-classic',
      class: 'btn btn-secondary ct-funnel-cta ct-funnel-cta--secondary',
      href: urls.classic,
      target: '_blank',
      rel: 'noopener',
      'data-cta-variant': 'classic',
    },
    'Play 3D Classic Arena ↗'
  );

  actions.append(dailyCta, classicCta);
  drawer.append(header, title, copy, actions);
  root.append(tabBtn, backdrop, drawer);

  const calcShell = typeof doc.querySelector === 'function' ? doc.querySelector('.calculator-shell') : null;
  if (calcShell && typeof calcShell.insertAdjacentElement === 'function') {
    calcShell.insertAdjacentElement('afterend', root);
  } else {
    doc.body.append(root);
  }

  let isOpen = false;
  let sessionNudged = safeSessionGet(win, FUNNEL_SESSION_NUDGE_KEY) === '1';

  function open(trigger = 'tab_click') {
    if (isOpen) return;
    isOpen = true;
    tabBtn.classList?.remove?.('ct-funnel-pulse');
    backdrop.hidden = false;
    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    tabBtn.setAttribute('aria-expanded', 'true');
    root.classList?.add?.('is-open');
    closeBtn.focus?.({ preventScroll: true });
    emitEvent('funnel_sidebar_opened', {
      university: uni,
      content_group: pageGroup,
      trigger,
    });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    backdrop.hidden = true;
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    tabBtn.setAttribute('aria-expanded', 'false');
    root.classList?.remove?.('is-open');
    tabBtn.focus?.({ preventScroll: true });
    emitEvent('funnel_sidebar_dismissed', {
      university: uni,
      content_group: pageGroup,
    });
  }

  function toggle() {
    if (isOpen) {
      close();
    } else {
      const wasPulsing = Boolean(tabBtn.classList?.contains?.('ct-funnel-pulse'));
      open(wasPulsing ? 'post_calc_nudge' : 'tab_click');
    }
  }

  function handleCtaClick(ctaVariant) {
    emitEvent('funnel_sidebar_clicked', {
      target_app: 'color_tile',
      cta_variant: ctaVariant,
      university: uni,
      content_group: pageGroup,
    });
    emitSelectPromotion({
      promotion_id: 'funnel_color_tile_sidebar',
      promotion_name: 'Color Tile 3D Study Break',
      creative_name: ctaVariant === 'daily' ? 'Daily Challenge CTA' : 'Classic Arena CTA',
      creative_slot: 'popout_sidebar',
      affiliation: 'raj_chandra',
      university: uni,
      content_group: pageGroup,
    });
  }

  function notifyCalculationCompleted() {
    if (isOpen || sessionNudged) return;
    sessionNudged = true;
    safeSessionSet(win, FUNNEL_SESSION_NUDGE_KEY, '1');
    tabBtn.classList?.add?.('ct-funnel-pulse');
  }

  const onKeyDown = (e) => {
    if (e?.key === 'Escape' && isOpen) {
      e.preventDefault?.();
      close();
    }
  };

  tabBtn.addEventListener('click', toggle);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  dailyCta.addEventListener('click', () => handleCtaClick('daily'));
  classicCta.addEventListener('click', () => handleCtaClick('classic'));
  doc.addEventListener?.('keydown', onKeyDown);
  win?.addEventListener?.('cgpa:calculation_completed', notifyCalculationCompleted);

  emitEvent('funnel_sidebar_shown', {
    university: uni,
    content_group: pageGroup,
  });

  function destroy() {
    doc.removeEventListener?.('keydown', onKeyDown);
    win?.removeEventListener?.('cgpa:calculation_completed', notifyCalculationCompleted);
    root.remove?.();
  }

  return {
    root,
    tabBtn,
    backdrop,
    drawer,
    closeBtn,
    dailyCta,
    classicCta,
    open,
    close,
    toggle,
    notifyCalculationCompleted,
    destroy,
  };
}
