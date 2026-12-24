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

    // Custom foods used in your real diets & food conversion spreadsheet (not present in TACO)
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
      'Base: 40g whey ≈ 100g frango (conforme planilha de conversão)'
    );
    insFood.run(
      'food_requeijao_light',
      'Requeijão Cremoso Light',
      'Leite e derivados',
      'custom',
      null,
      185,
      7.5,
      4.5,
      15,
      0,
      420,
      20,
      '1 colher (20g)',
      'Valores médios por 100g'
    );
    insFood.run(
      'food_tapioca_goma',
      'Goma de Tapioca Hidratada',
      'Cereais e derivados',
      'custom',
      null,
      240,
      0,
      60,
      0,
      0,
      5,
      50,
      '50g (equiv. 100g arroz)',
      'Base: 50g tapioca ≈ 100g arroz cozido (conforme planilha de conversão)'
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
      20,
      '1 porção (20g)',
      'Base de conversão de gorduras da planilha'
    );

    // Exact TACO IDs for your real diet ingredients
    const OVO = 'taco_488'; // Ovo de galinha inteiro cozido (4 ovos = 200g)
    const PAO_FORMA = 'taco_52'; // Pão de forma (2 fatias = 50g)
    const MUCARELA = 'taco_463'; // Queijo mozarela
    const REQUEIJAO_LIGHT = 'food_requeijao_light';
    const TAPIOCA = 'food_tapioca_goma';
    const ARROZ = 'taco_3'; // Arroz tipo 1 cozido
    const FEIJAO = 'taco_561'; // Feijão carioca cozido
    const FRANGO = 'taco_410'; // Frango peito sem pele grelhado
    const IOGURTE = 'taco_449'; // Iogurte natural desnatado
    const WHEY = 'food_whey_conc';
    const AVEIA = 'taco_7'; // Aveia flocos crua
    const MAMAO = 'taco_225'; // Mamão Formosa cru
    const MACA = 'taco_222'; // Maçã Fuji com casca crua
    const ABACAXI = 'taco_164'; // Abacaxi cru
    const BANANA_NANICA = 'taco_179'; // Banana nanica crua

    const REAL_DIETS: DietTemplateSeed[] = [
      // 1. Dieta Cutting 1 (Base)
      {
        id: 'dt_cutting_1',
        name: 'Dieta Cutting 1',
        subtitle: 'Protocolo base de cutting — 4 refeições',
        goalType: 'cutting',
        color: '#e67c00',
        notes: 'Salada e vegetais à vontade na Ref 2 e Ref 4.',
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

      // 2. Cutting 1 — Incremento 1 (+100g arroz Ref 2, +100g banana nanica Ref 3)
      {
        id: 'dt_cutting_inc1',
        name: 'Cutting 1 — Incremento 1',
        subtitle: '+100g arroz na Ref 2 e +1 banana nanica (100g) na Ref 3',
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

      // 3. Redistribuição de Proteína
      {
        id: 'dt_redist_prot',
        name: 'Redistribuição de Proteína',
        subtitle: 'Mais carboidrato (tapioca + aveia + banana) e ajuste de proteína (120g frango / 30g whey)',
        goalType: 'reverse',
        color: '#1a73e8',
        notes: 'Salada e vegetais à vontade na Ref 2 e Ref 4.',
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

      // 4. Incremento 2 (em cima de Redistribuição de Proteína: +50g arroz Ref 2, +100g arroz Ref 4)
      {
        id: 'dt_inc2',
        name: 'Reverse — Incremento 2',
        subtitle: 'Sobre Redistribuição de Proteína: +50g arroz Ref 2 (250g) e +100g arroz Ref 4 (300g)',
        goalType: 'reverse',
        color: '#7c3aed',
        notes: 'Salada e vegetais à vontade na Ref 2 e Ref 4.',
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

    // Link current diet phase (Incremento 2) as default across calendar routines
    db.prepare(
      `UPDATE routines SET default_diet_template_id = 'dt_inc2' WHERE default_diet_template_id IS NULL`
    ).run();
  });

  return true;
}

export function seedDietIfEmpty(db: Db, tacoDataPath: string): boolean {
  return seedDiet(db, tacoDataPath, false);
}
