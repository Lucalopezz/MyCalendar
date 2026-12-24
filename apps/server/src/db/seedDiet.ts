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

export function seedDietIfEmpty(db: Db, tacoDataPath: string): boolean {
  const existingFoods = db.prepare('SELECT COUNT(*) as c FROM foods').get() as { c: number };
  if (Number(existingFoods.c) > 0) return false;

  const tacoItems: TacoRow[] = fs.existsSync(tacoDataPath)
    ? (JSON.parse(fs.readFileSync(tacoDataPath, 'utf8')) as TacoRow[])
    : [];

  const now = new Date().toISOString();

  withTransaction(db, () => {
    const insFood = db.prepare(
      `INSERT INTO foods
       (id, name, category, source, taco_id, kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, serving_size_g, serving_label, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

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
        'Tabela TACO 4ª Ed. (UNICAMP)'
      );
    }

    // Helpful starter custom foods (supplements / staples not in TACO)
    insFood.run(
      'food_whey_conc',
      'Whey Protein Concentrado (80%)',
      'Suplementos',
      'custom',
      null,
      400,
      80,
      10,
      5,
      0,
      180,
      30,
      '1 scoop (30g)',
      'Valores médios por 100g — ajuste conforme seu rótulo'
    );
    insFood.run(
      'food_creatina',
      'Creatina Monohidratada',
      'Suplementos',
      'custom',
      null,
      0,
      0,
      0,
      0,
      0,
      0,
      5,
      '1 dose (5g)',
      'Sem calorias'
    );
    insFood.run(
      'food_pasta_amendoim',
      'Pasta de Amendoim Integral',
      'Gorduras boas',
      'custom',
      null,
      588,
      25,
      20,
      50,
      8,
      15,
      15,
      '1 colher de sopa (15g)',
      'Valores por 100g'
    );

    // Helper to look up TACO food IDs by fuzzy description match
    const findFoodId = (pattern: string): string | null => {
      const row = db
        .prepare('SELECT id FROM foods WHERE LOWER(name) LIKE LOWER(?) ORDER BY LENGTH(name) ASC LIMIT 1')
        .get(pattern) as { id: string } | undefined;
      return row?.id ?? null;
    };

    const frangoId = findFoodId('%frango, peito, sem pele, grelhado%') ?? findFoodId('%frango, peito%');
    const arrozId = findFoodId('%arroz, tipo 1, cozido%') ?? findFoodId('%arroz%cozido%');
    const feijaoId = findFoodId('%feijão, carioca, cozido%') ?? findFoodId('%feijão%cozido%');
    const ovoId = findFoodId('%ovo, de galinha, inteiro, cozido%') ?? findFoodId('%ovo, de galinha%');
    const aveiaId = findFoodId('%aveia, flocos, crua%') ?? findFoodId('%aveia%');
    const bananaId = findFoodId('%banana, prata, crua%') ?? findFoodId('%banana%');
    const paoId = findFoodId('%pão, trigo, forma, integral%') ?? findFoodId('%pão%forma%');
    const leiteId = findFoodId('%leite, de vaca, desnatado%') ?? findFoodId('%leite, de vaca%');

    // Starter composite recipe (Marmita padrão)
    let marmitaId: string | null = null;
    if (frangoId && arrozId && feijaoId) {
      marmitaId = 'rec_marmita_frango';
      db.prepare(
        'INSERT INTO recipes (id, name, category, servings, notes) VALUES (?, ?, ?, ?, ?)'
      ).run(
        marmitaId,
        'Marmita Frango + Arroz + Feijão',
        'Marmita / Receita',
        1,
        'Marmita base para almoço ou jantar no estágio'
      );
      const insIng = db.prepare(
        'INSERT INTO recipe_ingredients (id, recipe_id, food_id, grams) VALUES (?, ?, ?, ?)'
      );
      insIng.run('ring_1', marmitaId, frangoId, 160);
      insIng.run('ring_2', marmitaId, arrozId, 180);
      insIng.run('ring_3', marmitaId, feijaoId, 100);
    }

    // Seed two starter comparable Diet Templates
    const insTpl = db.prepare(
      `INSERT INTO diet_templates
       (id, name, subtitle, goal_type, color, visible, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
    );
    const insMeal = db.prepare(
      `INSERT INTO diet_meals (id, template_id, name, suggested_time, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insItem = db.prepare(
      `INSERT INTO diet_meal_items
       (id, meal_id, item_type, food_id, recipe_id, grams, servings, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, '', ?)`
    );

    // Template 1: Dia de Treino (Cutting / Manutenção moderada)
    insTpl.run(
      'dt_treino_cut',
      'Dieta Dia de Treino (Cutting 1)',
      'Mais carboidrato no pré/pós-treino matinal + praticidade no estágio',
      'cutting',
      '#e67c00',
      'Pós-treino com Whey às 07:10 e marmita pronta para o almoço no estágio.',
      now,
      now
    );

    insMeal.run('dm_t1', 'dt_treino_cut', 'Café da manhã / Pós-treino', '07:10', 'Logo após voltar da academia', 0);
    insMeal.run('dm_t2', 'dt_treino_cut', 'Almoço (Estágio)', '12:00', 'Marmita levada pronta', 1);
    insMeal.run('dm_t3', 'dt_treino_cut', 'Café da tarde (Estágio)', '15:00', 'Pausa rápida de 20 min', 2);
    insMeal.run('dm_t4', 'dt_treino_cut', 'Jantar', '19:00', 'Enquanto prepara marmitas do próximo dia', 3);

    let itemIdx = 0;
    const addFood = (mealId: string, foodId: string | null, grams: number) => {
      if (!foodId) return;
      insItem.run(`dmi_${++itemIdx}`, mealId, 'food', foodId, null, grams, null, itemIdx);
    };
    const addRecipe = (mealId: string, recipeId: string | null, servings: number, grams: number) => {
      if (!recipeId) return;
      insItem.run(`dmi_${++itemIdx}`, mealId, 'recipe', null, recipeId, grams, servings, itemIdx);
    };

    // Dia de treino meals
    addFood('dm_t1', 'food_whey_conc', 30);
    addFood('dm_t1', aveiaId, 50);
    addFood('dm_t1', bananaId, 100);
    addFood('dm_t1', leiteId, 200);

    if (marmitaId) {
      addRecipe('dm_t2', marmitaId, 1, 440);
    } else {
      addFood('dm_t2', frangoId, 160);
      addFood('dm_t2', arrozId, 180);
    }

    addFood('dm_t3', 'food_whey_conc', 30);
    addFood('dm_t3', paoId, 50);
    addFood('dm_t3', 'food_pasta_amendoim', 15);

    addFood('dm_t4', frangoId, 150);
    addFood('dm_t4', arrozId, 150);
    addFood('dm_t4', ovoId, 100);

    // Template 2: Dia de Descanso (menos carbo)
    insTpl.run(
      'dt_descanso_cut',
      'Dieta Dia de Descanso',
      'Carboidrato reduzido nos dias sem musculação',
      'cutting',
      '#0b8043',
      'Café da manhã mais tranquilo às 07:00 com ovos e menos carboidrato.',
      now,
      now
    );

    insMeal.run('dm_d1', 'dt_descanso_cut', 'Café da manhã', '07:00', 'Dia de descanso (+1h de sono)', 0);
    insMeal.run('dm_d2', 'dt_descanso_cut', 'Almoço (Estágio)', '12:00', '', 1);
    insMeal.run('dm_d3', 'dt_descanso_cut', 'Café da tarde', '15:00', '', 2);
    insMeal.run('dm_d4', 'dt_descanso_cut', 'Jantar', '19:00', '', 3);

    addFood('dm_d1', ovoId, 150);
    addFood('dm_d1', paoId, 50);
    addFood('dm_d1', bananaId, 80);

    addFood('dm_d2', frangoId, 180);
    addFood('dm_d2', arrozId, 120);
    addFood('dm_d2', feijaoId, 100);

    addFood('dm_d3', 'food_whey_conc', 30);
    addFood('dm_d3', 'food_pasta_amendoim', 15);

    addFood('dm_d4', frangoId, 170);
    addFood('dm_d4', arrozId, 100);

    // Link calendar routines default diet templates on first seed
    db.prepare(
      `UPDATE routines SET default_diet_template_id = 'dt_treino_cut'
       WHERE day_type IN ('training', 'cardio') AND default_diet_template_id IS NULL`
    ).run();
    db.prepare(
      `UPDATE routines SET default_diet_template_id = 'dt_descanso_cut'
       WHERE day_type = 'rest' AND default_diet_template_id IS NULL`
    ).run();
  });

  return true;
}
