import test from 'node:test';
import assert from 'node:assert/strict';

import { UNIVERSITIES, getUniversityConfig } from '../src/js/universities.js?v=2';
import {
  roundToTwo,
  formatScore,
  parseOptionalNumber,
  calculateGpa,
  calculateKtuPercentage,
  calculateQuickCgpa,
  calculateRequiredFat,
  calculateExpectedMarks,
  calculateAllSemCgpa,
  calculateTargetCgpa,
} from '../src/js/math.js?v=2';

test('UNIVERSITIES config matches exact grade scales and credits', () => {
  assert.deepEqual(Object.keys(UNIVERSITIES), ['vit', 'anna', 'ktu', 'srm', 'vtu', 'manipal']);

  assert.equal(UNIVERSITIES.vit.hasExpectedMarks, true);
  assert.equal(UNIVERSITIES.vit.grades.length, 8);
  assert.deepEqual(UNIVERSITIES.vit.credits, [1, 1.5, 2, 3, 4, 5, 20]);
  assert.deepEqual(UNIVERSITIES.vit.grades[0], { label: 'S', points: 10 });
  assert.deepEqual(UNIVERSITIES.vit.grades[7], { label: 'N', points: 0 });

  assert.equal(UNIVERSITIES.anna.hasExpectedMarks, false);
  assert.deepEqual(UNIVERSITIES.anna.credits, [1, 2, 3, 4, 5, 6, 10, 20]);
  assert.deepEqual(UNIVERSITIES.anna.grades[6], { label: 'U / RA', points: 0 });

  assert.equal(UNIVERSITIES.ktu.hasExpectedMarks, false);
  assert.deepEqual(UNIVERSITIES.ktu.credits, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(UNIVERSITIES.ktu.grades[2], { label: 'A', points: 8.5 });
  assert.deepEqual(UNIVERSITIES.ktu.grades[8], { label: 'P', points: 5.5 });
  assert.deepEqual(UNIVERSITIES.ktu.grades[9], { label: 'F / FE / I', points: 0 });

  assert.equal(UNIVERSITIES.srm.hasExpectedMarks, false);
  assert.deepEqual(UNIVERSITIES.srm.credits, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(UNIVERSITIES.srm.grades[6], { label: 'F / Ab / I', points: 0 });

  assert.equal(UNIVERSITIES.vtu.hasExpectedMarks, false);
  assert.deepEqual(UNIVERSITIES.vtu.credits, [1, 2, 3, 4, 6, 7, 9, 10, 15]);
  assert.deepEqual(
    UNIVERSITIES.vtu.grades.map(({ label, points }) => [label, points]),
    [['O', 10], ['A+', 9], ['A', 8], ['B+', 7], ['B', 6], ['C', 5], ['P', 4], ['F / Ab', 0]]
  );
});

test('getUniversityConfig resolves case-insensitively and falls back to vit', () => {
  assert.equal(getUniversityConfig('vit'), UNIVERSITIES.vit);
  assert.equal(getUniversityConfig('ANNA'), UNIVERSITIES.anna);
  assert.equal(getUniversityConfig(' ktu '), UNIVERSITIES.ktu);
  assert.equal(getUniversityConfig('srm'), UNIVERSITIES.srm);
  assert.equal(getUniversityConfig('VTU'), UNIVERSITIES.vtu);

  assert.equal(getUniversityConfig('unknown'), UNIVERSITIES.vit);
  assert.equal(getUniversityConfig('toString'), UNIVERSITIES.vit);
  assert.equal(getUniversityConfig(''), UNIVERSITIES.vit);
  assert.equal(getUniversityConfig(null), UNIVERSITIES.vit);
  assert.equal(getUniversityConfig(undefined), UNIVERSITIES.vit);
  assert.equal(getUniversityConfig(42), UNIVERSITIES.vit);
});

test('roundToTwo and formatScore handle rounding, -0, and non-finite inputs', () => {
  assert.equal(roundToTwo(9.571428), 9.57);
  assert.equal(roundToTwo(1.005), 1.01);
  assert.equal(Object.is(roundToTwo(-0.001), 0), true);
  assert.equal(roundToTwo(0), 0);
  assert.equal(roundToTwo(NaN), 0);
  assert.equal(roundToTwo(Infinity), 0);
  assert.equal(roundToTwo(-Infinity), 0);
  assert.equal(roundToTwo('5'), 0);

  assert.equal(formatScore(9), '9.00');
  assert.equal(formatScore(9.571428), '9.57');
  assert.equal(formatScore(NaN), '0.00');
});

test('parseOptionalNumber distinguishes blank from zero and invalid inputs', () => {
  assert.equal(parseOptionalNumber(''), null);
  assert.equal(parseOptionalNumber('   '), null);
  assert.equal(parseOptionalNumber(null), null);
  assert.equal(parseOptionalNumber(undefined), null);

  assert.equal(parseOptionalNumber(0), 0);
  assert.equal(parseOptionalNumber('0'), 0);
  assert.equal(parseOptionalNumber(' 8.75 '), 8.75);
  assert.equal(parseOptionalNumber(10), 10);

  assert.equal(Number.isNaN(parseOptionalNumber('abc')), true);
  assert.equal(Number.isNaN(parseOptionalNumber('12px')), true);
  assert.equal(Number.isNaN(parseOptionalNumber('Infinity')), true);
  assert.equal(Number.isNaN(parseOptionalNumber(Infinity)), true);
  assert.equal(Number.isNaN(parseOptionalNumber(NaN)), true);
  assert.equal(Number.isNaN(parseOptionalNumber(true)), true);
  assert.equal(Number.isNaN(parseOptionalNumber({})), true);
});

test('Manipal weights courses and semesters by credits, including a zero grade but not a blank row', () => {
  const points = Object.fromEntries(UNIVERSITIES.manipal.grades.map((g) => [g.label, g.points]));
  const semester = calculateGpa([
    { grade: points['A+'], credits: 4 },
    { grade: points.B, credits: 3 },
    { grade: points.E, credits: 2 },
    { grade: points['F / I / DT'], credits: 1 },
    { grade: '', credits: '' },
  ]);
  assert.equal(semester.totalCredits, 10);
  assert.equal(semester.formatted, '7.40');

  const quick = calculateQuickCgpa({
    prevCgpa: 8.6, prevCredits: 20, semGpa: semester.formatted, semCredits: semester.totalCredits,
  });
  const all = calculateAllSemCgpa([
    { gpa: 8.6, credits: 20 },
    { gpa: semester.formatted, credits: semester.totalCredits },
  ]);
  assert.equal(quick.formatted, '8.20');
  assert.equal(all.formatted, quick.formatted);
});

test('VTU worked examples from regulation table 25OB25.0-1 match', () => {
  const points = Object.fromEntries(UNIVERSITIES.vtu.grades.map((g) => [g.label, g.points]));
  const sem = (rows) => calculateGpa(rows.map(([label, credits]) => ({ grade: points[label], credits })));
  const passedOnly = (rows) => rows.filter(([label]) => label !== 'F / Ab');
  const first = [['A', 3], ['F / Ab', 3], ['A+', 3], ['F / Ab', 3], ['B', 3], ['C', 1], ['A+', 1], ['B', 2], ['B', 1]];
  const second = [
    ['B+', 3], ['A', 3], ['B', 3], ['C', 3], ['A+', 3], ['F / Ab', 1], ['A', 1], ['A+', 2], ['A', 1], ['B', 3], ['B+', 3],
  ];

  // SGPA keeps failed credits in the total.
  assert.equal(sem(first).totalCredits, 20);
  assert.equal(sem(first).formatted, '5.05');
  assert.equal(sem(second).totalCredits, 26);
  assert.equal(sem(second).formatted, '6.85');

  // CGPA leaves them out until the course is passed.
  const cgpa = calculateAllSemCgpa(
    [first, second].map(passedOnly).map((rows) => ({ gpa: sem(rows).formatted, credits: sem(rows).totalCredits }))
  );
  assert.equal(cgpa.totalCredits, 39);
  assert.equal(cgpa.formatted, '7.15');
});

test('calculateGpa computes weighted GPA across VIT, KTU, Anna, SRM and validates rows', () => {
  // VIT S*4 + A*3 = 67/7 = 9.5714 -> 9.57
  const vitRes = calculateGpa([
    { grade: '10', credits: '4' },
    { grade: '9', credits: '3' },
    { grade: '', credits: '' },
  ]);
  assert.deepEqual(vitRes, {
    ok: true,
    gpa: 9.57,
    formatted: '9.57',
    totalPoints: 67,
    totalCredits: 7,
    courseCount: 2,
    percentage: '95.71',
  });

  // 1.5 credit lab + F/N grade (0 points must NOT be treated as unselected)
  const zeroGradeRes = calculateGpa([
    { grade: '10', credits: '1.5' },
    { grade: '0', credits: '3' },
  ]);
  assert.deepEqual(zeroGradeRes, {
    ok: true,
    gpa: 3.33,
    formatted: '3.33',
    totalPoints: 15,
    totalCredits: 4.5,
    courseCount: 2,
    percentage: '33.33',
  });

  // Pure F grade semester (0.00 GPA)
  const allFailRes = calculateGpa([{ grade: 0, credits: 4 }]);
  assert.equal(allFailRes.ok, true);
  assert.equal(allFailRes.formatted, '0.00');

  // KTU P=5.5, A=8.5
  const ktuRes = calculateGpa([
    { grade: '5.5', credits: '4' },
    { grade: '8.5', credits: '4' },
  ]);
  assert.equal(ktuRes.ok, true);
  assert.equal(ktuRes.formatted, '7.00');

  // Partial rows
  const partialRes = calculateGpa([
    { grade: '10', credits: '' },
    { grade: '', credits: '3' },
    { grade: '9', credits: '4' },
  ]);
  assert.deepEqual(partialRes, {
    ok: false,
    error: 'Select both grade and credits for every entered course.',
    invalidRows: [0, 1],
  });

  // Invalid numeric ranges in rows
  const badRowRes = calculateGpa([
    null,
    { grade: '11', credits: '3' },
    { grade: '8', credits: '-1' },
    { grade: '8', credits: 'bad' },
    { grade: 'bad', credits: '3' },
  ]);
  assert.equal(badRowRes.ok, false);
  assert.deepEqual(badRowRes.invalidRows, [1, 2, 3, 4]);

  // Empty / non-array / zero credits
  assert.deepEqual(calculateGpa([]), {
    ok: false,
    error: 'Enter at least one course with grade and credits.',
  });
  assert.deepEqual(calculateGpa(null), {
    ok: false,
    error: 'Enter at least one course with grade and credits.',
  });
  assert.deepEqual(calculateGpa([{}, { grade: '', credits: '' }]), {
    ok: false,
    error: 'Enter at least one course with grade and credits.',
  });
  assert.deepEqual(calculateGpa([{ grade: '10', credits: '0' }]), {
    ok: false,
    error: 'Enter at least one course with grade and credits.',
  });
});

test('KTU B.Tech conversion uses the two-decimal CGPA for the 2015, 2019 and 2024 schemes', () => {
  const quick = calculateQuickCgpa({ prevCredits: 84, prevCgpa: 8.75, semCredits: 22, semGpa: 9.1 });
  const all = calculateAllSemCgpa([{ gpa: 8, credits: 2 }, { gpa: 9, credits: 1 }]);
  assert.equal(quick.percentage, '88.23');
  assert.equal(calculateKtuPercentage(quick.cgpa), '88.20');
  assert.equal(calculateKtuPercentage(all.cgpa), '83.30');
  assert.equal(calculateKtuPercentage(8.95), '89.50');
  assert.equal(calculateKtuPercentage(8.575), '85.80');
  assert.equal(calculateKtuPercentage(0), '0.00');
  assert.equal(calculateKtuPercentage(10), '100.00');
  for (const invalid of [undefined, null, '', -1, 10.01, NaN, Infinity]) {
    assert.equal(calculateKtuPercentage(invalid), null);
  }
});

test('calculateQuickCgpa validates bounds, zero sum, and computes weighted CGPA', () => {
  const res = calculateQuickCgpa({
    prevCredits: '84',
    prevCgpa: '8.75',
    semCredits: '22',
    semGpa: '9.10',
  });
  assert.deepEqual(res, {
    ok: true,
    cgpa: 8.82,
    formatted: '8.82',
    totalCredits: 106,
    percentage: '88.23',
  });

  // First semester student (prevCredits = 0)
  const freshRes = calculateQuickCgpa({
    prevCredits: 0,
    prevCgpa: 0,
    semCredits: 20,
    semGpa: 9.5,
  });
  assert.equal(freshRes.ok, true);
  assert.equal(freshRes.formatted, '9.50');

  // Max bounds (prevCredits = 250, semCredits = 0)
  const maxRes = calculateQuickCgpa({
    prevCredits: 250,
    prevCgpa: 10,
    semCredits: 0,
    semGpa: 0,
  });
  assert.equal(maxRes.ok, true);
  assert.equal(maxRes.formatted, '10.00');

  // Zero total credits fails
  const zeroSum = calculateQuickCgpa({
    prevCredits: 0,
    prevCgpa: 0,
    semCredits: 0,
    semGpa: 0,
  });
  assert.equal(zeroSum.ok, false);
  assert.deepEqual(zeroSum.invalidFields, ['prevCredits', 'semCredits']);

  // Invalid/out-of-range fields
  const outOfRange = calculateQuickCgpa({
    prevCredits: 251,
    prevCgpa: 10.5,
    semCredits: 40,
    semGpa: -1,
  });
  assert.equal(outOfRange.ok, false);
  assert.deepEqual(outOfRange.invalidFields, [
    'prevCredits',
    'prevCgpa',
    'semCredits',
    'semGpa',
  ]);

  const missingArgs = calculateQuickCgpa(null);
  assert.equal(missingArgs.ok, false);
  assert.equal(missingArgs.invalidFields.length, 4);
  assert.equal(calculateQuickCgpa().ok, false);
  assert.equal(calculateQuickCgpa('bad').ok, false);
});

test('calculateExpectedMarks handles all 4 modes including explicit zero Lab and J-Comp', () => {
  // Mode 0: Theory Only (lab & jComp blank/null), al defaults to 0
  const theoryOnly = calculateExpectedMarks({
    cat1: 24,
    cat2: 26,
    da: 25,
    fat: 80,
  });
  // internals = (24+26)*0.5 + 25 + 0 = 50; tot = 50 + 32 = 82
  assert.deepEqual(theoryOnly, {
    ok: true,
    marks: 82,
    formatted: '82.00',
    internals: 50,
    modeLabel: 'Theory Only (100%)',
  });

  // Internals capped at 60
  const cappedInternals = calculateExpectedMarks({
    cat1: 30,
    cat2: 30,
    da: 30,
    al: 10,
    lab: '',
    jComp: '',
    fat: 100,
  });
  assert.equal(cappedInternals.ok, true);
  assert.equal(cappedInternals.internals, 60);
  assert.equal(cappedInternals.marks, 100);

  // Mode 2: Lab = 0 MUST STILL activate Theory + Lab (0.75 * tot + 0 * 0.25)
  const labZero = calculateExpectedMarks({
    cat1: 24,
    cat2: 26,
    da: 25,
    al: '',
    lab: 0,
    jComp: '',
    fat: 80,
  });
  assert.deepEqual(labZero, {
    ok: true,
    marks: 61.5,
    formatted: '61.50',
    internals: 50,
    modeLabel: 'Theory + Lab (75% / 25%)',
  });

  // String '0' for lab also activates Theory + Lab
  const labZeroStr = calculateExpectedMarks({
    cat1: 24,
    cat2: 26,
    da: 25,
    lab: '0',
    fat: 80,
  });
  assert.equal(labZeroStr.marks, 61.5);
  assert.equal(labZeroStr.modeLabel, 'Theory + Lab (75% / 25%)');

  // Mode 1: J-Comp = 0 activates Theory + J-Comp (0.75 * tot + 0 * 0.25)
  const jCompZero = calculateExpectedMarks({
    cat1: 24,
    cat2: 26,
    da: 25,
    lab: null,
    jComp: 0,
    fat: 80,
  });
  assert.deepEqual(jCompZero, {
    ok: true,
    marks: 61.5,
    formatted: '61.50',
    internals: 50,
    modeLabel: 'Theory + J-Comp (75% / 25%)',
  });

  // Mode 3: Both Lab & J-Comp (including lab=0, jComp=80)
  const bothRes = calculateExpectedMarks({
    cat1: 24,
    cat2: 26,
    da: 25,
    al: 5,
    lab: 0,
    jComp: 80,
    fat: 80,
  });
  // internals = min(25 + 25 + 5, 60) = 55; tot = 55 + 32 = 87; net = 87*0.6 + 0 + 80*0.2 = 52.2 + 16 = 68.2
  assert.deepEqual(bothRes, {
    ok: true,
    marks: 68.2,
    formatted: '68.20',
    internals: 55,
    modeLabel: 'Theory + Lab + J-Comp (60% / 20% / 20%)',
  });

  // Invalid fields
  const invalidAll = calculateExpectedMarks({
    cat1: 31,
    cat2: -1,
    da: 'bad',
    al: 11,
    lab: 101,
    jComp: -5,
    fat: 105,
  });
  assert.equal(invalidAll.ok, false);
  assert.deepEqual(invalidAll.invalidFields, [
    'cat1',
    'cat2',
    'da',
    'al',
    'lab',
    'jComp',
    'fat',
  ]);

  assert.equal(calculateExpectedMarks(null).ok, false);
  assert.equal(calculateExpectedMarks().ok, false);
  assert.equal(calculateExpectedMarks('bad').ok, false);
});

test('calculateAllSemCgpa supports 1..12+ semesters and validates partial/range/empty cases', () => {
  // 10 semesters with a skipped blank row in the middle
  const tenSemesters = [
    { gpa: 9.0, credits: 20 },
    { gpa: 8.5, credits: 22 },
    { gpa: '', credits: '' },
    { gpa: 9.2, credits: 24 },
    { gpa: 8.8, credits: 21 },
    { gpa: 9.1, credits: 23 },
    { gpa: 9.4, credits: 20 },
    { gpa: 8.9, credits: 22 },
    { gpa: 9.5, credits: 20 },
    { gpa: 9.0, credits: 20 },
    { gpa: 9.3, credits: 18 },
    { gpa: 9.6, credits: 16 },
    { gpa: 9.7, credits: 12 },
  ];
  const longRes = calculateAllSemCgpa(tenSemesters);
  assert.equal(longRes.ok, true);
  assert.equal(longRes.semesterCount, 12);
  assert.equal(longRes.totalCredits, 238);
  assert.equal(longRes.formatted, '9.13');
  assert.equal(longRes.percentage, '91.31');

  // Empty / non-array / zero credits
  assert.equal(calculateAllSemCgpa([]).ok, false);
  assert.equal(calculateAllSemCgpa(null).ok, false);
  assert.equal(calculateAllSemCgpa([null, { gpa: '', credits: '' }, {}]).ok, false);
  assert.equal(calculateAllSemCgpa([{ gpa: 9, credits: 0 }]).ok, false);

  // Partial rows only
  const partialOnly = calculateAllSemCgpa([
    { gpa: 9, credits: '' },
    { gpa: '', credits: 20 },
  ]);
  assert.deepEqual(partialOnly, {
    ok: false,
    error: 'Enter both GPA and credits for every entered semester.',
    invalidRows: [0, 1],
  });

  // Out-of-range rows only
  const rangeOnly = calculateAllSemCgpa([
    { gpa: 10.5, credits: 20 },
    { gpa: 8.5, credits: 40 },
  ]);
  assert.deepEqual(rangeOnly, {
    ok: false,
    error: 'Semester GPA must be 0–10 and credits must be 0–39.',
    invalidRows: [0, 1],
  });

  // Combined partial + out-of-range
  const mixedInvalid = calculateAllSemCgpa([
    { gpa: 9, credits: '' },
    { gpa: 11, credits: 20 },
  ]);
  assert.deepEqual(mixedInvalid, {
    ok: false,
    error: 'Enter both GPA (0–10) and credits (0–39) for every entered semester.',
    invalidRows: [0, 1],
  });
});

test('calculateTargetCgpa computes achievable, already_achieved, impossible, and invalid bounds cleanly', () => {
  // Achievable: 8.60 over 90 credits, target 9.00 with 44 remaining -> (9*134 - 8.6*90)/44 = 432/44 = 9.818 -> 9.82
  const achievable = calculateTargetCgpa({
    currentCgpa: 8.6,
    completedCredits: 90,
    targetCgpa: 9.0,
    remainingCredits: 44,
  });
  assert.equal(achievable.ok, true);
  assert.equal(achievable.status, 'achievable');
  assert.equal(achievable.requiredGpa, 9.82);
  assert.equal(achievable.formatted, '9.82');
  assert.equal(achievable.totalCredits, 134);
  assert.equal(achievable.maxPossibleCgpa, 9.06);

  // Already achieved (target below weighted floor -> required clamped to 0.00)
  const achieved = calculateTargetCgpa({
    currentCgpa: 9.2,
    completedCredits: 100,
    targetCgpa: 7.5,
    remainingCredits: 20,
  });
  assert.equal(achieved.ok, true);
  assert.equal(achieved.status, 'already_achieved');
  assert.equal(achieved.requiredGpa, 0);
  assert.equal(achieved.formatted, '0.00');

  // Impossible (> 10.00 required)
  const impossible = calculateTargetCgpa({
    currentCgpa: 7.0,
    completedCredits: 120,
    targetCgpa: 9.5,
    remainingCredits: 20,
  });
  assert.equal(impossible.ok, true);
  assert.equal(impossible.status, 'impossible');
  assert.ok(impossible.requiredGpa > 10);
  assert.equal(impossible.maxPossibleFormatted, '7.43');

  // Validation errors
  const bad = calculateTargetCgpa({
    currentCgpa: 11,
    completedCredits: -1,
    targetCgpa: 10.5,
    remainingCredits: 0,
  });
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.invalidFields, [
    'currentCgpa',
    'completedCredits',
    'targetCgpa',
    'remainingCredits',
  ]);
  assert.equal(calculateTargetCgpa({ currentCgpa: 8, completedCredits: 50, targetCgpa: 9, remainingCredits: 251 }).ok, false);
  assert.equal(calculateTargetCgpa(null).ok, false);
  assert.equal(calculateTargetCgpa().ok, false);
  assert.equal(calculateTargetCgpa('bad').ok, false);
});

test('roundToTwo rounds exact halves up despite binary float noise', () => {
  for (const [points, credits, expected] of [
    [87, 40, 2.18],
    [97, 40, 2.43],
    [343, 40, 8.58],
    [8.575, 1, 8.58],
  ]) {
    assert.equal(roundToTwo(points / credits), expected, `${points}/${credits}`);
  }
  // Every whole-number average up to 60 credits agrees with exact integer rounding
  for (let credits = 1; credits <= 60; credits += 1) {
    for (let points = 0; points <= credits * 10; points += 1) {
      const exact = Math.floor((points * 200 + credits) / (2 * credits)) / 100;
      assert.equal(roundToTwo(points / credits), exact, `${points}/${credits}`);
    }
  }
});

test('calculateTargetCgpa treats a requirement of exactly 10.00 or 0.00 as on the boundary, not past it', () => {
  // (6.5*140 - 5.1*100)/40 is exactly 10, which float arithmetic lands just above
  for (const [currentCgpa, completedCredits, targetCgpa, remainingCredits] of [
    [5.1, 100, 6.5, 40],
    [6.5, 20, 9.3, 80],
    [6.6, 60, 8.3, 60],
  ]) {
    const res = calculateTargetCgpa({ currentCgpa, completedCredits, targetCgpa, remainingCredits });
    assert.equal(res.status, 'achievable');
    assert.equal(res.formatted, '10.00');
  }

  // Statuses agree with exact integer arithmetic across a grid
  for (let current = 0; current <= 1000; current += 70) {
    for (let done = 0; done <= 300; done += 60) {
      for (let left = 10; left <= 250; left += 40) {
        for (let target = 0; target <= 1000; target += 50) {
          const needed = target * (done + left) - current * done;
          const expected = needed <= 0 ? 'already_achieved' : needed > 1000 * left ? 'impossible' : 'achievable';
          const res = calculateTargetCgpa({
            currentCgpa: current / 100,
            completedCredits: done,
            targetCgpa: target / 100,
            remainingCredits: left,
          });
          assert.equal(res.status, expected, `${current}/${done}/${target}/${left}`);
        }
      }
    }
  }
});

test('calculateTargetCgpa never shows a ceiling equal to a target it calls impossible', () => {
  const res = calculateTargetCgpa({
    currentCgpa: 8.99,
    completedCredits: 200,
    targetCgpa: 9.2,
    remainingCredits: 52,
  });
  assert.equal(res.status, 'impossible');
  assert.equal(res.maxPossibleFormatted, '9.19841');
});

test('calculateRequiredFat: scoring the shown mark reaches the goal, and 0.01 less does not, in all 4 modes', () => {
  const base = { cat1: 24, cat2: 25, da: 26, al: 0 };
  for (const extra of [{}, { lab: 80 }, { jComp: 70 }, { lab: 0, jComp: 90 }]) {
    for (let goal = 50; goal <= 100; goal += 0.5) {
      const res = calculateRequiredFat({ ...base, ...extra, goal });
      assert.equal(res.ok, true);
      if (res.status !== 'achievable') continue;
      const total = (fat) => {
        const theory = 50.5 + fat * 0.4;
        const { lab, jComp } = extra;
        if (lab !== undefined && jComp !== undefined) return theory * 0.6 + lab * 0.2 + jComp * 0.2;
        if (lab !== undefined || jComp !== undefined) return theory * 0.75 + (lab ?? jComp) * 0.25;
        return theory;
      };
      assert.ok(total(res.requiredFat) >= goal - 1e-9, `${goal}: ${res.requiredFat}`);
      assert.ok(res.requiredFat === 0 || total(res.requiredFat - 0.01) < goal + 1e-9, `${goal}: ${res.requiredFat} is not the least`);
    }
  }
});

test('calculateRequiredFat covers exact, already reached, out of reach and invalid input', () => {
  const marks = { cat1: '30', cat2: '30', da: '30', al: '', lab: '', jComp: '' };
  assert.deepEqual(calculateRequiredFat({ ...marks, goal: '80' }), {
    ok: true,
    status: 'achievable',
    requiredFat: 50,
    maxTotalFormatted: '100.00',
    internals: 60,
    modeLabel: 'Theory Only (100%)',
  });
  assert.equal(calculateRequiredFat({ ...marks, goal: 100 }).requiredFat, 100);
  assert.equal(calculateRequiredFat({ ...marks, goal: 100 }).status, 'achievable');
  assert.equal(calculateRequiredFat({ ...marks, goal: 60 }).status, 'already_achieved');
  const low = calculateRequiredFat({ cat1: 0, cat2: 0, da: 10, goal: 60 });
  assert.equal(low.status, 'impossible');
  assert.equal(low.maxTotalFormatted, '50.00');
  const near = calculateRequiredFat({ ...marks, cat2: 29.99, goal: 100 });
  assert.equal(near.status, 'impossible');
  assert.ok(Number(near.maxTotalFormatted) < 100, 'the ceiling must not read as 100.00');
  assert.deepEqual(calculateRequiredFat({ ...marks, goal: 101 }).invalidFields, ['goal']);
  assert.deepEqual(calculateRequiredFat({ ...marks, cat1: 40, goal: '' }).invalidFields, ['cat1', 'goal']);
  assert.equal(calculateRequiredFat().ok, false);
  assert.equal(calculateRequiredFat(null).ok, false);
});

test('calculateAllSemCgpa accepts the same 39-credit semester as Quick CGPA, and no more', () => {
  assert.equal(calculateAllSemCgpa([{ gpa: 8, credits: 39 }]).ok, true);
  assert.equal(calculateAllSemCgpa([{ gpa: 8, credits: 39.5 }]).ok, false);
  assert.equal(calculateQuickCgpa({ prevCredits: 0, prevCgpa: 0, semCredits: 39, semGpa: 8 }).ok, true);
});

test('CAT marks out of 50 carry the same 15 marks each as marks out of 30, forwards and in reverse', () => {
  const rest = { da: 26, al: 2, fat: 85 };
  for (const extra of [{}, { lab: 80 }, { jComp: 70 }, { lab: 0, jComp: 90 }]) {
    for (let cat = 0; cat <= 30; cat += 1.5) {
      const of30 = { ...rest, ...extra, cat1: cat, cat2: 30 - cat };
      const of50 = { ...rest, ...extra, cat1: (cat * 5) / 3, cat2: ((30 - cat) * 5) / 3, catMax: 50 };
      assert.deepEqual(calculateExpectedMarks(of50), calculateExpectedMarks(of30));
      assert.deepEqual(
        calculateRequiredFat({ ...of50, goal: 70 }),
        calculateRequiredFat({ ...of30, goal: 70 })
      );
    }
  }
  assert.equal(calculateExpectedMarks({ cat1: 50, cat2: 50, da: 30, al: 10, fat: 100, catMax: '50' }).marks, 100);
});

test('CAT scale: exact halves round up, limits follow the scale, and 30 stays the default', () => {
  // Exact halves (6.045, 6.195, 6.285) that plain float rounding gets wrong.
  for (const [cat1, expected] of [[0.15, '6.05'], [0.65, '6.20'], [0.95, '6.29']]) {
    assert.equal(calculateExpectedMarks({ cat1, cat2: 20, da: 0, fat: 0, catMax: 50 }).formatted, expected);
  }
  const marks = { cat1: 31, cat2: 50, da: 20, fat: 60 };
  assert.equal(calculateExpectedMarks({ ...marks, catMax: 50 }).internals, 44.3);
  for (const catMax of [undefined, '', 30, 40]) {
    const res = calculateExpectedMarks({ ...marks, catMax });
    assert.deepEqual(res.invalidFields, ['cat1', 'cat2']);
    assert.match(res.error, /CAT\/DA 0–30/);
  }
  const over = calculateExpectedMarks({ ...marks, cat2: 50.5, catMax: 50 });
  assert.deepEqual(over.invalidFields, ['cat2']);
  assert.match(over.error, /CAT 0–50, DA 0–30/);
});
