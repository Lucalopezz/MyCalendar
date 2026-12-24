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
 * Popula a tabela de alimentos com os 597 itens oficiais da TACO (4ª Ed.),
 * os alimentos complementares com fontes TBCA/Growth e os 4 templates reais de dieta.
 * Quando `forceReset` é true, recria apenas os dados do módulo de dieta.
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

    // 1. Official TACO 4th Edition (NEPA/UNICAMP) — 597 Brazilian foods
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

    // 2. Complementary daily foods not in TACO — verified against TBCA (USP/FCF) & official labels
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
      '50g (equiv. 100g arroz)',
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
      'Whey Protein Concentrado 80% (Top Whey)',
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
      '1 dose (30g = 23g prot)',
      'Fonte: Rótulo oficial Growth Supplements — Top Whey Concentrado 80% (sabores)'
    );

    // Food IDs used in your 4 real diets (TACO UNICAMP + TBCA USP + Growth)
    const OVO = 'food_ovo_mexido_tbca'; // TBCA USP (4 ovos = 200g)
    const PAO_FORMA = 'food_pao_forma_trad_tbca'; // TBCA USP BRC0003A (2 fatias = 50g)
    const MUCARELA = 'taco_463'; // TACO #463 — Queijo, mozarela
    const REQUEIJAO_LIGHT = 'food_requeijao_light'; // TBCA USP BRC0040N
    const TAPIOCA = 'food_tapioca_goma'; // TBCA USP BRC0906B
    const ARROZ = 'taco_3'; // TACO #3 — Arroz, tipo 1, cozido
    const FEIJAO = 'taco_561'; // TACO #561 — Feijão, carioca, cozido
    const FRANGO = 'taco_410'; // TACO #410 — Frango, peito, sem pele, grelhado
    const IOGURTE = 'taco_449'; // TACO #449 — Iogurte, natural, desnatado
    const WHEY = 'food_whey_conc'; // Rótulo oficial Growth Supplements
    const AVEIA = 'taco_7'; // TACO #7 — Aveia, flocos, crua
    const MAMAO = 'taco_225'; // TACO #225 — Mamão, Formosa, cru
    const MACA = 'taco_222'; // TACO #222 — Maçã, Fuji, com casca, crua
    const ABACAXI = 'taco_164'; // TACO #164 — Abacaxi, cru
    const BANANA_NANICA = 'taco_179'; // TACO #179 — Banana, nanica, crua

    const REAL_DIETS: DietTemplateSeed[] = [
      {
        id: 'dt_cutting_1',
        name: 'Dieta Cutting 1',
        subtitle: 'Protocolo base de cutting — 4 refeições',
        goalType: 'cutting',
        color: '#e67c00',
        notes: 'Salada e vegetais à vontade na Refeição 2 e Refeição 4.',
        meals: [
          {
            id: 'dm_c1_r1',
            name: 'Refeição 1',
            suggestedTime: '07:10',
            notes: '4 ovos mexidos + 2 fatias pão de forma + muçarela + requeijão light',
            items: [
              { foodId: OVO, grams: 200, notes: '4 ovos inteiros mexidos' },
              { foodId: PAO_FORMA, grams: 50, notes: '2 fatias de pão de forma' },
              { foodId: MUCARELA, grams: 20 },
              { foodId: REQUEIJAO_LIGHT, grams: 20 },
            ],
          },
          {
            id: 'dm_c1_r2',
            name: 'Refeição 2',
            suggestedTime: '12:00',
            notes: 'Salada e vegetais à vontade',
            items: [
              { foodId: ARROZ, grams: 100 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 160 },
            ],
          },
          {
            id: 'dm_c1_r3',
            name: 'Refeição 3',
            suggestedTime: '15:00',
            notes: 'Iogurte + whey + aveia + frutas',
            items: [
              { foodId: IOGURTE, grams: 160 },
              { foodId: WHEY, grams: 40 },
              { foodId: AVEIA, grams: 20 },
              { foodId: MAMAO, grams: 100 },
              { foodId: MACA, grams: 100 },
            ],
          },
          {
            id: 'dm_c1_r4',
            name: 'Refeição 4',
            suggestedTime: '19:00',
            notes: 'Salada e vegetais à vontade',
            items: [
              { foodId: ARROZ, grams: 200 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 200 },
              { foodId: ABACAXI, grams: 100 },
            ],
          },
        ],
      },
      {
        id: 'dt_cutting_inc1',
        name: 'Cutting 1 — Incremento 1',
        subtitle: '+100g arroz na Refeição 2 e +1 banana nanica (100g) na Refeição 3',
        goalType: 'reverse',
        color: '#00897b',
        notes: 'Primeiro incremento calórico em cima da Dieta Cutting 1.',
        meals: [
          {
            id: 'dm_i1_r1',
            name: 'Refeição 1',
            suggestedTime: '07:10',
            notes: '4 ovos mexidos + 2 fatias pão de forma + muçarela + requeijão light',
            items: [
              { foodId: OVO, grams: 200, notes: '4 ovos inteiros mexidos' },
              { foodId: PAO_FORMA, grams: 50, notes: '2 fatias de pão de forma' },
              { foodId: MUCARELA, grams: 20 },
              { foodId: REQUEIJAO_LIGHT, grams: 20 },
            ],
          },
          {
            id: 'dm_i1_r2',
            name: 'Refeição 2',
            suggestedTime: '12:00',
            notes: 'Salada e vegetais à vontade (+100g arroz)',
            items: [
              { foodId: ARROZ, grams: 200 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 160 },
            ],
          },
          {
            id: 'dm_i1_r3',
            name: 'Refeição 3',
            suggestedTime: '15:00',
            notes: '+1 banana nanica (100g)',
            items: [
              { foodId: IOGURTE, grams: 160 },
              { foodId: WHEY, grams: 40 },
              { foodId: AVEIA, grams: 20 },
              { foodId: MAMAO, grams: 100 },
              { foodId: MACA, grams: 100 },
              { foodId: BANANA_NANICA, grams: 100 },
            ],
          },
          {
            id: 'dm_i1_r4',
            name: 'Refeição 4',
            suggestedTime: '19:00',
            notes: 'Salada e vegetais à vontade',
            items: [
              { foodId: ARROZ, grams: 200 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 200 },
              { foodId: ABACAXI, grams: 100 },
            ],
          },
        ],
      },
      {
        id: 'dt_redist_prot',
        name: 'Redistribuição de Proteína',
        subtitle: 'Mais carboidrato (tapioca + aveia + banana) e ajuste de proteína (120g frango / 30g whey)',
        goalType: 'reverse',
        color: '#1a73e8',
        notes: 'Salada e vegetais à vontade na Refeição 2 e Refeição 4.',
        meals: [
          {
            id: 'dm_rp_r1',
            name: 'Refeição 1',
            suggestedTime: '07:10',
            notes: '4 ovos + 2 fatias pão + muçarela + 40g tapioca + requeijão light',
            items: [
              { foodId: OVO, grams: 200, notes: '4 ovos inteiros mexidos' },
              { foodId: PAO_FORMA, grams: 50, notes: '2 fatias de pão de forma' },
              { foodId: MUCARELA, grams: 20 },
              { foodId: TAPIOCA, grams: 40 },
              { foodId: REQUEIJAO_LIGHT, grams: 20 },
            ],
          },
          {
            id: 'dm_rp_r2',
            name: 'Refeição 2',
            suggestedTime: '12:00',
            notes: 'Salada e vegetais à vontade',
            items: [
              { foodId: ARROZ, grams: 200 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 120 },
            ],
          },
          {
            id: 'dm_rp_r3',
            name: 'Refeição 3',
            suggestedTime: '15:00',
            notes: 'Iogurte + 30g whey + 40g aveia + mamão + maçã + banana',
            items: [
              { foodId: IOGURTE, grams: 160 },
              { foodId: WHEY, grams: 30 },
              { foodId: AVEIA, grams: 40 },
              { foodId: MAMAO, grams: 100 },
              { foodId: MACA, grams: 100 },
              { foodId: BANANA_NANICA, grams: 100 },
            ],
          },
          {
            id: 'dm_rp_r4',
            name: 'Refeição 4',
            suggestedTime: '19:00',
            notes: 'Salada e vegetais à vontade',
            items: [
              { foodId: ARROZ, grams: 200 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 120 },
              { foodId: ABACAXI, grams: 100 },
            ],
          },
        ],
      },
      {
        id: 'dt_inc2',
        name: 'Reverse — Incremento 2',
        subtitle: 'Sobre Redistribuição de Proteína: +50g arroz Ref 2 (250g) e +100g arroz Ref 4 (300g)',
        goalType: 'reverse',
        color: '#7c3aed',
        notes: 'Salada e vegetais à vontade na Refeição 2 e Refeição 4.',
        meals: [
          {
            id: 'dm_i2_r1',
            name: 'Refeição 1',
            suggestedTime: '07:10',
            notes: '4 ovos + 2 fatias pão + muçarela + 40g tapioca + requeijão light',
            items: [
              { foodId: OVO, grams: 200, notes: '4 ovos inteiros mexidos' },
              { foodId: PAO_FORMA, grams: 50, notes: '2 fatias de pão de forma' },
              { foodId: MUCARELA, grams: 20 },
              { foodId: TAPIOCA, grams: 40 },
              { foodId: REQUEIJAO_LIGHT, grams: 20 },
            ],
          },
          {
            id: 'dm_i2_r2',
            name: 'Refeição 2',
            suggestedTime: '12:00',
            notes: 'Salada e vegetais à vontade (+50g arroz)',
            items: [
              { foodId: ARROZ, grams: 250 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 120 },
            ],
          },
          {
            id: 'dm_i2_r3',
            name: 'Refeição 3',
            suggestedTime: '15:00',
            notes: 'Iogurte + 30g whey + 40g aveia + mamão + maçã + banana',
            items: [
              { foodId: IOGURTE, grams: 160 },
              { foodId: WHEY, grams: 30 },
              { foodId: AVEIA, grams: 40 },
              { foodId: MAMAO, grams: 100 },
              { foodId: MACA, grams: 100 },
              { foodId: BANANA_NANICA, grams: 100 },
            ],
          },
          {
            id: 'dm_i2_r4',
            name: 'Refeição 4',
            suggestedTime: '19:00',
            notes: 'Salada e vegetais à vontade (+100g arroz)',
            items: [
              { foodId: ARROZ, grams: 300 },
              { foodId: FEIJAO, grams: 100 },
              { foodId: FRANGO, grams: 120 },
              { foodId: ABACAXI, grams: 100 },
            ],
          },
        ],
      },
    ];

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
       VALUES (?, ?, 'food', ?, NULL, ?, NULL, ?, ?)`
    );

    const validFoodIds = new Set(
      (db.prepare('SELECT id FROM foods').all() as Array<{ id: string }>).map((r) => r.id)
    );

    let itemSeq = 0;
    for (const tpl of REAL_DIETS) {
      insTpl.run(tpl.id, tpl.name, tpl.subtitle, tpl.goalType, tpl.color, tpl.notes, now, now);
      tpl.meals.forEach((m, mIdx) => {
        insMeal.run(m.id, tpl.id, m.name, m.suggestedTime, m.notes, mIdx);
        m.items.forEach((it, iIdx) => {
          if (!validFoodIds.has(it.foodId)) return;
          insItem.run(`dmi_${++itemSeq}`, m.id, it.foodId, it.grams, it.notes ?? '', iIdx);
        });
      });
    }

    db.prepare(
      `UPDATE routines SET default_diet_template_id = 'dt_inc2' WHERE default_diet_template_id IS NULL`
    ).run();
  });

  return true;
}

/**
 * Executa o seed de dieta de forma idempotente somente quando a tabela `foods` está vazia.
 */
export function seedDietIfEmpty(db: Db, tacoDataPath: string): boolean {
  return seedDiet(db, tacoDataPath, false);
}
