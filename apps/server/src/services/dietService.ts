import type {
  CreateDietFolderInput,
  CreateDietProgressionInput,
  CreateDietTemplateInput,
  CreateFoodInput,
  CreateRecipeInput,
  DietFolder,
  DietTemplate,
  Food,
  FoodSearchOptions,
  NutritionGoals,
  Recipe,
  RestoreDietRevisionInput,
  UpdateDietFolderInput,
  UpdateDietTemplateInput,
  UpdateFoodInput,
  UpdateNutritionGoalsInput,
  UpdateRecipeInput,
  UpsertDietMealInput,
  UpsertDietMealItemInput,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId, round2 } from '../http/utils.js';
import type {
  DietRepository,
  RawDietMealAlternativeRow,
  RawDietMealItemRow,
  RawDietTemplateRow,
} from '../repositories/dietRepo.js';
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

  listFolders(): DietFolder[] {
    return this.repo.listFolders();
  }

  createFolder(input: CreateDietFolderInput): DietFolder {
    return this.repo.createFolder({
      id: makeId('df'),
      name: input.name.trim(),
    });
  }

  updateFolder(id: string, patch: UpdateDietFolderInput): DietFolder {
    const updated = this.repo.updateFolder(id, {
      name: patch.name !== undefined ? patch.name.trim() : undefined,
      sortOrder: patch.sortOrder,
    });
    if (!updated) throw notFound('Pasta de dietas não encontrada.');
    return updated;
  }

  deleteFolder(id: string): void {
    const ok = this.repo.deleteFolder(id);
    if (!ok) throw notFound('Pasta de dietas não encontrada.');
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
    if (input.folderId && !this.repo.getFolderById(input.folderId)) {
      throw badRequest('Pasta de dietas selecionada não existe.');
    }
    const now = new Date().toISOString();
    const id = makeId('dt');
    const recipesMap = new Map(this.listRecipes().map((r) => [r.id, r]));

    const meals = this.normalizeMealsInput(id, input.meals ?? [], recipesMap, new Map());

    this.repo.saveTemplate(
      {
        id,
        name: input.name.trim(),
        subtitle: (input.subtitle ?? '').trim(),
        goalType: input.goalType ?? 'custom',
        color: input.color || '#e67c00',
        active: Boolean(input.active),
        visible: input.visible !== false,
        notes: (input.notes ?? '').trim(),
        currentStageLabel: (input.currentStageLabel ?? '').trim(),
        activeRevisionId: null,
        folderId: input.folderId ?? null,
        createdAt: now,
        updatedAt: now,
        meals,
        revisions: [],
      },
      false,
      true
    );

    return this.getTemplate(id);
  }

  updateTemplate(id: string, patch: UpdateDietTemplateInput): DietTemplate {
    const existing = this.repo.getRawTemplateById(id);
    if (!existing) throw notFound('Template de dieta não encontrado.');
    if (patch.folderId && !this.repo.getFolderById(patch.folderId)) {
      throw badRequest('Pasta de dietas selecionada não existe.');
    }
    const now = new Date().toISOString();
    const recipesMap = new Map(this.listRecipes().map((r) => [r.id, r]));
    const nextFolderId = patch.folderId !== undefined ? patch.folderId : existing.folderId;

    // Troca direta de etapa/camada da dieta sem duplicar entradas na timeline.
    if (
      patch.activeRevisionId &&
      patch.activeRevisionId !== existing.activeRevisionId &&
      !patch.meals
    ) {
      const hydrated = this.getTemplate(id);
      const targetRev = hydrated.revisions.find((r) => r.id === patch.activeRevisionId);
      if (!targetRev) throw notFound('Etapa da dieta não encontrada.');
      const stageMealsInput = this.hydratedMealsToUpsertInput(targetRev.meals);
      const stageMeals = this.normalizeMealsInput(id, stageMealsInput, recipesMap, new Map());

      this.repo.saveTemplate(
        {
          ...existing,
          name: patch.name !== undefined ? patch.name.trim() : existing.name,
          subtitle: patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
          goalType: patch.goalType ?? existing.goalType,
          color: patch.color ?? existing.color,
          active: patch.active !== undefined ? patch.active : existing.active,
          visible: patch.visible !== undefined ? patch.visible : existing.visible,
          notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
          currentStageLabel: targetRev.label,
          activeRevisionId: targetRev.id,
          folderId: nextFolderId,
          updatedAt: now,
          meals: stageMeals,
        },
        true,
        true
      );
      return this.getTemplate(id);
    }

    const existingAltsMap = new Map(existing.meals.map((m) => [m.id, m.alternatives]));
    const meals = patch.meals
      ? this.normalizeMealsInput(id, patch.meals, recipesMap, existingAltsMap)
      : existing.meals;

    this.repo.saveTemplate(
      {
        ...existing,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        subtitle: patch.subtitle !== undefined ? patch.subtitle.trim() : existing.subtitle,
        goalType: patch.goalType ?? existing.goalType,
        color: patch.color ?? existing.color,
        active: patch.active !== undefined ? patch.active : existing.active,
        visible: patch.visible !== undefined ? patch.visible : existing.visible,
        notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        currentStageLabel:
          patch.currentStageLabel !== undefined
            ? patch.currentStageLabel.trim()
            : existing.currentStageLabel,
        activeRevisionId:
          patch.activeRevisionId !== undefined ? patch.activeRevisionId : existing.activeRevisionId,
        folderId: nextFolderId,
        updatedAt: now,
        meals,
      },
      true,
      Boolean(patch.meals)
    );

    const updated = this.getTemplate(id);
    // Mantém o snapshot da etapa ativa sincronizado quando o usuário edita refeições diretamente nela.
    if (patch.meals && updated.activeRevisionId) {
      const hasActiveRev = updated.revisions.some((r) => r.id === updated.activeRevisionId);
      if (hasActiveRev) {
        this.repo.updateRevisionSnapshot(id, updated.activeRevisionId, {
          snapshotJson: JSON.stringify({ meals: updated.meals }),
          totalsKcal: updated.totals.kcal,
          totalsProteinG: updated.totals.proteinG,
          totalsCarbsG: updated.totals.carbsG,
          totalsFatG: updated.totals.fatG,
          totalsFiberG: updated.totals.fiberG,
        });
        return this.getTemplate(id);
      }
    }

    return updated;
  }

  /**
   * Registra uma nova etapa/aporte dentro da mesma dieta, preservando automaticamente
   * o estado anterior na timeline (caso seja a primeira progressão registrada) e
   * salvando a nova fase com snapshot completo e rótulo cronológico.
   */
  createProgression(id: string, input: CreateDietProgressionInput): DietTemplate {
    const existingRaw = this.repo.getRawTemplateById(id);
    if (!existingRaw) throw notFound('Template de dieta não encontrado.');

    const beforeHydrated = this.getTemplate(id);
    let nextVersion =
      existingRaw.revisions.reduce((max, r) => Math.max(max, r.versionNumber), 0) + 1;

    // Na primeira progressão da dieta, guarda automaticamente o estado anterior como Etapa 1.
    if (existingRaw.revisions.length === 0) {
      const baselineLabel =
        input.initialBaselineLabel?.trim() ||
        existingRaw.currentStageLabel.trim() ||
        'Fase inicial (base)';
      this.repo.addRevision({
        id: makeId('drev'),
        templateId: id,
        versionNumber: 1,
        label: baselineLabel,
        notes: 'Snapshot automático salvo antes da primeira progressão.',
        snapshotJson: JSON.stringify({ meals: beforeHydrated.meals }),
        totalsKcal: beforeHydrated.totals.kcal,
        totalsProteinG: beforeHydrated.totals.proteinG,
        totalsCarbsG: beforeHydrated.totals.carbsG,
        totalsFatG: beforeHydrated.totals.fatG,
        totalsFiberG: beforeHydrated.totals.fiberG,
        createdAt: existingRaw.updatedAt || new Date().toISOString(),
      });
      nextVersion = 2;
    }

    const now = new Date().toISOString();
    const recipesMap = new Map(this.listRecipes().map((r) => [r.id, r]));
    const existingAltsMap = new Map(existingRaw.meals.map((m) => [m.id, m.alternatives]));
    const nextMeals = input.meals
      ? this.normalizeMealsInput(id, input.meals, recipesMap, existingAltsMap)
      : existingRaw.meals;

    const newRevId = makeId('drev');
    this.repo.saveTemplate(
      {
        ...existingRaw,
        currentStageLabel: input.label.trim(),
        activeRevisionId: newRevId,
        updatedAt: now,
        meals: nextMeals,
      },
      true,
      Boolean(input.meals)
    );

    const afterHydrated = this.getTemplate(id);
    this.repo.addRevision({
      id: newRevId,
      templateId: id,
      versionNumber: nextVersion,
      label: input.label.trim(),
      notes: (input.notes ?? '').trim(),
      snapshotJson: JSON.stringify({ meals: afterHydrated.meals }),
      totalsKcal: afterHydrated.totals.kcal,
      totalsProteinG: afterHydrated.totals.proteinG,
      totalsCarbsG: afterHydrated.totals.carbsG,
      totalsFatG: afterHydrated.totals.fatG,
      totalsFiberG: afterHydrated.totals.fiberG,
      createdAt: now,
    });

    return this.getTemplate(id);
  }

  /**
   * Converte refeições hidratadas de um snapshot da timeline para payload de gravação.
   */
  private hydratedMealsToUpsertInput(meals: DietTemplate['meals']): UpsertDietMealInput[] {
    return meals.map((m, mIdx) => ({
      name: m.name,
      suggestedTime: m.suggestedTime,
      notes: m.notes,
      sortOrder: mIdx,
      items: m.items.map((i, iIdx) => ({
        itemType: i.itemType,
        foodId: i.foodId,
        recipeId: i.recipeId,
        grams: i.grams,
        servings: i.servings,
        notes: i.notes,
        sortOrder: iIdx,
      })),
      alternatives: (m.alternatives ?? []).map((alt, aIdx) => ({
        name: alt.name,
        notes: alt.notes,
        sortOrder: aIdx,
        items: alt.items.map((ai, aiIdx) => ({
          itemType: ai.itemType,
          foodId: ai.foodId,
          recipeId: ai.recipeId,
          grams: ai.grams,
          servings: ai.servings,
          notes: ai.notes,
          sortOrder: aiIdx,
        })),
      })),
    }));
  }

  /**
   * Restaura as refeições de uma etapa anterior da timeline para o estado atual da
   * dieta, registrando a restauração como uma nova entrada cronológica sem apagar o histórico.
   */
  restoreRevision(
    templateId: string,
    revisionId: string,
    input?: RestoreDietRevisionInput
  ): DietTemplate {
    const current = this.getTemplate(templateId);
    const targetRev = current.revisions.find((r) => r.id === revisionId);
    if (!targetRev) throw notFound('Etapa da timeline não encontrada.');

    const restoredMealsInput: UpsertDietMealInput[] = targetRev.meals.map((m, mIdx) => ({
      name: m.name,
      suggestedTime: m.suggestedTime,
      notes: m.notes,
      sortOrder: mIdx,
      items: m.items.map((i, iIdx) => ({
        itemType: i.itemType,
        foodId: i.foodId,
        recipeId: i.recipeId,
        grams: i.grams,
        servings: i.servings,
        notes: i.notes,
        sortOrder: iIdx,
      })),
      alternatives: (m.alternatives ?? []).map((alt, aIdx) => ({
        name: alt.name,
        notes: alt.notes,
        sortOrder: aIdx,
        items: alt.items.map((ai, aiIdx) => ({
          itemType: ai.itemType,
          foodId: ai.foodId,
          recipeId: ai.recipeId,
          grams: ai.grams,
          servings: ai.servings,
          notes: ai.notes,
          sortOrder: aiIdx,
        })),
      })),
    }));

    return this.createProgression(templateId, {
      label: input?.label?.trim() || `Restaurado: ${targetRev.label}`,
      notes: input?.notes?.trim() || `Restaurado a partir da etapa #${targetRev.versionNumber}.`,
      meals: restoredMealsInput,
    });
  }

  deleteRevision(templateId: string, revisionId: string): DietTemplate {
    if (!this.repo.getRawTemplateById(templateId)) {
      throw notFound('Template de dieta não encontrado.');
    }
    const ok = this.repo.deleteRevision(templateId, revisionId);
    if (!ok) throw notFound('Etapa da timeline não encontrada.');
    return this.getTemplate(templateId);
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
        active: false,
        visible: true,
        currentStageLabel: '',
        activeRevisionId: null,
        createdAt: now,
        updatedAt: now,
        revisions: [],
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
            alternatives: (m.alternatives ?? []).map((alt, aIdx) => {
              const newAltId = makeId('dma');
              return {
                ...alt,
                id: newAltId,
                mealId: newMealId,
                sortOrder: aIdx,
                items: alt.items.map((ai, aiIdx) => ({
                  ...ai,
                  id: makeId('dmai'),
                  sortOrder: aiIdx,
                })),
              };
            }),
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
   * Normaliza e valida uma lista de itens (alimentos ou receitas) para uso tanto
   * na refeição principal quanto em suas opções equivalentes/substitutivas.
   */
  private normalizeMealItems(
    rawItems: UpsertDietMealItemInput[],
    recipesMap: Map<string, Recipe>,
    idPrefix: string
  ): RawDietMealItemRow[] {
    return rawItems.map((i, iIdx) => {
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
        id: i.id || makeId(idPrefix),
        itemType: i.itemType,
        foodId: i.itemType === 'food' ? (i.foodId ?? null) : null,
        recipeId: i.itemType === 'recipe' ? (i.recipeId ?? null) : null,
        grams,
        servings: i.itemType === 'recipe' ? (i.servings ?? 1) : null,
        notes: (i.notes ?? '').trim(),
        sortOrder: i.sortOrder ?? iIdx,
      };
    });
  }

  /**
   * Normaliza e valida as refeições, itens principais e opções equivalentes recebidas
   * na criação/edição de um template de dieta, preservando alternativas existentes
   * quando o payload de uma refeição omite o campo `alternatives`.
   */
  private normalizeMealsInput(
    templateId: string,
    meals: UpsertDietMealInput[],
    recipesMap: Map<string, Recipe>,
    existingAlternativesByMeal: Map<string, RawDietMealAlternativeRow[]>
  ): RawDietTemplateRow['meals'] {
    return meals.map((m, mIdx) => {
      const mealId = m.id || makeId('dm');
      const alternatives: RawDietMealAlternativeRow[] =
        m.alternatives !== undefined
          ? m.alternatives.map((alt, aIdx) => {
              const altId = alt.id || makeId('dma');
              return {
                id: altId,
                mealId,
                name: alt.name.trim(),
                notes: (alt.notes ?? '').trim(),
                sortOrder: alt.sortOrder ?? aIdx,
                items: this.normalizeMealItems(alt.items ?? [], recipesMap, 'dmai'),
              };
            })
          : (existingAlternativesByMeal.get(mealId) ?? []).map((alt, aIdx) => ({
              ...alt,
              mealId,
              sortOrder: aIdx,
            }));

      return {
        id: mealId,
        templateId,
        name: m.name.trim(),
        suggestedTime: m.suggestedTime ?? null,
        notes: (m.notes ?? '').trim(),
        sortOrder: m.sortOrder ?? mIdx,
        items: this.normalizeMealItems(m.items ?? [], recipesMap, 'dmi'),
        alternatives,
      };
    });
  }
}
