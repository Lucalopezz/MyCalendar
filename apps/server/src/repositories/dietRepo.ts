import type {
  DietFolder,
  DietGoalType,
  Food,
  FoodSearchOptions,
  FoodSource,
  NutritionGoals,
  UpdateDietFolderInput,
  UpdateNutritionGoalsInput,
} from '@meu-espaco/shared';
import type { Db } from '../db/index.js';
import { withTransaction } from '../db/index.js';
import { buildFtsPrefixQuery } from '../utils/fts.js';

export interface CreateDietFolderRepoInput {
  id: string;
  name: string;
}

export interface RawRecipeIngredientRow {
  id: string;
  foodId: string;
  grams: number;
}

export interface RawRecipeRow {
  id: string;
  name: string;
  category: string;
  servings: number;
  notes: string;
  ingredients: RawRecipeIngredientRow[];
}

export interface RawDietMealItemRow {
  id: string;
  itemType: 'food' | 'recipe';
  foodId: string | null;
  recipeId: string | null;
  grams: number;
  servings: number | null;
  notes: string;
  sortOrder: number;
}

export interface RawDietMealAlternativeRow {
  id: string;
  mealId: string;
  name: string;
  notes: string;
  sortOrder: number;
  items: RawDietMealItemRow[];
}

export interface RawDietMealRow {
  id: string;
  templateId: string;
  name: string;
  suggestedTime: string | null;
  notes: string;
  sortOrder: number;
  items: RawDietMealItemRow[];
  alternatives: RawDietMealAlternativeRow[];
}

export interface RawDietTemplateRevisionRow {
  id: string;
  templateId: string;
  versionNumber: number;
  label: string;
  notes: string;
  snapshotJson: string;
  totalsKcal: number;
  totalsProteinG: number;
  totalsCarbsG: number;
  totalsFatG: number;
  totalsFiberG: number;
  createdAt: string;
}

export interface RawDietTemplateRow {
  id: string;
  name: string;
  subtitle: string;
  goalType: DietGoalType;
  color: string;
  active: boolean;
  visible: boolean;
  notes: string;
  currentStageLabel: string;
  activeRevisionId: string | null;
  folderId: string | null;
  createdAt: string;
  updatedAt: string;
  meals: RawDietMealRow[];
  revisions: RawDietTemplateRevisionRow[];
}

type FoodDbRow = {
  id: string;
  name: string;
  category: string;
  source: string;
  taco_id: number | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number;
  serving_size_g: number;
  serving_label: string;
  notes: string;
};

/**
 * Converte uma linha crua da tabela `foods` (snake_case do SQLite) para o objeto
 * de domínio `Food` (camelCase), garantindo coerção numérica segura.
 */
function mapFoodRow(r: FoodDbRow): Food {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    source: r.source as FoodSource,
    tacoId: r.taco_id === null ? null : Number(r.taco_id),
    kcal: Number(r.kcal),
    proteinG: Number(r.protein_g),
    carbsG: Number(r.carbs_g),
    fatG: Number(r.fat_g),
    fiberG: Number(r.fiber_g),
    sodiumMg: Number(r.sodium_mg),
    servingSizeG: Number(r.serving_size_g),
    servingLabel: r.serving_label,
    notes: r.notes,
  };
}

export class DietRepository {
  constructor(private readonly db: Db) {}

  searchFoods(opts?: FoodSearchOptions): Food[] {
    const limit = Math.min(200, Math.max(1, opts?.limit ?? 60));
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (opts?.category) {
      where.push('f.category = ?');
      params.push(opts.category);
    }
    if (opts?.source) {
      where.push('f.source = ?');
      params.push(opts.source);
    }

    const ftsQuery = opts?.query ? buildFtsPrefixQuery(opts.query) : null;

    if (ftsQuery) {
      const extraWhere = where.length ? `AND ${where.join(' AND ')}` : '';
      const sql = `
        SELECT f.*
        FROM foods_fts fts
        JOIN foods f ON f.id = fts.food_id
        WHERE foods_fts MATCH ? ${extraWhere}
        ORDER BY CASE WHEN f.source = 'custom' THEN 0 ELSE 1 END, bm25(foods_fts), LENGTH(f.name) ASC
        LIMIT ?
      `;
      const rows = this.db.prepare(sql).all(ftsQuery, ...params, limit) as FoodDbRow[];
      return rows.map(mapFoodRow);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sql = `
      SELECT f.*
      FROM foods f
      ${whereClause}
      ORDER BY CASE WHEN f.source = 'custom' THEN 0 ELSE 1 END, f.name ASC
      LIMIT ?
    `;
    const rows = this.db.prepare(sql).all(...params, limit) as FoodDbRow[];
    return rows.map(mapFoodRow);
  }

  listFoodCategories(): string[] {
    const rows = this.db
      .prepare('SELECT DISTINCT category FROM foods ORDER BY category ASC')
      .all() as Array<{ category: string }>;
    return rows.map((r) => r.category);
  }

  getAllFoodsMap(): Map<string, Food> {
    const rows = this.db.prepare('SELECT * FROM foods').all() as FoodDbRow[];
    return new Map(rows.map((r) => [r.id, mapFoodRow(r)]));
  }

  getFoodById(id: string): Food | null {
    const row = this.db.prepare('SELECT * FROM foods WHERE id = ?').get(id) as
      | FoodDbRow
      | undefined;
    return row ? mapFoodRow(row) : null;
  }

  createFood(food: Food): Food {
    this.db
      .prepare(
        `INSERT INTO foods
         (id, name, category, source, taco_id, kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, serving_size_g, serving_label, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        food.id,
        food.name,
        food.category,
        food.source,
        food.tacoId,
        food.kcal,
        food.proteinG,
        food.carbsG,
        food.fatG,
        food.fiberG,
        food.sodiumMg,
        food.servingSizeG,
        food.servingLabel,
        food.notes
      );
    return this.getFoodById(food.id)!;
  }

  updateFood(food: Food): Food {
    this.db
      .prepare(
        `UPDATE foods
         SET name = ?, category = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fiber_g = ?, sodium_mg = ?, serving_size_g = ?, serving_label = ?, notes = ?
         WHERE id = ?`
      )
      .run(
        food.name,
        food.category,
        food.kcal,
        food.proteinG,
        food.carbsG,
        food.fatG,
        food.fiberG,
        food.sodiumMg,
        food.servingSizeG,
        food.servingLabel,
        food.notes,
        food.id
      );
    return this.getFoodById(food.id)!;
  }

  deleteFood(id: string): boolean {
    const info = this.db.prepare('DELETE FROM foods WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  listRawRecipes(): RawRecipeRow[] {
    const recRows = this.db.prepare('SELECT * FROM recipes ORDER BY name ASC').all() as Array<{
      id: string;
      name: string;
      category: string;
      servings: number;
      notes: string;
    }>;
    const ingRows = this.db
      .prepare('SELECT * FROM recipe_ingredients ORDER BY id ASC')
      .all() as Array<{ id: string; recipe_id: string; food_id: string; grams: number }>;

    const ingMap = new Map<string, RawRecipeRow['ingredients']>();
    for (const i of ingRows) {
      const list = ingMap.get(i.recipe_id) ?? [];
      list.push({ id: i.id, foodId: i.food_id, grams: Number(i.grams) });
      ingMap.set(i.recipe_id, list);
    }

    return recRows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      servings: Number(r.servings),
      notes: r.notes,
      ingredients: ingMap.get(r.id) ?? [],
    }));
  }

  getRawRecipeById(id: string): RawRecipeRow | null {
    return this.listRawRecipes().find((r) => r.id === id) ?? null;
  }

  saveRecipe(recipe: RawRecipeRow, isUpdate: boolean): RawRecipeRow {
    withTransaction(this.db, () => {
      if (isUpdate) {
        this.db
          .prepare('UPDATE recipes SET name = ?, category = ?, servings = ?, notes = ? WHERE id = ?')
          .run(recipe.name, recipe.category, recipe.servings, recipe.notes, recipe.id);
        this.db.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').run(recipe.id);
      } else {
        this.db
          .prepare('INSERT INTO recipes (id, name, category, servings, notes) VALUES (?, ?, ?, ?, ?)')
          .run(recipe.id, recipe.name, recipe.category, recipe.servings, recipe.notes);
      }

      const ins = this.db.prepare(
        'INSERT INTO recipe_ingredients (id, recipe_id, food_id, grams) VALUES (?, ?, ?, ?)'
      );
      for (const ing of recipe.ingredients) {
        ins.run(ing.id, recipe.id, ing.foodId, ing.grams);
      }
    });
    return this.getRawRecipeById(recipe.id)!;
  }

  deleteRecipe(id: string): boolean {
    const info = this.db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  getGoals(): NutritionGoals {
    const row = this.db.prepare('SELECT * FROM nutrition_goals WHERE id = 1').get() as {
      body_weight_kg: number;
      target_kcal: number;
      protein_per_kg: number;
      carbs_per_kg: number;
      fat_per_kg: number;
      fiber_g: number;
    };
    const w = Number(row.body_weight_kg);
    return {
      bodyWeightKg: w,
      targetKcal: Number(row.target_kcal),
      proteinPerKg: Number(row.protein_per_kg),
      carbsPerKg: Number(row.carbs_per_kg),
      fatPerKg: Number(row.fat_per_kg),
      fiberG: Number(row.fiber_g),
      targetProteinG: Math.round(w * Number(row.protein_per_kg)),
      targetCarbsG: Math.round(w * Number(row.carbs_per_kg)),
      targetFatG: Math.round(w * Number(row.fat_per_kg)),
    };
  }

  updateGoals(patch: UpdateNutritionGoalsInput): NutritionGoals {
    const cur = this.getGoals();
    const merged = { ...cur, ...patch };
    this.db
      .prepare(
        `UPDATE nutrition_goals
         SET body_weight_kg = ?, target_kcal = ?, protein_per_kg = ?, carbs_per_kg = ?, fat_per_kg = ?, fiber_g = ?
         WHERE id = 1`
      )
      .run(
        merged.bodyWeightKg,
        merged.targetKcal,
        merged.proteinPerKg,
        merged.carbsPerKg,
        merged.fatPerKg,
        merged.fiberG
      );
    return this.getGoals();
  }

  listFolders(): DietFolder[] {
    const rows = this.db
      .prepare('SELECT * FROM diet_folders ORDER BY sort_order ASC, LOWER(name) ASC, created_at ASC')
      .all() as Array<{
      id: string;
      name: string;
      sort_order: number;
      created_at: string;
      updated_at: string;
    }>;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      sortOrder: Number(r.sort_order),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  getFolderById(id: string): DietFolder | null {
    const r = this.db.prepare('SELECT * FROM diet_folders WHERE id = ?').get(id) as
      | {
          id: string;
          name: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      sortOrder: Number(r.sort_order),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  createFolder(input: CreateDietFolderRepoInput): DietFolder {
    const now = new Date().toISOString();
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM diet_folders')
      .get() as { m: number };
    this.db
      .prepare(
        'INSERT INTO diet_folders (id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(input.id, input.name, Number(maxRow.m) + 1, now, now);
    return this.getFolderById(input.id)!;
  }

  updateFolder(id: string, patch: UpdateDietFolderInput): DietFolder | null {
    const cur = this.getFolderById(id);
    if (!cur) return null;
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE diet_folders SET name = ?, sort_order = ?, updated_at = ? WHERE id = ?')
      .run(
        patch.name !== undefined ? patch.name : cur.name,
        patch.sortOrder !== undefined ? patch.sortOrder : cur.sortOrder,
        now,
        id
      );
    return this.getFolderById(id);
  }

  /**
   * Remove uma pasta de dietas mantendo todas as dietas existentes na raiz (`folder_id = NULL`).
   */
  deleteFolder(id: string): boolean {
    let deleted = false;
    withTransaction(this.db, () => {
      this.db.prepare('UPDATE diet_templates SET folder_id = NULL WHERE folder_id = ?').run(id);
      const info = this.db.prepare('DELETE FROM diet_folders WHERE id = ?').run(id);
      deleted = Number(info.changes) > 0;
    });
    return deleted;
  }

  listRawTemplates(): RawDietTemplateRow[] {
    const tplRows = this.db
      .prepare('SELECT * FROM diet_templates ORDER BY active DESC, created_at ASC')
      .all() as Array<{
      id: string;
      name: string;
      subtitle: string;
      goal_type: string;
      color: string;
      active: number;
      visible: number;
      notes: string;
      current_stage_label: string;
      active_revision_id: string | null;
      folder_id: string | null;
      created_at: string;
      updated_at: string;
    }>;

    const mealRows = this.db
      .prepare('SELECT * FROM diet_meals ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      template_id: string;
      name: string;
      suggested_time: string | null;
      notes: string;
      sort_order: number;
    }>;

    const itemRows = this.db
      .prepare('SELECT * FROM diet_meal_items ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      meal_id: string;
      item_type: string;
      food_id: string | null;
      recipe_id: string | null;
      grams: number;
      servings: number | null;
      notes: string;
      sort_order: number;
    }>;

    const altRows = this.db
      .prepare('SELECT * FROM diet_meal_alternatives ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      meal_id: string;
      name: string;
      notes: string;
      sort_order: number;
    }>;

    const altItemRows = this.db
      .prepare('SELECT * FROM diet_meal_alternative_items ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      alternative_id: string;
      item_type: string;
      food_id: string | null;
      recipe_id: string | null;
      grams: number;
      servings: number | null;
      notes: string;
      sort_order: number;
    }>;

    const revRows = this.db
      .prepare('SELECT * FROM diet_template_revisions ORDER BY version_number ASC, created_at ASC')
      .all() as Array<{
      id: string;
      template_id: string;
      version_number: number;
      label: string;
      notes: string;
      snapshot_json: string;
      totals_kcal: number;
      totals_protein_g: number;
      totals_carbs_g: number;
      totals_fat_g: number;
      totals_fiber_g: number;
      created_at: string;
    }>;

    const itemsByAlt = new Map<string, RawDietMealItemRow[]>();
    for (const ai of altItemRows) {
      const list = itemsByAlt.get(ai.alternative_id) ?? [];
      list.push({
        id: ai.id,
        itemType: ai.item_type as 'food' | 'recipe',
        foodId: ai.food_id,
        recipeId: ai.recipe_id,
        grams: Number(ai.grams),
        servings: ai.servings === null ? null : Number(ai.servings),
        notes: ai.notes,
        sortOrder: Number(ai.sort_order),
      });
      itemsByAlt.set(ai.alternative_id, list);
    }

    const altsByMeal = new Map<string, RawDietMealAlternativeRow[]>();
    for (const a of altRows) {
      const list = altsByMeal.get(a.meal_id) ?? [];
      list.push({
        id: a.id,
        mealId: a.meal_id,
        name: a.name,
        notes: a.notes,
        sortOrder: Number(a.sort_order),
        items: itemsByAlt.get(a.id) ?? [],
      });
      altsByMeal.set(a.meal_id, list);
    }

    const itemsByMeal = new Map<string, RawDietMealItemRow[]>();
    for (const i of itemRows) {
      const list = itemsByMeal.get(i.meal_id) ?? [];
      list.push({
        id: i.id,
        itemType: i.item_type as 'food' | 'recipe',
        foodId: i.food_id,
        recipeId: i.recipe_id,
        grams: Number(i.grams),
        servings: i.servings === null ? null : Number(i.servings),
        notes: i.notes,
        sortOrder: Number(i.sort_order),
      });
      itemsByMeal.set(i.meal_id, list);
    }

    const mealsByTpl = new Map<string, RawDietMealRow[]>();
    for (const m of mealRows) {
      const list = mealsByTpl.get(m.template_id) ?? [];
      list.push({
        id: m.id,
        templateId: m.template_id,
        name: m.name,
        suggestedTime: m.suggested_time,
        notes: m.notes,
        sortOrder: Number(m.sort_order),
        items: itemsByMeal.get(m.id) ?? [],
        alternatives: altsByMeal.get(m.id) ?? [],
      });
      mealsByTpl.set(m.template_id, list);
    }

    const revsByTpl = new Map<string, RawDietTemplateRevisionRow[]>();
    for (const r of revRows) {
      const list = revsByTpl.get(r.template_id) ?? [];
      list.push({
        id: r.id,
        templateId: r.template_id,
        versionNumber: Number(r.version_number),
        label: r.label,
        notes: r.notes,
        snapshotJson: r.snapshot_json,
        totalsKcal: Number(r.totals_kcal),
        totalsProteinG: Number(r.totals_protein_g),
        totalsCarbsG: Number(r.totals_carbs_g),
        totalsFatG: Number(r.totals_fat_g),
        totalsFiberG: Number(r.totals_fiber_g),
        createdAt: r.created_at,
      });
      revsByTpl.set(r.template_id, list);
    }

    return tplRows.map((t) => ({
      id: t.id,
      name: t.name,
      subtitle: t.subtitle,
      goalType: t.goal_type as DietGoalType,
      color: t.color,
      active: Boolean(t.active),
      visible: Boolean(t.visible),
      notes: t.notes,
      currentStageLabel: t.current_stage_label ?? '',
      activeRevisionId: t.active_revision_id ?? null,
      folderId: t.folder_id ?? null,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      meals: mealsByTpl.get(t.id) ?? [],
      revisions: revsByTpl.get(t.id) ?? [],
    }));
  }

  getRawTemplateById(id: string): RawDietTemplateRow | null {
    return this.listRawTemplates().find((t) => t.id === id) ?? null;
  }

  saveTemplate(tpl: RawDietTemplateRow, isUpdate: boolean, replaceMeals: boolean): RawDietTemplateRow {
    withTransaction(this.db, () => {
      if (tpl.active) {
        this.db.prepare('UPDATE diet_templates SET active = 0 WHERE id != ?').run(tpl.id);
      }

      if (isUpdate) {
        this.db
          .prepare(
            `UPDATE diet_templates
             SET name = ?, subtitle = ?, goal_type = ?, color = ?, active = ?, visible = ?, notes = ?, current_stage_label = ?, active_revision_id = ?, folder_id = ?, updated_at = ?
             WHERE id = ?`
          )
          .run(
            tpl.name,
            tpl.subtitle,
            tpl.goalType,
            tpl.color,
            tpl.active ? 1 : 0,
            tpl.visible ? 1 : 0,
            tpl.notes,
            tpl.currentStageLabel,
            tpl.activeRevisionId,
            tpl.folderId ?? null,
            tpl.updatedAt,
            tpl.id
          );
      } else {
        this.db
          .prepare(
            `INSERT INTO diet_templates
             (id, name, subtitle, goal_type, color, active, visible, notes, current_stage_label, active_revision_id, folder_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            tpl.id,
            tpl.name,
            tpl.subtitle,
            tpl.goalType,
            tpl.color,
            tpl.active ? 1 : 0,
            tpl.visible ? 1 : 0,
            tpl.notes,
            tpl.currentStageLabel,
            tpl.activeRevisionId,
            tpl.folderId ?? null,
            tpl.createdAt,
            tpl.updatedAt
          );
      }

      if (replaceMeals) {
        this.db.prepare('DELETE FROM diet_meals WHERE template_id = ?').run(tpl.id);
        const insMeal = this.db.prepare(
          `INSERT INTO diet_meals (id, template_id, name, suggested_time, notes, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        const insItem = this.db.prepare(
          `INSERT INTO diet_meal_items
           (id, meal_id, item_type, food_id, recipe_id, grams, servings, notes, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const insAlt = this.db.prepare(
          `INSERT INTO diet_meal_alternatives (id, meal_id, name, notes, sort_order)
           VALUES (?, ?, ?, ?, ?)`
        );
        const insAltItem = this.db.prepare(
          `INSERT INTO diet_meal_alternative_items
           (id, alternative_id, item_type, food_id, recipe_id, grams, servings, notes, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );

        tpl.meals.forEach((m, mIdx) => {
          insMeal.run(m.id, tpl.id, m.name, m.suggestedTime, m.notes, mIdx);
          m.items.forEach((i, iIdx) => {
            insItem.run(
              i.id,
              m.id,
              i.itemType,
              i.foodId,
              i.recipeId,
              i.grams,
              i.servings,
              i.notes,
              iIdx
            );
          });
          m.alternatives.forEach((alt, aIdx) => {
            insAlt.run(alt.id, m.id, alt.name, alt.notes, aIdx);
            alt.items.forEach((ai, aiIdx) => {
              insAltItem.run(
                ai.id,
                alt.id,
                ai.itemType,
                ai.foodId,
                ai.recipeId,
                ai.grams,
                ai.servings,
                ai.notes,
                aiIdx
              );
            });
          });
        });
      }
    });
    return this.getRawTemplateById(tpl.id)!;
  }

  addRevision(revision: RawDietTemplateRevisionRow): void {
    this.db
      .prepare(
        `INSERT INTO diet_template_revisions
         (id, template_id, version_number, label, notes, snapshot_json, totals_kcal, totals_protein_g, totals_carbs_g, totals_fat_g, totals_fiber_g, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        revision.id,
        revision.templateId,
        revision.versionNumber,
        revision.label,
        revision.notes,
        revision.snapshotJson,
        revision.totalsKcal,
        revision.totalsProteinG,
        revision.totalsCarbsG,
        revision.totalsFatG,
        revision.totalsFiberG,
        revision.createdAt
      );
  }

  updateRevisionSnapshot(
    templateId: string,
    revisionId: string,
    snapshot: {
      snapshotJson: string;
      totalsKcal: number;
      totalsProteinG: number;
      totalsCarbsG: number;
      totalsFatG: number;
      totalsFiberG: number;
    }
  ): void {
    this.db
      .prepare(
        `UPDATE diet_template_revisions
         SET snapshot_json = ?, totals_kcal = ?, totals_protein_g = ?, totals_carbs_g = ?, totals_fat_g = ?, totals_fiber_g = ?
         WHERE id = ? AND template_id = ?`
      )
      .run(
        snapshot.snapshotJson,
        snapshot.totalsKcal,
        snapshot.totalsProteinG,
        snapshot.totalsCarbsG,
        snapshot.totalsFatG,
        snapshot.totalsFiberG,
        revisionId,
        templateId
      );
  }

  deleteRevision(templateId: string, revisionId: string): boolean {
    let deleted = false;
    withTransaction(this.db, () => {
      this.db
        .prepare(
          'UPDATE diet_templates SET active_revision_id = NULL WHERE id = ? AND active_revision_id = ?'
        )
        .run(templateId, revisionId);
      const info = this.db
        .prepare('DELETE FROM diet_template_revisions WHERE id = ? AND template_id = ?')
        .run(revisionId, templateId);
      deleted = Number(info.changes) > 0;
    });
    return deleted;
  }

  deleteTemplate(id: string): boolean {
    let deleted = false;
    withTransaction(this.db, () => {
      this.db
        .prepare('UPDATE routines SET default_diet_template_id = NULL WHERE default_diet_template_id = ?')
        .run(id);
      this.db
        .prepare('UPDATE week_plan SET diet_template_id = NULL WHERE diet_template_id = ?')
        .run(id);
      const info = this.db.prepare('DELETE FROM diet_templates WHERE id = ?').run(id);
      deleted = Number(info.changes) > 0;
    });
    return deleted;
  }
}
