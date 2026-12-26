import fs from 'node:fs';
import type { Db } from './connection.js';
import { withTransaction } from './connection.js';

interface TacoRow {
  tacoId: number;
  name: string;
  category: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sodiumMg: number;
}

interface MealSeed {
  id: string;
  name: string;
  suggestedTime: string | null;
  notes: string;
  items: Array<{ foodId: string; grams: number; notes?: string }>;
}

interface DietTemplateSeed {
  id: string;
  name: string;
  subtitle: string;
  goalType: 'cutting' | 'reverse' | 'maintenance' | 'bulking' | 'custom';
  color: string;
  notes: string;
  meals: MealSeed[];
}

/**
 * Popula a tabela de alimentos com os 597 itens oficiais da Tabela TACO (4ª Ed.),
 * alimentos complementares comuns com fonte TBCA/rótulo oficial e 1 modelo inicial
 * genérico de dieta cutting para quem inicia uma instância nova.
 */
export function seedDiet(db: Db, tacoDataPath: string, forceReset = false): boolean {
  const existingFoods = db.prepare('SELECT COUNT(*) as c FROM foods').get() as { c: number };
  if (!forceReset && Number(existingFoods.c) > 0) return false;

  const tacoItems: TacoRow[] = fs.existsSync(tacoDataPath)
    ? (JSON.parse(fs.readFileSync(tacoDataPath, 'utf8')) as TacoRow[])
    : [];

  const now = new Date().toISOString();

  withTransaction(db, () => {
    if (forceReset) {
      db.prepare('UPDATE routines SET default_diet_template_id = NULL').run();
      db.prepare('UPDATE week_plan SET diet_template_id = NULL').run();
      db.prepare('DELETE FROM diet_meal_items').run();
      db.prepare('DELETE FROM diet_meals').run();
      db.prepare('DELETE FROM diet_templates').run();
      db.prepare('DELETE FROM recipe_ingredients').run();
      db.prepare('DELETE FROM recipes').run();
      db.prepare('DELETE FROM foods').run();
    }

    const insFood = db.prepare(
      `INSERT OR REPLACE INTO foods
       (id, name, category, source, taco_id, kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, serving_size_g, serving_label, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // 1. Tabela TACO 4ª Edição (NEPA/UNICAMP) — 597 alimentos oficiais
    for (const item of tacoItems) {
      insFood.run(
        `taco_${item.tacoId}`,
        item.name,
        item.category,
        'taco',
        item.tacoId,
        item.kcal,
        item.proteinG,
        item.carbsG,
        item.fatG,
        item.fiberG,
        item.sodiumMg,
        100,
        '100g',
        'Fonte: Tabela TACO 4ª Ed. (NEPA/UNICAMP)'
      );
    }

    // 2. Alimentos complementares usuais com fonte oficial TBCA (USP/FCF) e rótulo
    insFood.run(
      'food_ovo_mexido_tbca',
      'Ovo de galinha, inteiro, mexido (sem óleo)',
      'Ovos e derivados',
      'custom',
      null,
      146,
      12.2,
      2.3,
      9.77,
      0,
      140,
      50,
      '1 ovo (~50g)',
      'Fonte: TBCA (USP/FCF) — Ovo de galinha mexido sem óleo e sem sal'
    );
    insFood.run(
      'food_pao_forma_trad_tbca',
      'Pão de forma tradicional (farinha de trigo refinada)',
      'Cereais e derivados',
      'custom',
      null,
      256,
      10.1,
      49.6,
      2.49,
      2.63,
      450,
      50,
      '2 fatias (50g)',
      'Fonte: TBCA (USP/FCF) — Registro BRC0003A'
    );
    insFood.run(
      'food_requeijao_light',
      'Requeijão cremoso light',
      'Leite e derivados',
      'custom',
      null,
      180,
      8.5,
      3.5,
      14.5,
      0,
      420,
      20,
      '1 colher (20g)',
      'Fonte: TBCA (USP/FCF) — Registro BRC0040N (Requeijão light, Brasil)'
    );
    insFood.run(
      'food_tapioca_goma',
      'Goma de tapioca hidratada (sem manteiga)',
      'Cereais e derivados',
      'custom',
      null,
      289,
      0.36,
      71.9,
      0,
      0.2,
      1.31,
      50,
      '50g',
      'Fonte: TBCA (USP/FCF) — Registro BRC0906B (Tapioca sem manteiga/recheio)'
    );
    insFood.run(
      'food_pasta_amendoim',
      'Pasta de amendoim integral',
      'Gorduras boas',
      'custom',
      null,
      615,
      26.5,
      21.6,
      48.4,
      6.5,
      5,
      20,
      '1 porção (20g)',
      'Fonte: TBCA (USP/FCF) — Registro BRC0290T (Pasta de amendoim integral)'
    );
    insFood.run(
      'food_whey_conc',
      'Whey Protein Concentrado 80%',
      'Suplementos',
      'custom',
      null,
      407,
      76.7,
      10.0,
      6.7,
      0,
      180,
      30,
      '1 dose (30g)',
      'Fonte: Rótulo oficial de fabricante — Whey Protein Concentrado 80% padrão'
    );

    const OVO = 'food_ovo_mexido_tbca';
    const PAO_FORMA = 'food_pao_forma_trad_tbca';
    const REQUEIJAO_LIGHT = 'food_requeijao_light';
    const ARROZ = 'taco_3'; // TACO #3 — Arroz, tipo 1, cozido
    const FEIJAO = 'taco_561'; // TACO #561 — Feijão, carioca, cozido
    const FRANGO = 'taco_410'; // TACO #410 — Frango, peito, sem pele, grelhado
    const IOGURTE = 'taco_449'; // TACO #449 — Iogurte, natural, desnatado
    const WHEY = 'food_whey_conc';
    const AVEIA = 'taco_7'; // TACO #7 — Aveia, flocos, crua
    const BANANA = 'taco_179'; // TACO #179 — Banana, nanica, crua
    const MACA = 'taco_222'; // TACO #222 — Maçã, Fuji, com casca, crua

    const STARTER_DIET: DietTemplateSeed = {
      id: 'dt_cutting_base',
      name: 'Dieta Cutting Base (Exemplo)',
      subtitle: 'Modelo inicial de referência (4 refeições) — ajuste quantidades ou crie progressões',
      goalType: 'cutting',
      color: '#e67c00',
      notes: 'Modelo de exemplo com alimentos TACO/TBCA. Vegetais e salada à vontade no almoço e jantar.',
      meals: [
        {
          id: 'dm_base_r1',
          name: 'Café da manhã',
          suggestedTime: '07:30',
          notes: 'Ovos mexidos + pão de forma + requeijão light',
          items: [
            { foodId: OVO, grams: 150, notes: '3 ovos inteiros mexidos' },
            { foodId: PAO_FORMA, grams: 50, notes: '2 fatias de pão de forma' },
            { foodId: REQUEIJAO_LIGHT, grams: 20 },
          ],
        },
        {
          id: 'dm_base_r2',
          name: 'Almoço',
          suggestedTime: '12:00',
          notes: 'Salada e vegetais à vontade',
          items: [
            { foodId: ARROZ, grams: 150 },
            { foodId: FEIJAO, grams: 100 },
            { foodId: FRANGO, grams: 150 },
          ],
        },
        {
          id: 'dm_base_r3',
          name: 'Lanche da tarde',
          suggestedTime: '16:00',
          notes: 'Iogurte + whey + aveia + fruta',
          items: [
            { foodId: IOGURTE, grams: 160 },
            { foodId: WHEY, grams: 30 },
            { foodId: AVEIA, grams: 30 },
            { foodId: BANANA, grams: 100 },
          ],
        },
        {
          id: 'dm_base_r4',
          name: 'Jantar',
          suggestedTime: '19:30',
          notes: 'Salada e vegetais à vontade',
          items: [
            { foodId: ARROZ, grams: 150 },
            { foodId: FEIJAO, grams: 100 },
            { foodId: FRANGO, grams: 150 },
            { foodId: MACA, grams: 100 },
          ],
        },
      ],
    };

    const insTpl = db.prepare(
      `INSERT INTO diet_templates
       (id, name, subtitle, goal_type, color, active, visible, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`
    );
    const insMeal = db.prepare(
      `INSERT INTO diet_meals (id, template_id, name, suggested_time, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insItem = db.prepare(
      `INSERT INTO diet_meal_items
       (id, meal_id, item_type, food_id, recipe_id, grams, servings, notes, sort_order)
       VALUES (?, ?, 'food', ?, NULL, ?, NULL, ?, ?)`
    );

    const validFoodIds = new Set(
      (db.prepare('SELECT id FROM foods').all() as Array<{ id: string }>).map((r) => r.id)
    );

    insTpl.run(
      STARTER_DIET.id,
      STARTER_DIET.name,
      STARTER_DIET.subtitle,
      STARTER_DIET.goalType,
      STARTER_DIET.color,
      STARTER_DIET.notes,
      now,
      now
    );

    let itemSeq = 0;
    STARTER_DIET.meals.forEach((m, mIdx) => {
      insMeal.run(m.id, STARTER_DIET.id, m.name, m.suggestedTime, m.notes, mIdx);
      m.items.forEach((it, iIdx) => {
        if (!validFoodIds.has(it.foodId)) return;
        insItem.run(`dmi_${++itemSeq}`, m.id, it.foodId, it.grams, it.notes ?? '', iIdx);
      });
    });

    db.prepare(
      `UPDATE routines SET default_diet_template_id = ? WHERE default_diet_template_id IS NULL`
    ).run(STARTER_DIET.id);
  });

  return true;
}

/**
 * Executa o seed de dieta de forma idempotente somente quando a tabela `foods` está vazia.
 */
export function seedDietIfEmpty(db: Db, tacoDataPath: string): boolean {
  return seedDiet(db, tacoDataPath, false);
}
