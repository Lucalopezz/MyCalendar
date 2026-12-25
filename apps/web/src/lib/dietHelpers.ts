import type {
  DietGoalType,
  DietTemplate,
  UpsertDietMealAlternativeInput,
  UpsertDietMealInput,
  UpsertDietMealItemInput,
} from '@meu-espaco/shared';

export type DietTab = 'templates' | 'compare' | 'conversions' | 'foods' | 'recipes';

export interface NormalizedMealAlternativePayload extends UpsertDietMealAlternativeInput {
  items: UpsertDietMealItemInput[];
}

export interface NormalizedMealPayload extends UpsertDietMealInput {
  items: UpsertDietMealItemInput[];
  alternatives: NormalizedMealAlternativePayload[];
}

export const DIET_GOAL_LABELS: Record<DietGoalType, string> = {
  cutting: 'Cutting',
  reverse: 'Reverse Diet',
  maintenance: 'Manutenção',
  bulking: 'Bulking',
  custom: 'Personalizada',
};

export interface SimulatedDayPreview {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  diffKcal: number;
}

/**
 * Converte as refeições hidratadas de um `DietTemplate` para o payload aceito
 * pelo endpoint `PATCH /api/diet/templates/:id`, preservando opções equivalentes.
 */
export function toUpsertMealsPayload(tpl: DietTemplate): NormalizedMealPayload[] {
  return tpl.meals.map((m) => ({
    id: m.id,
    name: m.name,
    suggestedTime: m.suggestedTime,
    notes: m.notes,
    items: m.items.map((i) => ({
      id: i.id,
      itemType: i.itemType,
      foodId: i.foodId,
      recipeId: i.recipeId,
      grams: i.grams,
      servings: i.servings,
      notes: i.notes,
    })),
    alternatives: (m.alternatives ?? []).map((alt) => ({
      id: alt.id,
      name: alt.name,
      notes: alt.notes,
      items: alt.items.map((ai) => ({
        id: ai.id,
        itemType: ai.itemType,
        foodId: ai.foodId,
        recipeId: ai.recipeId,
        grams: ai.grams,
        servings: ai.servings,
        notes: ai.notes,
      })),
    })),
  }));
}

/**
 * Calcula uma prévia do total diário quando o usuário seleciona uma ou mais
 * refeições equivalentes/substitutivas na interface, sem alterar os totais principais.
 */
export function computeSimulatedDayPreview(
  tpl: DietTemplate | null,
  selectedAltByMeal: Record<string, string | null>
): SimulatedDayPreview | null {
  if (!tpl) return null;
  let hasAltSelected = false;
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const meal of tpl.meals) {
    const selectedAltId = selectedAltByMeal[meal.id] ?? null;
    const alt = selectedAltId
      ? (meal.alternatives.find((a) => a.id === selectedAltId) ?? null)
      : null;
    if (alt) {
      hasAltSelected = true;
      kcal += alt.totals.kcal;
      proteinG += alt.totals.proteinG;
      carbsG += alt.totals.carbsG;
      fatG += alt.totals.fatG;
    } else {
      kcal += meal.totals.kcal;
      proteinG += meal.totals.proteinG;
      carbsG += meal.totals.carbsG;
      fatG += meal.totals.fatG;
    }
  }

  if (!hasAltSelected) return null;
  return {
    kcal: Math.round(kcal),
    proteinG: Math.round(proteinG * 10) / 10,
    carbsG: Math.round(carbsG * 10) / 10,
    fatG: Math.round(fatG * 10) / 10,
    diffKcal: Math.round(kcal - tpl.totals.kcal),
  };
}
