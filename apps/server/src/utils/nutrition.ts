import type {
  DietMeal,
  DietMealAlternative,
  DietMealItem,
  DietTemplate,
  DietTemplateRevision,
  Food,
  Nutrients,
  Recipe,
  RecipeIngredient,
} from '@meu-espaco/shared';
import { round2 } from '../http/utils.js';
import type {
  RawDietMealItemRow,
  RawDietTemplateRevisionRow,
  RawDietTemplateRow,
  RawRecipeRow,
} from '../repositories/dietRepo.js';

/**
 * Cria um objeto de nutrientes zerado para servir de acumulador em somatórios.
 */
export function zeroNutrients(): Nutrients {
  return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };
}

/**
 * Arredonda calorias para inteiro e macronutrientes/fibras para duas casas decimais.
 */
export function roundNutrients(n: Nutrients): Nutrients {
  return {
    kcal: Math.round(n.kcal),
    proteinG: round2(n.proteinG),
    carbsG: round2(n.carbsG),
    fatG: round2(n.fatG),
    fiberG: round2(n.fiberG),
  };
}

/**
 * Calcula a diferença arredondada (`current - baseline`) entre dois conjuntos de nutrientes.
 */
export function diffNutrients(current: Nutrients, baseline: Nutrients): Nutrients {
  return {
    kcal: Math.round(current.kcal - baseline.kcal),
    proteinG: round2(current.proteinG - baseline.proteinG),
    carbsG: round2(current.carbsG - baseline.carbsG),
    fatG: round2(current.fatG - baseline.fatG),
    fiberG: round2(current.fiberG - baseline.fiberG),
  };
}

/**
 * Escala os nutrientes definidos por 100g de um alimento ou receita para uma
 * quantidade arbitrária em gramas.
 */
export function scaleFromPer100g(per100g: Nutrients, grams: number): Nutrients {
  const factor = grams / 100;
  return {
    kcal: per100g.kcal * factor,
    proteinG: per100g.proteinG * factor,
    carbsG: per100g.carbsG * factor,
    fatG: per100g.fatG * factor,
    fiberG: per100g.fiberG * factor,
  };
}

/**
 * Soma dois conjuntos de nutrientes campo a campo, sem arredondamento intermediário.
 */
export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: a.kcal + b.kcal,
    proteinG: a.proteinG + b.proteinG,
    carbsG: a.carbsG + b.carbsG,
    fatG: a.fatG + b.fatG,
    fiberG: a.fiberG + b.fiberG,
  };
}

/**
 * Hidrata uma lista crua de itens de refeição (principal ou alternativa equivalente),
 * resolvendo alimentos e receitas e somando seus nutrientes brutos.
 */
function hydrateMealItems(
  rawItems: RawDietMealItemRow[],
  foodsMap: Map<string, Food>,
  recipesMap: Map<string, Recipe>
): { items: DietMealItem[]; rawTotals: Nutrients } {
  let rawTotals = zeroNutrients();

  const items: DietMealItem[] = rawItems.map((item) => {
    let label = 'Item';
    let nutrients = zeroNutrients();

    if (item.itemType === 'food' && item.foodId) {
      const food = foodsMap.get(item.foodId);
      label = food?.name ?? 'Alimento não encontrado';
      if (food) {
        nutrients = scaleFromPer100g(
          {
            kcal: food.kcal,
            proteinG: food.proteinG,
            carbsG: food.carbsG,
            fatG: food.fatG,
            fiberG: food.fiberG,
          },
          item.grams
        );
      }
    } else if (item.itemType === 'recipe' && item.recipeId) {
      const recipe = recipesMap.get(item.recipeId);
      label = recipe?.name ?? 'Receita não encontrada';
      if (recipe) {
        if (item.servings && item.servings > 0) {
          nutrients = {
            kcal: recipe.perServing.kcal * item.servings,
            proteinG: recipe.perServing.proteinG * item.servings,
            carbsG: recipe.perServing.carbsG * item.servings,
            fatG: recipe.perServing.fatG * item.servings,
            fiberG: recipe.perServing.fiberG * item.servings,
          };
        } else {
          nutrients = scaleFromPer100g(recipe.per100g, item.grams);
        }
      }
    }

    rawTotals = addNutrients(rawTotals, nutrients);
    return {
      id: item.id,
      itemType: item.itemType,
      foodId: item.foodId,
      recipeId: item.recipeId,
      grams: item.grams,
      servings: item.servings,
      notes: item.notes,
      sortOrder: item.sortOrder,
      label,
      nutrients: roundNutrients(nutrients),
    };
  });

  return { items, rawTotals };
}

/**
 * Hidrata uma receita crua do banco com os nomes e nutrientes de cada ingrediente,
 * além de calcular totais da receita, valores por porção e valores por 100g.
 */
export function hydrateRecipe(raw: RawRecipeRow, foodsMap: Map<string, Food>): Recipe {
  let totalGrams = 0;
  let totals = zeroNutrients();
  const ingredients: RecipeIngredient[] = [];

  for (const ing of raw.ingredients) {
    const food = foodsMap.get(ing.foodId);
    const nutrients = food
      ? scaleFromPer100g(
          {
            kcal: food.kcal,
            proteinG: food.proteinG,
            carbsG: food.carbsG,
            fatG: food.fatG,
            fiberG: food.fiberG,
          },
          ing.grams
        )
      : zeroNutrients();
    totalGrams += ing.grams;
    totals = addNutrients(totals, nutrients);
    ingredients.push({
      id: ing.id,
      foodId: ing.foodId,
      foodName: food?.name ?? 'Alimento removido',
      grams: ing.grams,
      nutrients: roundNutrients(nutrients),
    });
  }

  const servings = Math.max(0.1, raw.servings);
  const perServing: Nutrients = {
    kcal: totals.kcal / servings,
    proteinG: totals.proteinG / servings,
    carbsG: totals.carbsG / servings,
    fatG: totals.fatG / servings,
    fiberG: totals.fiberG / servings,
  };
  const per100g: Nutrients =
    totalGrams > 0
      ? {
          kcal: (totals.kcal / totalGrams) * 100,
          proteinG: (totals.proteinG / totalGrams) * 100,
          carbsG: (totals.carbsG / totalGrams) * 100,
          fatG: (totals.fatG / totalGrams) * 100,
          fiberG: (totals.fiberG / totalGrams) * 100,
        }
      : zeroNutrients();

  return {
    id: raw.id,
    name: raw.name,
    category: raw.category,
    servings,
    notes: raw.notes,
    ingredients,
    totalGrams: round2(totalGrams),
    totals: roundNutrients(totals),
    perServing: roundNutrients(perServing),
    per100g: roundNutrients(per100g),
  };
}

/**
 * Converte as revisões salvas na timeline de uma dieta em objetos hidratados,
 * calculando `perKg` e o delta de nutrientes em relação à etapa imediatamente anterior.
 */
function hydrateRevisions(
  rawRevisions: RawDietTemplateRevisionRow[],
  bodyWeightKg: number
): DietTemplateRevision[] {
  const w = Math.max(1, bodyWeightKg);
  let prevTotals: Nutrients | null = null;

  return rawRevisions.map((rev) => {
    let parsedMeals: DietMeal[] = [];
    try {
      const parsed = JSON.parse(rev.snapshotJson) as { meals?: DietMeal[] };
      if (Array.isArray(parsed.meals)) parsedMeals = parsed.meals;
    } catch {
      parsedMeals = [];
    }

    const totals: Nutrients = {
      kcal: Math.round(rev.totalsKcal),
      proteinG: round2(rev.totalsProteinG),
      carbsG: round2(rev.totalsCarbsG),
      fatG: round2(rev.totalsFatG),
      fiberG: round2(rev.totalsFiberG),
    };

    const deltaFromPrevious = prevTotals ? diffNutrients(totals, prevTotals) : null;
    prevTotals = totals;

    return {
      id: rev.id,
      templateId: rev.templateId,
      versionNumber: rev.versionNumber,
      label: rev.label,
      notes: rev.notes,
      totals,
      perKg: {
        kcal: round2(totals.kcal / w),
        proteinG: round2(totals.proteinG / w),
        carbsG: round2(totals.carbsG / w),
        fatG: round2(totals.fatG / w),
      },
      deltaFromPrevious,
      meals: parsedMeals,
      createdAt: rev.createdAt,
    };
  });
}

/**
 * Hidrata um template de dieta completo a partir das linhas cruas do banco,
 * resolvendo alimentos, receitas, refeições equivalentes (sem somá-las nos totais
 * diários), timeline de progressões e indicadores por kg corporal (`perKg`).
 */
export function hydrateDietTemplate(
  raw: RawDietTemplateRow,
  foodsMap: Map<string, Food>,
  recipesMap: Map<string, Recipe>,
  bodyWeightKg: number
): DietTemplate {
  let dayTotals = zeroNutrients();

  const meals: DietMeal[] = raw.meals.map((m) => {
    const primary = hydrateMealItems(m.items, foodsMap, recipesMap);
    const mealTotalsRounded = roundNutrients(primary.rawTotals);

    // Alternativas equivalentes são calculadas separadamente e NÃO somam no total do dia.
    const alternatives: DietMealAlternative[] = (m.alternatives ?? []).map((alt) => {
      const hydratedAlt = hydrateMealItems(alt.items, foodsMap, recipesMap);
      const altTotalsRounded = roundNutrients(hydratedAlt.rawTotals);
      return {
        id: alt.id,
        mealId: alt.mealId,
        name: alt.name,
        notes: alt.notes,
        sortOrder: alt.sortOrder,
        items: hydratedAlt.items,
        totals: altTotalsRounded,
        deltaFromPrimary: diffNutrients(altTotalsRounded, mealTotalsRounded),
      };
    });

    dayTotals = addNutrients(dayTotals, primary.rawTotals);
    return {
      id: m.id,
      templateId: m.templateId,
      name: m.name,
      suggestedTime: m.suggestedTime,
      notes: m.notes,
      sortOrder: m.sortOrder,
      items: primary.items,
      totals: mealTotalsRounded,
      alternatives,
    };
  });

  const rounded = roundNutrients(dayTotals);
  const w = Math.max(1, bodyWeightKg);

  return {
    id: raw.id,
    name: raw.name,
    subtitle: raw.subtitle,
    goalType: raw.goalType,
    color: raw.color,
    active: raw.active,
    visible: raw.visible,
    notes: raw.notes,
    currentStageLabel: raw.currentStageLabel,
    activeRevisionId: raw.activeRevisionId,
    folderId: raw.folderId ?? null,
    meals,
    totals: rounded,
    perKg: {
      kcal: round2(rounded.kcal / w),
      proteinG: round2(rounded.proteinG / w),
      carbsG: round2(rounded.carbsG / w),
      fatG: round2(rounded.fatG / w),
    },
    revisions: hydrateRevisions(raw.revisions ?? [], bodyWeightKg),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
