import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WeightLog } from '@meu-espaco/shared';
import {
  buildCalorieGoalSuggestions,
  calculateMifflinStJeorBmr,
  calculateTdee,
  recommendActivityFactor,
} from '../../utils/energy.js';
import {
  computeWeightStats,
  parseWeightLogLine,
  parseWeightLogsBulkText,
  resolveWeightLogDate,
} from '../../utils/weight.js';

describe('Unit — utils/energy & utils/weight', () => {
  it('calculates Mifflin-St Jeor BMR, TDEE, suggestions and activity factor', () => {
    // Male: 10*80 + 6.25*180 - 5*25 + 5 = 1805
    assert.equal(calculateMifflinStJeorBmr(80, 180, 25, 'male'), 1805);
    // Female: 10*60 + 6.25*165 - 5*28 - 161 = 1330.25 -> 1330
    assert.equal(calculateMifflinStJeorBmr(60, 165, 28, 'female'), 1330);
    assert.equal(calculateTdee(1805, 1.55), 2798);

    const suggestions = buildCalorieGoalSuggestions(1805, 2798, 80);
    assert.equal(suggestions.length, 6);
    const maint = suggestions.find((s) => s.mode === 'maintenance')!;
    const cut = suggestions.find((s) => s.mode === 'cutting')!;
    const bulk = suggestions.find((s) => s.mode === 'bulking')!;
    assert.ok(cut.suggestedKcal < maint.suggestedKcal);
    assert.ok(bulk.suggestedKcal > maint.suggestedKcal);

    // Enforces safe floor of 1200 kcal even for very low TDEE
    const lowSuggestions = buildCalorieGoalSuggestions(1000, 1200, 45);
    assert.ok(lowSuggestions.every((s) => s.suggestedKcal >= 1200));

    assert.equal(recommendActivityFactor(0, 0, 2000), 1.2);
    assert.equal(recommendActivityFactor(2, 0, 4500), 1.375);
    assert.equal(recommendActivityFactor(4, 2, 7000), 1.55);
    assert.equal(recommendActivityFactor(5, 3, 9500), 1.725);
    assert.equal(recommendActivityFactor(6, 3, 13000), 1.9);
  });

  it('resolves weight log dates including year rollover and rejects invalid calendar dates', () => {
    const refJan = new Date(2026, 0, 5); // 05/01/2026
    // 29/11 parsed in January rolls back to previous year (2025-11-29)
    assert.equal(resolveWeightLogDate('29/11', refJan), '2025-11-29');
    assert.equal(resolveWeightLogDate('04/01', refJan), '2026-01-04');
    assert.equal(resolveWeightLogDate('15/06/2025', refJan), '2025-06-15');
    assert.equal(resolveWeightLogDate('2026-12-20', refJan), '2026-12-20');
    assert.equal(resolveWeightLogDate('31/02/2026', refJan), null);
    assert.equal(resolveWeightLogDate('2026-02-30', refJan), null);
  });

  it('parses single and bulk weight lines with decimal commas, notes-only and fasting keywords', () => {
    const ref = new Date(2026, 11, 26);

    const p1 = parseWeightLogLine('15/12 - 76,25 kg - pós treino', ref, true)!;
    assert.equal(p1.logDate, '2026-12-15');
    assert.equal(p1.weightKg, 76.25);
    assert.equal(p1.fasting, true);
    assert.equal(p1.notes, 'pós treino');

    const p2 = parseWeightLogLine('16/12 - 76.8 - sem jejum', ref, true)!;
    assert.equal(p2.fasting, false);

    const p3 = parseWeightLogLine('17/12 - nao pesei hoje, viagem', ref, true)!;
    assert.equal(p3.weightKg, null);
    assert.equal(p3.notes, 'nao pesei hoje, viagem');

    const bulk = parseWeightLogsBulkText(
      ['10/12 - 75.0', 'linha invalida sem data', '11/12 - 75.4 - creatina'].join('\n'),
      ref
    );
    assert.equal(bulk.parsed.length, 2);
    assert.deepEqual(bulk.skippedLines, ['linha invalida sem data']);
  });

  it('computes 7d rolling average, weekly delta and deduplicates multiple entries on the same day', () => {
    const empty = computeWeightStats([]);
    assert.equal(empty.latestWeightKg, null);
    assert.equal(empty.totalEntries, 0);

    const mk = (id: string, logDate: string, weightKg: number | null): WeightLog => ({
      id,
      logDate,
      weightKg,
      fasting: true,
      notes: '',
      createdAt: `${logDate}T08:00:00.000Z`,
    });

    const entries: WeightLog[] = [
      // Previous 7d window (Dec 10, Dec 12) -> avg = 76.0
      mk('1', '2026-12-10', 76.2),
      mk('2', '2026-12-12', 75.8),
      // Note-only day
      mk('3', '2026-12-15', null),
      // Latest 7d window (Dec 18 twice -> latest 75.0 wins, Dec 20 -> 74.6) -> avg = 74.8
      mk('4', '2026-12-18', 75.4),
      mk('5', '2026-12-18', 75.0),
      mk('6', '2026-12-20', 74.6),
    ];

    const stats = computeWeightStats(entries);
    assert.equal(stats.totalEntries, 6);
    assert.equal(stats.weighedEntries, 5);
    assert.equal(stats.latestWeightKg, 74.6);
    assert.equal(stats.rollingAvg7d, 74.8);
    assert.equal(stats.prevAvg7d, 76);
    assert.equal(stats.weeklyDeltaKg, -1.2);
    assert.equal(stats.totalDeltaKg, -1.6);
    assert.equal(stats.minWeightKg, 74.6);
    assert.equal(stats.maxWeightKg, 76.2);
  });
});
