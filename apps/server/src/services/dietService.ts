import type {
  CreateDietTemplateInput,
  CreateFoodInput,
  CreateRecipeInput,
  DietTemplate,
  Food,
  FoodSearchOptions,
  NutritionGoals,
  Recipe,
  UpdateDietTemplateInput,
  UpdateFoodInput,
  UpdateNutritionGoalsInput,
  UpdateRecipeInput,
  UpsertDietMealInput,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId, round2 } from '../http/utils.js';
import type { DietRepository, RawDietTemplateRow } from '../repositories/dietRepo.js';
import { hydrateDietTemplate, hydrateRecipe } from '../utils/nutrition.js';

export class DietService {
  constructor(private readonly repo: DietRepository) {}

  searchFoods(opts?: FoodSearchOptions): Food[] {
    return this.repo.searchFoods(opts);
  }

  listFoodCategories(): string[] {
    return this.repo.listFoodCategories();
  }

  createFood(input: CreateFoodInput): Food {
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

  updateFood(id: string, patch: UpdateFoodInput): Food {
    const existing = this.repo.getFoodById(id);
    if (!existing) throw notFound('Alimento não encontrado.');
    if (existing.source === 'taco') {
      throw badRequest(
        'Alimentos oficiais da Tabela TACO não podem ser editados. Crie um alimento personalizado.'
      );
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
      throw badRequest(
        'Este alimento está em uso em uma receita ou dieta. Remova-o antes de excluir.'
      );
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

  createRecipe(input: CreateRecipeInput): Recipe {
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

  updateRecipe(id: string, patch: UpdateRecipeInput): Recipe {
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

  updateGoals(patch: UpdateNutritionGoalsInput): NutritionGoals {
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
      .map((t) => hydrateDietTemplate(t, foodsMap, recipesMap, goals.bodyWeightKg));
  }

  getTemplate(id: string): DietTemplate {
    const raw = this.repo.getRawTemplateById(id);
    if (!raw) throw notFound('Template de dieta não encontrado.');
    const foodsMap = this.repo.getAllFoodsMap();
    const recipesMap = new Map(
      this.repo.listRawRecipes().map((r) => [r.id, hydrateRecipe(r, foodsMap)])
    );
    const goals = this.repo.getGoals();
    return hydrateDietTemplate(raw, foodsMap, recipesMap, goals.bodyWeightKg);
  }

  createTemplate(input: CreateDietTemplateInput): DietTemplate {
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

  updateTemplate(id: string, patch: UpdateDietTemplateInput): DietTemplate {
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

  /**
   * Normaliza e valida as refeições e itens recebidos na criação/edição de um
   * template de dieta, gerando IDs faltantes e convertendo porções de receita
   * em gramas estimados quando `grams` não é informado.
   */
  private normalizeMealsInput(
    templateId: string,
    meals: UpsertDietMealInput[],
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
