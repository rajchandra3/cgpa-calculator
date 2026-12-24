/**
 * Round a finite number to two decimal places; returns 0 for non-finite values.
 * @param {number} num
 * @returns {number}
 */
export function roundToTwo(num) {
  if (!Number.isFinite(num)) return 0;
  // toPrecision absorbs binary float noise so exact halves (2.175, 8.575) round up.
  const rounded = Math.round(Number((num * 100).toPrecision(14))) / 100;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Format a numeric score with exactly two decimal places.
 * @param {number} num
 * @returns {string}
 */
export function formatScore(num) {
  return roundToTwo(num).toFixed(2);
}

/**
 * Parse an optional input value: returns null for blank/null/undefined,
 * a finite number when valid, or NaN for invalid inputs.
 * @param {unknown} val
 * @returns {number | null}
 */
export function parseOptionalNumber(val) {
  if (val === '' || val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : NaN;
  }
  if (typeof val !== 'string') return NaN;
  const trimmed = val.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function isInRange(val, min, max) {
  return val !== null && !Number.isNaN(val) && val >= min && val <= max;
}

/**
 * Calculate semester GPA from course rows [{ grade, credits }].
 * @param {Array<{ grade: unknown, credits: unknown }>} rows
 */
export function calculateGpa(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const invalidRows = [];
  let totalPoints = 0;
  let totalCredits = 0;
  let courseCount = 0;

  for (let i = 0; i < list.length; i += 1) {
    const row = list[i] || {};
    const gradeVal = parseOptionalNumber(row.grade);
    const creditVal = parseOptionalNumber(row.credits);
    const hasGrade = gradeVal !== null;
    const hasCredit = creditVal !== null;

    if (!hasGrade && !hasCredit) continue;

    if (
      hasGrade !== hasCredit ||
      !isInRange(gradeVal, 0, 10) ||
      Number.isNaN(creditVal) ||
      creditVal < 0
    ) {
      invalidRows.push(i);
      continue;
    }

    totalPoints += gradeVal * creditVal;
    totalCredits += creditVal;
    courseCount += 1;
  }

  if (invalidRows.length > 0) {
    return {
      ok: false,
      error: 'Select both grade and credits for every entered course.',
      invalidRows,
    };
  }

  if (courseCount === 0 || totalCredits <= 0) {
    return {
      ok: false,
      error: 'Enter at least one course with grade and credits.',
    };
  }

  const raw = totalPoints / totalCredits;
  return {
    ok: true,
    gpa: roundToTwo(raw),
    formatted: formatScore(raw),
    totalPoints: roundToTwo(totalPoints),
    totalCredits: roundToTwo(totalCredits),
    courseCount,
    percentage: formatScore(raw * 10),
  };
}

/**
 * Calculate cumulative CGPA from previous totals and current semester GPA/credits.
 */
export function calculateQuickCgpa(input = {}) {
  const data = input && typeof input === 'object' ? input : {};
  const prevCredits = parseOptionalNumber(data.prevCredits);
  const prevCgpa = parseOptionalNumber(data.prevCgpa);
  const semCredits = parseOptionalNumber(data.semCredits);
  const semGpa = parseOptionalNumber(data.semGpa);

  const invalidFields = [];
  if (!isInRange(prevCredits, 0, 250)) invalidFields.push('prevCredits');
  if (!isInRange(prevCgpa, 0, 10)) invalidFields.push('prevCgpa');
  if (!isInRange(semCredits, 0, 39)) invalidFields.push('semCredits');
  if (!isInRange(semGpa, 0, 10)) invalidFields.push('semGpa');

  if (invalidFields.length > 0) {
    return {
      ok: false,
      error: 'Enter valid numbers within range (Prev Credits 0–250, Sem Credits 0–39, GPA/CGPA 0–10).',
      invalidFields,
    };
  }

  const totalCredits = prevCredits + semCredits;
  if (totalCredits <= 0) {
    return {
      ok: false,
      error: 'Total credits (previous + current semester) must be greater than 0.',
      invalidFields: ['prevCredits', 'semCredits'],
    };
  }

  const raw = (prevCgpa * prevCredits + semGpa * semCredits) / totalCredits;
  return {
    ok: true,
    cgpa: roundToTwo(raw),
    formatted: formatScore(raw),
    totalCredits: roundToTwo(totalCredits),
    percentage: formatScore(raw * 10),
  };
}

/**
 * Calculate VIT Expected Marks across Theory-only, Theory+Lab, Theory+J-Comp,
 * and Theory+Lab+J-Comp modes. Zero scores in Lab or J-Comp still activate their weight.
 */
export function calculateExpectedMarks(input = {}) {
  const res = combineMarks(input);
  if (!res.ok) return res;
  const { rawMarks, internals, modeLabel } = res;
  return {
    ok: true,
    marks: roundToTwo(rawMarks),
    formatted: formatScore(rawMarks),
    internals,
    modeLabel,
  };
}

function combineMarks(input) {
  const data = input && typeof input === 'object' ? input : {};
  // CAT 1 and CAT 2 carry 15 marks each, whether they were written out of 30 or 50.
  const catMax = Number(data.catMax) === 50 ? 50 : 30;
  const catWeight = catMax === 50 ? 0.3 : 0.5;
  const cat1 = parseOptionalNumber(data.cat1);
  const cat2 = parseOptionalNumber(data.cat2);
  const da = parseOptionalNumber(data.da);
  const rawAl = parseOptionalNumber(data.al === undefined ? 0 : data.al);
  const al = rawAl === null ? 0 : rawAl;
  const lab = parseOptionalNumber(data.lab === undefined ? null : data.lab);
  const jComp = parseOptionalNumber(data.jComp === undefined ? null : data.jComp);
  const fat = parseOptionalNumber(data.fat);

  const invalidFields = [];
  if (!isInRange(cat1, 0, catMax)) invalidFields.push('cat1');
  if (!isInRange(cat2, 0, catMax)) invalidFields.push('cat2');
  if (!isInRange(da, 0, 30)) invalidFields.push('da');
  if (!isInRange(al, 0, 10)) invalidFields.push('al');
  if (lab !== null && !isInRange(lab, 0, 100)) invalidFields.push('lab');
  if (jComp !== null && !isInRange(jComp, 0, 100)) invalidFields.push('jComp');
  if (!isInRange(fat, 0, 100)) invalidFields.push('fat');

  if (invalidFields.length > 0) {
    return {
      ok: false,
      error: `Enter valid marks within range (${catMax === 50 ? 'CAT 0–50, DA 0–30' : 'CAT/DA 0–30'}, Additional Learning 0–10, FAT/Lab/J-Comp 0–100).`,
      invalidFields,
    };
  }

  const hasLab = lab !== null;
  const hasJComp = jComp !== null;
  const internals = Math.min((cat1 + cat2) * catWeight + da + al, 60);
  const tot = internals + fat * 0.4;

  const theoryWeight = hasLab && hasJComp ? 0.6 : hasLab || hasJComp ? 0.75 : 1;
  const componentWeight = hasLab && hasJComp ? 0.2 : 0.25;
  const components = ((lab ?? 0) + (jComp ?? 0)) * componentWeight;
  const netMarks = tot * theoryWeight + components;
  let modeLabel = 'Theory Only (100%)';
  if (hasLab && hasJComp) modeLabel = 'Theory + Lab + J-Comp (60% / 20% / 20%)';
  else if (hasLab) modeLabel = 'Theory + Lab (75% / 25%)';
  else if (hasJComp) modeLabel = 'Theory + J-Comp (75% / 25%)';

  return {
    ok: true,
    rawMarks: netMarks,
    internals: roundToTwo(internals),
    modeLabel,
    fatWeight: 0.4 * theoryWeight,
  };
}

/**
 * Work backwards: the FAT marks needed for a chosen course total.
 * Takes the same marks as calculateExpectedMarks, with `goal` in place of `fat`.
 */
export function calculateRequiredFat(input = {}) {
  const data = input && typeof input === 'object' ? input : {};
  const goal = parseOptionalNumber(data.goal);
  const withoutFat = combineMarks({ ...data, fat: 0 });
  const invalidFields = [...(withoutFat.invalidFields || [])];
  if (!isInRange(goal, 0, 100)) invalidFields.push('goal');
  if (invalidFields.length > 0) {
    return {
      ok: false,
      error: withoutFat.error || 'Enter a total between 0 and 100.',
      invalidFields,
    };
  }

  const { rawMarks, fatWeight, internals, modeLabel } = withoutFat;
  const required = Math.round(((goal - rawMarks) / fatWeight) * 1e9) / 1e9;
  let status = 'achievable';
  if (required <= 0) status = 'already_achieved';
  else if (required > 100) status = 'impossible';
  // Rounded up, so scoring exactly the shown mark is always enough.
  const requiredFat = Math.max(Math.ceil(Math.round(required * 1e6) / 1e4) / 100, 0);
  const maxTotal = rawMarks + 100 * fatWeight;
  // As in calculateTargetCgpa: never show a ceiling that looks equal to a total it cannot reach.
  const maxLooksReached = status === 'impossible' && roundToTwo(maxTotal) >= goal;
  return {
    ok: true,
    status,
    requiredFat,
    maxTotalFormatted: maxLooksReached
      ? (Math.floor(maxTotal * 1e5) / 1e5).toFixed(5)
      : formatScore(maxTotal),
    internals,
    modeLabel,
  };
}

/**
 * Calculate overall CGPA across an arbitrary list of semesters [{ gpa, credits }].
 * @param {Array<{ gpa: unknown, credits: unknown }>} semesters
 */
export function calculateAllSemCgpa(semesters) {
  const list = Array.isArray(semesters) ? semesters : [];
  const invalidRows = [];
  let hasPartial = false;
  let hasOutOfRange = false;
  let weightedSum = 0;
  let totalCredits = 0;
  let semesterCount = 0;

  for (let i = 0; i < list.length; i += 1) {
    const row = list[i] || {};
    const gpaVal = parseOptionalNumber(row.gpa);
    const creditVal = parseOptionalNumber(row.credits);
    const hasGpa = gpaVal !== null;
    const hasCredit = creditVal !== null;

    if (!hasGpa && !hasCredit) continue;

    if (hasGpa !== hasCredit) {
      hasPartial = true;
      invalidRows.push(i);
      continue;
    }

    if (!isInRange(gpaVal, 0, 10) || !isInRange(creditVal, 0, 39)) {
      hasOutOfRange = true;
      invalidRows.push(i);
      continue;
    }

    weightedSum += gpaVal * creditVal;
    totalCredits += creditVal;
    semesterCount += 1;
  }

  if (invalidRows.length > 0) {
    let error;
    if (hasPartial && hasOutOfRange) {
      error = 'Enter both GPA (0–10) and credits (0–39) for every entered semester.';
    } else if (hasPartial) {
      error = 'Enter both GPA and credits for every entered semester.';
    } else {
      error = 'Semester GPA must be 0–10 and credits must be 0–39.';
    }
    return {
      ok: false,
      error,
      invalidRows,
    };
  }

  if (semesterCount === 0 || totalCredits <= 0) {
    return {
      ok: false,
      error: 'Enter at least one semester with GPA and positive credits.',
      invalidRows: [],
    };
  }

  const raw = weightedSum / totalCredits;
  return {
    ok: true,
    cgpa: roundToTwo(raw),
    formatted: formatScore(raw),
    totalCredits: roundToTwo(totalCredits),
    semesterCount,
    percentage: formatScore(raw * 10),
  };
}

/**
 * Calculate required average GPA across remaining credits to reach a target CGPA.
 */
export function calculateTargetCgpa(input = {}) {
  const data = input && typeof input === 'object' ? input : {};
  const currentCgpa = parseOptionalNumber(data.currentCgpa);
  const completedCredits = parseOptionalNumber(data.completedCredits);
  const targetCgpa = parseOptionalNumber(data.targetCgpa);
  const remainingCredits = parseOptionalNumber(data.remainingCredits);

  const invalidFields = [];
  if (!isInRange(currentCgpa, 0, 10)) invalidFields.push('currentCgpa');
  if (!isInRange(completedCredits, 0, 300)) invalidFields.push('completedCredits');
  if (!isInRange(targetCgpa, 0, 10)) invalidFields.push('targetCgpa');
  if (
    remainingCredits === null ||
    Number.isNaN(remainingCredits) ||
    remainingCredits <= 0 ||
    remainingCredits > 250
  ) {
    invalidFields.push('remainingCredits');
  }

  if (invalidFields.length > 0) {
    return {
      ok: false,
      error:
        'Enter valid numbers within range (CGPA 0–10, Completed Credits 0–300, Remaining Credits 1–250).',
      invalidFields,
    };
  }

  const totalCredits = completedCredits + remainingCredits;
  const requiredWithNoise =
    (targetCgpa * totalCredits - currentCgpa * completedCredits) / remainingCredits;
  // Snap float noise so a requirement of exactly 10 (or 0) is not pushed over the boundary.
  const rawRequired = Math.round(requiredWithNoise * 1e9) / 1e9;
  const maxPossibleRaw = (currentCgpa * completedCredits + 10 * remainingCredits) / totalCredits;

  let status = 'achievable';
  if (rawRequired <= 0) status = 'already_achieved';
  else if (rawRequired > 10) status = 'impossible';

  const requiredGpa = rawRequired <= 0 ? 0 : roundToTwo(rawRequired);
  const maxPossibleCgpa = roundToTwo(maxPossibleRaw);
  // When the ceiling only looks like the target after rounding, show enough decimals to tell them apart.
  const maxLooksReached = status === 'impossible' && maxPossibleCgpa >= targetCgpa;

  return {
    ok: true,
    status,
    requiredGpa,
    formatted: formatScore(requiredGpa),
    rawRequired: roundToTwo(rawRequired),
    totalCredits: roundToTwo(totalCredits),
    maxPossibleCgpa,
    maxPossibleFormatted: maxLooksReached
      ? (Math.floor(maxPossibleRaw * 1e5) / 1e5).toFixed(5)
      : formatScore(maxPossibleRaw),
  };
}
