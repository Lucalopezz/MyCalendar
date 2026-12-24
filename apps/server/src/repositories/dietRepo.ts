import type {
  DietGoalType,
  Food,
  FoodSource,
  NutritionGoals,
} from '@meu-espaco/shared';
import type { Db } from '../db/index.js';
import { withTransaction } from '../db/index.js';

export interface RawRecipeRow {
  id: string;
  name: string;
  category: string;
  servings: number;
  notes: string;
  ingredients: Array<{
    id: string;
    foodId: string;
    grams: number;
  }>;
}

export interface RawDietTemplateRow {
  id: string;
  name: string;
  subtitle: string;
  goalType: DietGoalType;
  color: string;
  visible: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
  meals: Array<{
    id: string;
    templateId: string;
    name: string;
    suggestedTime: string | null;
    notes: string;
    sortOrder: number;
    items: Array<{
      id: string;
      itemType: 'food' | 'recipe';
      foodId: string | null;
      recipeId: string | null;
      grams: number;
      servings: number | null;
      notes: string;
      sortOrder: number;
    }>;
  }>;
}

function mapFoodRow(r: {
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
}): Food {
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

function buildFtsQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .replace(/["'*():^]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 1);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

export class DietRepository {
  constructor(private readonly db: Db) {}

  searchFoods(opts?: {
    query?: string;
    category?: string;
    source?: FoodSource;
    limit?: number;
  }): Food[] {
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

    const ftsQuery = opts?.query ? buildFtsQuery(opts.query) : null;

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
      const rows = this.db.prepare(sql).all(ftsQuery, ...params, limit) as Array<Parameters<typeof mapFoodRow>[0]>;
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
    const rows = this.db.prepare(sql).all(...params, limit) as Array<Parameters<typeof mapFoodRow>[0]>;
    return rows.map(mapFoodRow);
  }

  listFoodCategories(): string[] {
    const rows = this.db
      .prepare('SELECT DISTINCT category FROM foods ORDER BY category ASC')
      .all() as Array<{ category: string }>;
    return rows.map((r) => r.category);
  }

  getAllFoodsMap(): Map<string, Food> {
    const rows = this.db.prepare('SELECT * FROM foods').all() as Array<Parameters<typeof mapFoodRow>[0]>;
    return new Map(rows.map((r) => [r.id, mapFoodRow(r)]));
  }

  getFoodById(id: string): Food | null {
    const row = this.db.prepare('SELECT * FROM foods WHERE id = ?').get(id) as
      | Parameters<typeof mapFoodRow>[0]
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

  updateGoals(patch: Partial<NutritionGoals>): NutritionGoals {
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

  listRawTemplates(): RawDietTemplateRow[] {
    const tplRows = this.db
      .prepare('SELECT * FROM diet_templates ORDER BY created_at ASC')
      .all() as Array<{
      id: string;
      name: string;
      subtitle: string;
      goal_type: string;
      color: string;
      visible: number;
      notes: string;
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

    const itemsByMeal = new Map<string, RawDietTemplateRow['meals'][number]['items']>();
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

    const mealsByTpl = new Map<string, RawDietTemplateRow['meals']>();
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
      });
      mealsByTpl.set(m.template_id, list);
    }

    return tplRows.map((t) => ({
      id: t.id,
      name: t.name,
      subtitle: t.subtitle,
      goalType: t.goal_type as DietGoalType,
      color: t.color,
      visible: Boolean(t.visible),
      notes: t.notes,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      meals: mealsByTpl.get(t.id) ?? [],
    }));
  }

  getRawTemplateById(id: string): RawDietTemplateRow | null {
    return this.listRawTemplates().find((t) => t.id === id) ?? null;
  }

  saveTemplate(tpl: RawDietTemplateRow, isUpdate: boolean, replaceMeals: boolean): RawDietTemplateRow {
    withTransaction(this.db, () => {
      if (isUpdate) {
        this.db
          .prepare(
            `UPDATE diet_templates
             SET name = ?, subtitle = ?, goal_type = ?, color = ?, visible = ?, notes = ?, updated_at = ?
             WHERE id = ?`
          )
          .run(
            tpl.name,
            tpl.subtitle,
            tpl.goalType,
            tpl.color,
            tpl.visible ? 1 : 0,
            tpl.notes,
            tpl.updatedAt,
            tpl.id
          );
      } else {
        this.db
          .prepare(
            `INSERT INTO diet_templates
             (id, name, subtitle, goal_type, color, visible, notes, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            tpl.id,
            tpl.name,
            tpl.subtitle,
            tpl.goalType,
            tpl.color,
            tpl.visible ? 1 : 0,
            tpl.notes,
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
        });
      }
    });
    return this.getRawTemplateById(tpl.id)!;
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
