import type {
  DietGoalType,
  DietMeal,
  DietMealItem,
  DietTemplate,
  Food,
  FoodSource,
  Nutrients,
  NutritionGoals,
  Recipe,
  RecipeIngredient,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId, round2 } from '../http/utils.js';
import type { DietRepository, RawDietTemplateRow, RawRecipeRow } from '../repositories/dietRepo.js';

function zeroNutrients(): Nutrients {
  return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };
}

function roundNutrients(n: Nutrients): Nutrients {
  return {
    kcal: Math.round(n.kcal),
    proteinG: round2(n.proteinG),
    carbsG: round2(n.carbsG),
    fatG: round2(n.fatG),
    fiberG: round2(n.fiberG),
  };
}

function scaleFromPer100g(per100g: Nutrients, grams: number): Nutrients {
  const factor = grams / 100;
  return {
    kcal: per100g.kcal * factor,
    proteinG: per100g.proteinG * factor,
    carbsG: per100g.carbsG * factor,
    fatG: per100g.fatG * factor,
    fiberG: per100g.fiberG * factor,
  };
}

function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: a.kcal + b.kcal,
    proteinG: a.proteinG + b.proteinG,
    carbsG: a.carbsG + b.carbsG,
    fatG: a.fatG + b.fatG,
    fiberG: a.fiberG + b.fiberG,
  };
}

function hydrateRecipe(raw: RawRecipeRow, foodsMap: Map<string, Food>): Recipe {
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

function hydrateTemplate(
  raw: RawDietTemplateRow,
  foodsMap: Map<string, Food>,
  recipesMap: Map<string, Recipe>,
  bodyWeightKg: number
): DietTemplate {
  let dayTotals = zeroNutrients();

  const meals: DietMeal[] = raw.meals.map((m) => {
    let mealTotals = zeroNutrients();
    const items: DietMealItem[] = m.items.map((item) => {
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

      mealTotals = addNutrients(mealTotals, nutrients);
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

    dayTotals = addNutrients(dayTotals, mealTotals);
    return {
      id: m.id,
      templateId: m.templateId,
      name: m.name,
      suggestedTime: m.suggestedTime,
      notes: m.notes,
      sortOrder: m.sortOrder,
      items,
      totals: roundNutrients(mealTotals),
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
    visible: raw.visible,
    notes: raw.notes,
    meals,
    totals: rounded,
    perKg: {
      kcal: round2(rounded.kcal / w),
      proteinG: round2(rounded.proteinG / w),
      carbsG: round2(rounded.carbsG / w),
      fatG: round2(rounded.fatG / w),
    },
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export class DietService {
  constructor(private readonly repo: DietRepository) {}

  searchFoods(opts?: {
    query?: string;
    category?: string;
    source?: FoodSource;
    limit?: number;
  }): Food[] {
    return this.repo.searchFoods(opts);
  }

  listFoodCategories(): string[] {
    return this.repo.listFoodCategories();
  }

  createFood(input: {
    name: string;
    category?: string;
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
    sodiumMg?: number;
    servingSizeG?: number;
    servingLabel?: string;
    notes?: string;
  }): Food {
    return this.repo.createFood({
      id: makeId('food'),
      name: input.name.trim(),
      category: input.category?.trim() || 'Personalizado',
      source: 'custom',
      tacoId: null,
      kcal: input.kcal,
      proteinG: input.proteinG,
      carbsG: input.carbsG,
      fatG: input.fatG,
      fiberG: input.fiberG ?? 0,
      sodiumMg: input.sodiumMg ?? 0,
      servingSizeG: input.servingSizeG ?? 100,
      servingLabel: input.servingLabel?.trim() || '100g',
      notes: (input.notes ?? '').trim(),
    });
  }

  updateFood(
    id: string,
    patch: Partial<{
      name: string;
      category: string;
      kcal: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      fiberG: number;
      sodiumMg: number;
      servingSizeG: number;
      servingLabel: string;
      notes: string;
    }>
  ): Food {
    const existing = this.repo.getFoodById(id);
    if (!existing) throw notFound('Alimento não encontrado.');
    if (existing.source === 'taco') {
      throw badRequest('Alimentos oficiais da Tabela TACO não podem ser editados. Crie um alimento personalizado.');
    }
    return this.repo.updateFood({
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      category: patch.category !== undefined ? patch.category.trim() : existing.category,
      notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
    });
  }

  deleteFood(id: string): void {
    const existing = this.repo.getFoodById(id);
    if (!existing) throw notFound('Alimento não encontrado.');
    if (existing.source === 'taco') {
      throw badRequest('Alimentos oficiais da Tabela TACO não podem ser excluídos.');
    }
    try {
      this.repo.deleteFood(id);
    } catch {
      throw badRequest('Este alimento está em uso em uma receita ou dieta. Remova-o antes de excluir.');
    }
  }

  listRecipes(): Recipe[] {
    const foodsMap = this.repo.getAllFoodsMap();
    return this.repo.listRawRecipes().map((r) => hydrateRecipe(r, foodsMap));
  }

  getRecipe(id: string): Recipe {
    const raw = this.repo.getRawRecipeById(id);
    if (!raw) throw notFound('Receita não encontrada.');
    return hydrateRecipe(raw, this.repo.getAllFoodsMap());
  }

  createRecipe(input: {
    name: string;
    category?: string;
    servings?: number;
    notes?: string;
    ingredients: Array<{ foodId: string; grams: number }>;
  }): Recipe {
    const foodsMap = this.repo.getAllFoodsMap();
    for (const ing of input.ingredients) {
      if (!foodsMap.has(ing.foodId)) {
        throw badRequest(`Alimento não encontrado: ${ing.foodId}`);
      }
    }
    const saved = this.repo.saveRecipe(
      {
        id: makeId('rec'),
        name: input.name.trim(),
        category: input.category?.trim() || 'Marmita / Receita',
        servings: input.servings ?? 1,
        notes: (input.notes ?? '').trim(),
        ingredients: input.ingredients.map((i) => ({
          id: makeId('ring'),
          foodId: i.foodId,
          grams: i.grams,
        })),
      },
      false
    );
    return hydrateRecipe(saved, foodsMap);
  }

  updateRecipe(
    id: string,
    patch: Partial<{
      name: string;
      category: string;
      servings: number;
      notes: string;
      ingredients: Array<{ foodId: string; grams: number }>;
    }>
  ): Recipe {
    const existing = this.repo.getRawRecipeById(id);
    if (!existing) throw notFound('Receita não encontrada.');
    const foodsMap = this.repo.getAllFoodsMap();
    const ingredients = patch.ingredients
      ? patch.ingredients.map((i) => {
          if (!foodsMap.has(i.foodId)) throw badRequest(`Alimento não encontrado: ${i.foodId}`);
          return { id: makeId('ring'), foodId: i.foodId, grams: i.grams };
        })
      : existing.ingredients;

    const saved = this.repo.saveRecipe(
      {
        id,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        category: patch.category !== undefined ? patch.category.trim() : existing.category,
        servings: patch.servings ?? existing.servings,
        notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        ingredients,
      },
      true
    );
    return hydrateRecipe(saved, foodsMap);
  }

  deleteRecipe(id: string): void {
    const existing = this.repo.getRawRecipeById(id);
    if (!existing) throw notFound('Receita não encontrada.');
    try {
      this.repo.deleteRecipe(id);
    } catch {
      throw badRequest('Esta receita está em uso em uma dieta. Remova-a antes de excluir.');
    }
  }

  getGoals(): NutritionGoals {
    return this.repo.getGoals();
  }

  updateGoals(patch: Partial<NutritionGoals>): NutritionGoals {
    return this.repo.updateGoals(patch);
  }

  listTemplates(): DietTemplate[] {
    const foodsMap = this.repo.getAllFoodsMap();
    const recipesMap = new Map(
      this.repo.listRawRecipes().map((r) => [r.id, hydrateRecipe(r, foodsMap)])
    );
    const goals = this.repo.getGoals();
    return this.repo
      .listRawTemplates()
      .map((t) => hydrateTemplate(t, foodsMap, recipesMap, goals.bodyWeightKg));
  }

  getTemplate(id: string): DietTemplate {
    const raw = this.repo.getRawTemplateById(id);
    if (!raw) throw notFound('Template de dieta não encontrado.');
    const foodsMap = this.repo.getAllFoodsMap();
    const recipesMap = new Map(
      this.repo.listRawRecipes().map((r) => [r.id, hydrateRecipe(r, foodsMap)])
    );
    const goals = this.repo.getGoals();
    return hydrateTemplate(raw, foodsMap, recipesMap, goals.bodyWeightKg);
  }

  createTemplate(input: {
    name: string;
    subtitle?: string;
    goalType?: DietGoalType;
    color?: string;
    visible?: boolean;
    notes?: string;
    meals?: Array<{
      id?: string;
      name: string;
      suggestedTime?: string | null;
      notes?: string;
      sortOrder?: number;
      items?: Array<{
        id?: string;
        itemType: 'food' | 'recipe';
        foodId?: string | null;
        recipeId?: string | null;
        grams?: number;
        servings?: number | null;
        notes?: string;
        sortOrder?: number;
      }>;
    }>;
  }): DietTemplate {
    const now = new Date().toISOString();
    const id = makeId('dt');
    const recipesMap = new Map(this.listRecipes().map((r) => [r.id, r]));

    const meals = this.normalizeMealsInput(id, input.meals ?? [], recipesMap);

    this.repo.saveTemplate(
      {
        id,
        name: input.name.trim(),
        subtitle: (input.subtitle ?? '').trim(),
        goalType: input.goalType ?? 'custom',
        color: input.color || '#e67c00',
        visible: input.visible !== false,
        notes: (input.notes ?? '').trim(),
        createdAt: now,
        updatedAt: now,
        meals,
      },
      false,
      true
    );

    return this.getTemplate(id);
  }

  updateTemplate(
    id: string,
    patch: {
      name?: string;
      subtitle?: string;
      goalType?: DietGoalType;
      color?: string;
      visible?: boolean;
      notes?: string;
      meals?: Array<{
        id?: string;
        name: string;
        suggestedTime?: string | null;
        notes?: string;
        sortOrder?: number;
        items?: Array<{
          id?: string;
          itemType: 'food' | 'recipe';
          foodId?: string | null;
          recipeId?: string | null;
          grams?: number;
          servings?: number | null;
          notes?: string;
          sortOrder?: number;
        }>;
      }>;
    }
  ): DietTemplate {
    const existing = this.repo.getRawTemplateById(id);
    if (!existing) throw notFound('Template de dieta não encontrado.');
    const now = new Date().toISOString();
    const recipesMap = new Map(this.listRecipes().map((r) => [r.id, r]));

    const meals = patch.meals
      ? this.normalizeMealsInput(id, patch.meals, recipesMap)
      : existing.meals;

    this.repo.saveTemplate(
      {
        ...existing,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        subtitle: patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
        goalType: patch.goalType ?? existing.goalType,
        color: patch.color ?? existing.color,
        visible: patch.visible !== undefined ? patch.visible : existing.visible,
        notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        updatedAt: now,
        meals,
      },
      true,
      Boolean(patch.meals)
    );

    return this.getTemplate(id);
  }

  duplicateTemplate(id: string, name?: string): DietTemplate {
    const orig = this.repo.getRawTemplateById(id);
    if (!orig) throw notFound('Template de dieta não encontrado.');
    const now = new Date().toISOString();
    const newId = makeId('dt');

    this.repo.saveTemplate(
      {
        ...orig,
        id: newId,
        name: name?.trim() || `${orig.name} (Cópia)`,
        visible: true,
        createdAt: now,
        updatedAt: now,
        meals: orig.meals.map((m, mIdx) => {
          const newMealId = makeId('dm');
          return {
            ...m,
            id: newMealId,
            templateId: newId,
            sortOrder: mIdx,
            items: m.items.map((i, iIdx) => ({
              ...i,
              id: makeId('dmi'),
              sortOrder: iIdx,
            })),
          };
        }),
      },
      false,
      true
    );

    return this.getTemplate(newId);
  }

  deleteTemplate(id: string): void {
    const ok = this.repo.deleteTemplate(id);
    if (!ok) throw notFound('Template de dieta não encontrado.');
  }

  private normalizeMealsInput(
    templateId: string,
    meals: Array<{
      id?: string;
      name: string;
      suggestedTime?: string | null;
      notes?: string;
      sortOrder?: number;
      items?: Array<{
        id?: string;
        itemType: 'food' | 'recipe';
        foodId?: string | null;
        recipeId?: string | null;
        grams?: number;
        servings?: number | null;
        notes?: string;
        sortOrder?: number;
      }>;
    }>,
    recipesMap: Map<string, Recipe>
  ): RawDietTemplateRow['meals'] {
    return meals.map((m, mIdx) => ({
      id: m.id || makeId('dm'),
      templateId,
      name: m.name.trim(),
      suggestedTime: m.suggestedTime ?? null,
      notes: (m.notes ?? '').trim(),
      sortOrder: m.sortOrder ?? mIdx,
      items: (m.items ?? []).map((i, iIdx) => {
        if (i.itemType === 'food' && !i.foodId) {
          throw badRequest('Item de refeição do tipo alimento precisa informar foodId.');
        }
        if (i.itemType === 'recipe' && !i.recipeId) {
          throw badRequest('Item de refeição do tipo receita precisa informar recipeId.');
        }
        let grams = i.grams ?? 100;
        if (i.itemType === 'recipe' && i.recipeId && i.servings && !i.grams) {
          const rec = recipesMap.get(i.recipeId);
          grams = rec ? Math.max(1, round2((rec.totalGrams / rec.servings) * i.servings)) : 100;
        }
        return {
          id: i.id || makeId('dmi'),
          itemType: i.itemType,
          foodId: i.itemType === 'food' ? (i.foodId ?? null) : null,
          recipeId: i.itemType === 'recipe' ? (i.recipeId ?? null) : null,
          grams,
          servings: i.itemType === 'recipe' ? (i.servings ?? 1) : null,
          notes: (i.notes ?? '').trim(),
          sortOrder: i.sortOrder ?? iIdx,
        };
      }),
    }));
  }
}
