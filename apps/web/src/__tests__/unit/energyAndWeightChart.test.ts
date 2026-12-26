import type { WeightLog } from '@meu-espaco/shared';
import { describe, expect, it } from 'vitest';
import {
  buildLocalGoalSuggestions,
  computeLocalBmr,
  computeLocalTdee,
  recommendLocalActivityFactor,
} from '../../lib/energy';
import { buildChartSeries, filterChartSeriesByRange, fmtBrDate } from '../../lib/weightChart';

describe('Unit (web) — lib/energy & lib/weightChart', () => {
  it('mirrors Mifflin-St Jeor BMR, TDEE, suggestions and activity factor calculations', () => {
    expect(computeLocalBmr(80, 180, 25, 'male')).toBe(1805);
    expect(computeLocalBmr(60, 165, 28, 'female')).toBe(1330);
    expect(computeLocalTdee(1805, 1.55)).toBe(2798);

    const suggestions = buildLocalGoalSuggestions(1805, 2798, 80);
    expect(suggestions).toHaveLength(6);
    expect(suggestions.every((s) => s.suggestedKcal >= 1200)).toBe(true);

    expect(recommendLocalActivityFactor(0, 0, 2500)).toBe(1.2);
    expect(recommendLocalActivityFactor(4, 2, 7500)).toBe(1.55);
    expect(recommendLocalActivityFactor(6, 3, 13000)).toBe(1.9);
  });

  it('formats dates, builds deduplicated 7d moving-average series and filters ranges safely', () => {
    expect(fmtBrDate('2026-12-25')).toBe('25/12');
    expect(fmtBrDate('2026-12-25', true)).toBe('25/12/2026');

    const mk = (id: string, logDate: string, weightKg: number | null): WeightLog => ({
      id,
      logDate,
      weightKg,
      fasting: true,
      notes: '',
      createdAt: `${logDate}T08:00:00.000Z`,
    });

    const series = buildChartSeries([
      mk('1', '2026-11-01', 78.0),
      mk('2', '2026-12-01', 76.5),
      mk('3', '2026-12-10', null),
      mk('4', '2026-12-12', 76.0),
      mk('5', '2026-12-12', 75.8),
      mk('6', '2026-12-15', 75.4),
    ]);

    expect(series).toHaveLength(4);
    expect(series[0].deltaFromPrev).toBeNull();
    // Same-day dedup keeps 75.8 on 2026-12-12
    expect(series[2].weightKg).toBe(75.8);
    expect(series[3].deltaFromPrev).toBe(-0.4);
    // 7-day window on 2026-12-15 includes Dec 12 (75.8) and Dec 15 (75.4) -> avg = 75.6
    expect(series[3].avg7d).toBe(75.6);

    const last14 = filterChartSeriesByRange(series, '14d');
    expect(last14.map((p) => p.logDate)).toEqual(['2026-12-12', '2026-12-15']);

    const all = filterChartSeriesByRange(series, 'all');
    expect(all).toHaveLength(4);
  });
});
