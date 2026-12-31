import test from 'node:test';
import assert from 'node:assert/strict';

import { UNIVERSITIES, getUniversityConfig } from '../src/js/universities.js?v=2';

test('Manipal B.Tech 2022 uses MAHE grade points and leaves out audit passes', () => {
  const config = getUniversityConfig(' Manipal ');
  assert.equal(config, UNIVERSITIES.manipal);
  assert.equal(config.id, 'manipal');
  assert.equal(config.hasExpectedMarks, false);
  assert.deepEqual(config.grades.map(({ label, points }) => [label, points]), [
    ['A+', 10], ['A', 9], ['B', 8], ['C', 7], ['D', 6], ['E', 5], ['F / I / DT', 0],
  ]);
  assert.deepEqual(config.credits, [1, 2, 3, 4, 8, 12, 20]);
  assert.ok([config, config.grades, ...config.grades, config.credits].every(Object.isFrozen));
});
