const pendingSlots = new Set();
const viewportObservers = new WeakMap();

function collapse(slotEl) {
  slotEl.classList.remove('is-loading');
  slotEl.classList.add('is-unfilled');
  slotEl.hidden = true;
}

function isRendered(el) {
  return !el.hidden && el.getBoundingClientRect().height > 0;
}

function findRenderedNextSibling(el) {
  for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
    if (isRendered(next)) return next;
  }
  return null;
}

function collectFollowingContent(slotEl) {
  const following = [];
  for (let el = slotEl; el?.parentElement; el = el.parentElement) {
    const next = findRenderedNextSibling(el);
    if (next) following.push(next);
  }
  return following;
}

function isInViewport(rect, win) {
  return rect.bottom > 0 && rect.top < win.innerHeight;
}

// Layout is forced but never painted in between, so reverting leaves no visible trace.
function collapseIfNothingVisibleMoves(slotEl, win) {
  const following = collectFollowingContent(slotEl);
  const before = following.map((el) => el.getBoundingClientRect());
  const wasLoading = slotEl.classList.contains('is-loading');
  collapse(slotEl);
  const movedVisibly = following.some((el, i) => {
    const after = el.getBoundingClientRect();
    const moved = Math.abs(after.top - before[i].top) > 0.5;
    return moved && (isInViewport(before[i], win) || isInViewport(after, win));
  });
  if (!movedVisibly) return true;
  slotEl.classList.remove('is-unfilled');
  slotEl.hidden = false;
  if (wasLoading) slotEl.classList.add('is-loading');
  return false;
}

function findFollowingAnchor(slotEl) {
  let el = slotEl;
  while (el && !el.nextElementSibling) el = el.parentElement;
  return el?.nextElementSibling || null;
}

// Counter-scrolls by the measured delta; a no-op where native scroll anchoring already compensated.
function collapseAboveViewport(slotEl, win) {
  const anchor = findFollowingAnchor(slotEl);
  const before = anchor?.getBoundingClientRect().top;
  collapse(slotEl);
  if (!anchor) return;
  const delta = anchor.getBoundingClientRect().top - before;
  if (delta) win.scrollBy(0, delta);
}

function tryCollapse(slotEl, win) {
  const rect = slotEl.getBoundingClientRect();
  if (rect.top >= win.innerHeight) {
    collapse(slotEl);
    return true;
  }
  if (collapseIfNothingVisibleMoves(slotEl, win)) return true;
  if (rect.bottom <= 0) {
    collapseAboveViewport(slotEl, win);
    return true;
  }
  return false;
}

function flushPendingSlots(win) {
  let collapsedAny = true;
  while (collapsedAny) {
    collapsedAny = false;
    for (const slotEl of pendingSlots) {
      if (!tryCollapse(slotEl, win)) continue;
      pendingSlots.delete(slotEl);
      viewportObservers.get(win)?.unobserve(slotEl);
      collapsedAny = true;
    }
  }
}

function watchUntilOffscreen(slotEl, win) {
  let observer = viewportObservers.get(win);
  if (!observer) {
    observer = new win.IntersectionObserver((entries) => {
      if (entries.some((entry) => !entry.isIntersecting)) flushPendingSlots(win);
    });
    viewportObservers.set(win, observer);
  }
  observer.observe(slotEl);
}

export function collapseSlotWithoutShift(slotEl, win = window) {
  if (!slotEl) return;
  if (typeof win?.IntersectionObserver !== 'function' || typeof win.innerHeight !== 'number') {
    collapse(slotEl);
    return;
  }
  pendingSlots.add(slotEl);
  flushPendingSlots(win);
  if (pendingSlots.has(slotEl)) watchUntilOffscreen(slotEl, win);
}
