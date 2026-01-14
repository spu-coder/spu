/**
 * Calculate academic year level based on completed hours
 * Rules:
 * - Year 2: 24 hours completed
 * - Year 3: 56 hours completed
 * - Year 4: 88 hours completed
 * - Year 5: 120 hours completed
 */
export function calculateYearLevel(completedHours: number): number {
  if (completedHours >= 120) {
    return 5;
  } else if (completedHours >= 88) {
    return 4;
  } else if (completedHours >= 56) {
    return 3;
  } else if (completedHours >= 24) {
    return 2;
  } else {
    return 1;
  }
}

/**
 * Get year level label in Arabic
 */
export function getYearLevelLabelAr(yearLevel: number): string {
  return `السنة ${yearLevel}`;
}

/**
 * Get year level label in English
 */
export function getYearLevelLabelEn(yearLevel: number): string {
  return `Year ${yearLevel}`;
}
