import type { DietTemplate } from '@meu-espaco/shared';
import { describe, expect, it } from 'vitest';
import { computeSimulatedDayPreview, toUpsertMealsPayload } from '../../lib/dietHelpers';

const SAMPLE_DIET: DietTemplate = {
  id: 'dt_1',
  name: 'Cutting Base',
  subtitle: '',
  goalType: 'cutting',
  color: '#e67c00',
  active: true,
  visible: true,
  notes: '',
  currentStageLabel: 'Base',
  activeRevisionId: null,
  folderId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  totals: { kcal: 1000, proteinG: 80, carbsG: 110, fatG: 20, fiberG: 10 },
  perKg: { kcal: 12.5, proteinG: 1, carbsG: 1.38, fatG: 0.25 },
  revisions: [],
  meals: [
    {
      id: 'm1',
      templateId: 'dt_1',
      name: 'Café',
      suggestedTime: '07:30',
      notes: '',
      sortOrder: 0,
      totals: { kcal: 400, proteinG: 30, carbsG: 40, fatG: 10, fiberG: 4 },
      items: [
        {
          id: 'i1',
          itemType: 'food',
          foodId: 'f1',
          recipeId: null,
          grams: 100,
          servings: null,
          notes: '',
          sortOrder: 0,
          label: 'Ovos',
          nutrients: { kcal: 400, proteinG: 30, carbsG: 40, fatG: 10, fiberG: 4 },
        },
      ],
      alternatives: [
        {
          id: 'alt1',
          mealId: 'm1',
          name: 'Opção rápida',
          notes: 'Dias corridos',
          sortOrder: 0,
          totals: { kcal: 460, proteinG: 32, carbsG: 50, fatG: 12, fiberG: 5 },
          deltaFromPrimary: { kcal: 60, proteinG: 2, carbsG: 10, fatG: 2, fiberG: 1 },
          items: [
            {
              id: 'ai1',
              itemType: 'food',
              foodId: 'f2',
              recipeId: null,
              grams: 80,
              servings: null,
              notes: '',
              sortOrder: 0,
              label: 'Shake',
              nutrients: { kcal: 460, proteinG: 32, carbsG: 50, fatG: 12, fiberG: 5 },
            },
          ],
        },
      ],
    },
    {
      id: 'm2',
      templateId: 'dt_1',
      name: 'Almoço',
      suggestedTime: '12:00',
      notes: '',
      sortOrder: 1,
      totals: { kcal: 600, proteinG: 50, carbsG: 70, fatG: 10, fiberG: 6 },
      items: [],
      alternatives: [],
    },
  ],
};

describe('Unit (web) — lib/dietHelpers', () => {
  it('converts hydrated template meals to API upsert payload preserving alternatives', () => {
    const payload = toUpsertMealsPayload(SAMPLE_DIET);
    expect(payload).toHaveLength(2);
    expect(payload[0].items[0].foodId).toBe('f1');
    expect(payload[0].alternatives).toHaveLength(1);
    expect(payload[0].alternatives[0].name).toBe('Opção rápida');
    expect(payload[0].alternatives[0].items[0].grams).toBe(80);
  });

  it('returns null preview when no alternative is selected and computes accurate delta when selected', () => {
    expect(computeSimulatedDayPreview(null, {})).toBeNull();
    expect(computeSimulatedDayPreview(SAMPLE_DIET, {})).toBeNull();
    expect(computeSimulatedDayPreview(SAMPLE_DIET, { m1: null })).toBeNull();

    const preview = computeSimulatedDayPreview(SAMPLE_DIET, { m1: 'alt1' });
    expect(preview).toEqual({
      kcal: 1060,
      proteinG: 82,
      carbsG: 120,
      fatG: 22,
      diffKcal: 60,
    });
  });
});
