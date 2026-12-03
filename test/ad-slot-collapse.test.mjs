import test from 'node:test';
import assert from 'node:assert/strict';

import { collapseSlotWithoutShift } from '../src/js/ad-slot-collapse.js';

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...names) => names.forEach((n) => set.add(n)),
    remove: (...names) => names.forEach((n) => set.delete(n)),
    contains: (name) => set.has(name),
  };
}

function isCollapsed(el) {
  return el.hidden || el.classList.contains('is-unfilled');
}

// Column of stacked blocks followed by a footer; a fixed columnHeight models a grid column stretched by a taller sibling.
function createPage({
  heights,
  viewportHeight = 800,
  scrollY = 0,
  footerHeight = 100,
  columnHeight = null,
  withObserver = true,
}) {
  const page = { scrollY, scrollCalls: [] };
  const root = { parentElement: null, children: [] };

  function createNode(parent, ownHeight, classes = []) {
    const node = {
      parentElement: parent,
      children: [],
      hidden: false,
      classList: createClassList(classes),
      ownHeight,
      get nextElementSibling() {
        const siblings = this.parentElement.children;
        return siblings[siblings.indexOf(this) + 1] || null;
      },
    };
    parent.children.push(node);
    return node;
  }

  const column = createNode(root, 0);
  const footer = createNode(root, footerHeight);
  const blocks = heights.map((h) => createNode(column, h, ['is-loading']));

  const heightOf = (node) => {
    if (isCollapsed(node)) return 0;
    if (node === column) return columnHeight ?? blocks.reduce((sum, b) => sum + heightOf(b), 0);
    return node.ownHeight;
  };
  const docTopOf = (node) => {
    if (node === column) return 0;
    if (node === footer) return heightOf(column);
    const index = blocks.indexOf(node);
    return blocks.slice(0, index).reduce((sum, b) => sum + heightOf(b), 0);
  };
  for (const node of [column, footer, ...blocks]) {
    node.getBoundingClientRect = () => {
      const top = docTopOf(node) - page.scrollY;
      const height = heightOf(node);
      return { top, bottom: top + height, height };
    };
  }

  const observers = [];
  const win = {
    innerHeight: viewportHeight,
    scrollBy(_x, y) {
      page.scrollY += y;
      page.scrollCalls.push(y);
    },
  };
  if (withObserver) {
    win.IntersectionObserver = class {
      constructor(cb) {
        this.cb = cb;
        this.observed = new Set();
        observers.push(this);
      }
      observe(el) {
        this.observed.add(el);
      }
      unobserve(el) {
        this.observed.delete(el);
      }
    };
  }

  const notifyOffscreen = (el) => {
    for (const observer of observers) observer.cb([{ target: el, isIntersecting: false }]);
  };

  return { page, win, blocks, footer, observers, notifyOffscreen };
}

test('collapseSlotWithoutShift ignores a missing slot', () => {
  const { win } = createPage({ heights: [100] });
  assert.doesNotThrow(() => collapseSlotWithoutShift(null, win));
});

test('collapses immediately when the environment cannot measure visibility', () => {
  const { win, blocks } = createPage({ heights: [100, 200], withObserver: false });
  collapseSlotWithoutShift(blocks[0], win);
  assert.equal(blocks[0].classList.contains('is-unfilled'), true);
  assert.equal(blocks[0].classList.contains('is-loading'), false);
  assert.equal(blocks[0].hidden, true);
});

test('collapses a slot below the viewport immediately', () => {
  const { win, blocks, observers } = createPage({ heights: [900, 250, 100], viewportHeight: 800 });
  collapseSlotWithoutShift(blocks[1], win);
  assert.equal(blocks[1].hidden, true);
  assert.equal(observers.length, 0);
});

test('collapses an on-screen trailing slot in a stretched column immediately', () => {
  const { win, blocks, footer } = createPage({ heights: [300, 250], viewportHeight: 800, columnHeight: 700 });
  collapseSlotWithoutShift(blocks[1], win);
  assert.equal(blocks[1].hidden, true);
  assert.equal(footer.getBoundingClientRect().top, 700);
});

test('collapses an on-screen slot when the only content it moves stays below the viewport', () => {
  const { win, blocks, footer } = createPage({ heights: [300, 250], viewportHeight: 400, footerHeight: 100 });
  footer.getBoundingClientRect = () => ({ top: 2000, bottom: 2100, height: 100 });
  collapseSlotWithoutShift(blocks[1], win);
  assert.equal(blocks[1].hidden, true);
});

test('keeps an on-screen slot when visible content would move, then collapses once it leaves the viewport', () => {
  const { page, win, blocks, observers, notifyOffscreen } = createPage({
    heights: [136, 400, 400],
    viewportHeight: 800,
  });
  const slot = blocks[0];
  collapseSlotWithoutShift(slot, win);

  assert.equal(slot.hidden, false);
  assert.equal(slot.classList.contains('is-unfilled'), false);
  assert.equal(slot.classList.contains('is-loading'), true);
  assert.equal(blocks[1].getBoundingClientRect().top, 136);
  assert.equal(observers.length, 1);
  assert.equal(observers[0].observed.has(slot), true);

  notifyOffscreen(slot);
  assert.equal(slot.hidden, false, 'still visible, so it keeps waiting');

  page.scrollY = 300;
  const visibleTopBefore = blocks[1].getBoundingClientRect().top;
  notifyOffscreen(slot);

  assert.equal(slot.hidden, true);
  assert.deepEqual(page.scrollCalls, [-136]);
  assert.equal(blocks[1].getBoundingClientRect().top, visibleTopBefore);
  assert.equal(observers[0].observed.has(slot), false);
});

test('does not counter-scroll when native scroll anchoring already kept content still', () => {
  const { page, win, blocks } = createPage({ heights: [136, 400, 400], viewportHeight: 800, scrollY: 300 });
  const { add, remove } = blocks[0].classList;
  blocks[0].classList.add = (...names) => {
    add(...names);
    if (names.includes('is-unfilled')) page.scrollY -= 136;
  };
  blocks[0].classList.remove = (...names) => {
    if (names.includes('is-unfilled') && blocks[0].classList.contains('is-unfilled')) page.scrollY += 136;
    remove(...names);
  };

  collapseSlotWithoutShift(blocks[0], win);

  assert.equal(blocks[0].hidden, true);
  assert.deepEqual(page.scrollCalls, []);
});

test('collapses an above-viewport slot with no following content without scrolling', () => {
  const { page, win, blocks } = createPage({ heights: [400, 136], viewportHeight: 300, scrollY: 600, footerHeight: 0 });
  page.scrollY = 600;
  blocks[1].parentElement.parentElement.children.pop();
  collapseSlotWithoutShift(blocks[1], win);
  assert.equal(blocks[1].hidden, true);
  assert.deepEqual(page.scrollCalls, []);
});

test('a waiting slot collapses as soon as the slot below it collapses and nothing visible moves', () => {
  const { win, blocks, observers } = createPage({ heights: [600, 250], viewportHeight: 1000, columnHeight: 950 });
  const [top, bottom] = blocks;

  collapseSlotWithoutShift(top, win);
  assert.equal(top.hidden, false, 'bottom rail would move up');
  assert.equal(observers[0].observed.has(top), true);

  collapseSlotWithoutShift(bottom, win);
  assert.equal(bottom.hidden, true);
  assert.equal(top.hidden, true);
  assert.equal(observers[0].observed.has(top), false);
});
