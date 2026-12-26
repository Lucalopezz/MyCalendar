import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Food } from '@meu-espaco/shared';
import type { RawDietTemplateRow, RawRecipeRow } from '../../repositories/dietRepo.js';
import { buildFtsPrefixQuery } from '../../utils/fts.js';
import {
  addNutrients,
  diffNutrients,
  hydrateDietTemplate,
  hydrateRecipe,
  roundNutrients,
  scaleFromPer100g,
} from '../../utils/nutrition.js';

const RICE: Food = {
  id: 'f_rice',
  name: 'Arroz cozido',
  category: 'Cereais',
  source: 'taco',
  tacoId: 3,
  kcal: 128,
  proteinG: 2.5,
  carbsG: 28.1,
  fatG: 0.2,
  fiberG: 1.6,
  sodiumMg: 1,
  servingSizeG: 100,
  servingLabel: '100g',
  notes: '',
};

const CHICKEN: Food = {
  id: 'f_chicken',
  name: 'Peito de frango grelhado',
  category: 'Carnes',
  source: 'taco',
  tacoId: 410,
  kcal: 159,
  proteinG: 32,
  carbsG: 0,
  fatG: 2.5,
  fiberG: 0,
  sodiumMg: 50,
  servingSizeG: 100,
  servingLabel: '100g',
  notes: '',
};

describe('Unit — utils/nutrition & utils/fts', () => {
  it('sanitizes FTS5 queries into safe AND prefix expressions', () => {
    assert.equal(buildFtsPrefixQuery('feijao carioca'), '"feijao"* AND "carioca"*');
    assert.equal(buildFtsPrefixQuery('  "frango": (peito)* ^  '), '"frango"* AND "peito"*');
    assert.equal(buildFtsPrefixQuery('   ""***()  '), null);
    assert.equal(buildFtsPrefixQuery(''), null);
  });

  it('scales, adds, rounds and diffs nutrient objects accurately', () => {
    const halfRice = scaleFromPer100g(
      { kcal: 128, proteinG: 2.5, carbsG: 28.1, fatG: 0.2, fiberG: 1.6 },
      150
    );
    assert.deepEqual(roundNutrients(halfRice), {
      kcal: 192,
      proteinG: 3.75,
      carbsG: 42.15,
      fatG: 0.3,
      fiberG: 2.4,
    });

    const sum = roundNutrients(addNutrients(halfRice, { kcal: 100, proteinG: 10, carbsG: 0, fatG: 1, fiberG: 0 }));
    assert.equal(sum.kcal, 292);
    assert.equal(sum.proteinG, 13.75);

    const delta = diffNutrients(
      { kcal: 2100, proteinG: 160, carbsG: 230, fatG: 60, fiberG: 30 },
      { kcal: 1900, proteinG: 150, carbsG: 200, fatG: 65, fiberG: 25 }
    );
    assert.deepEqual(delta, { kcal: 200, proteinG: 10, carbsG: 30, fatG: -5, fiberG: 5 });
  });

  it('hydrates composite recipes calculating totals, perServing and per100g', () => {
    const foodsMap = new Map<string, Food>([
      [RICE.id, RICE],
      [CHICKEN.id, CHICKEN],
    ]);
    const rawRecipe: RawRecipeRow = {
      id: 'rec_1',
      name: 'Marmita Frango com Arroz',
      category: 'Marmita',
      servings: 2,
      notes: '',
      ingredients: [
        { id: 'ri_1', foodId: RICE.id, grams: 200 },
        { id: 'ri_2', foodId: CHICKEN.id, grams: 200 },
      ],
    };

    const hydrated = hydrateRecipe(rawRecipe, foodsMap);
    assert.equal(hydrated.totalGrams, 400);
    // 2*128 + 2*159 = 574 kcal total -> 287 per serving -> 144 per 100g
    assert.equal(hydrated.totals.kcal, 574);
    assert.equal(hydrated.perServing.kcal, 287);
    assert.equal(hydrated.perServing.proteinG, 34.5);
    assert.equal(hydrated.per100g.kcal, 144);
  });

  it('hydrates diet template without double-counting equivalent alternatives and computes revision deltas', () => {
    const foodsMap = new Map<string, Food>([
      [RICE.id, RICE],
      [CHICKEN.id, CHICKEN],
    ]);

    const rawTemplate: RawDietTemplateRow = {
      id: 'dt_1',
      name: 'Dieta Teste',
      subtitle: '',
      goalType: 'cutting',
      color: '#e67c00',
      active: true,
      visible: true,
      notes: '',
      currentStageLabel: 'Etapa 2',
      activeRevisionId: 'rev_2',
      folderId: 'df_1',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      meals: [
        {
          id: 'dm_1',
          templateId: 'dt_1',
          name: 'Almoço',
          suggestedTime: '12:00',
          notes: '',
          sortOrder: 0,
          items: [
            { id: 'dmi_1', itemType: 'food', foodId: RICE.id, recipeId: null, grams: 200, servings: null, notes: '', sortOrder: 0 },
            { id: 'dmi_2', itemType: 'food', foodId: CHICKEN.id, recipeId: null, grams: 100, servings: null, notes: '', sortOrder: 1 },
          ],
          alternatives: [
            {
              id: 'dma_1',
              mealId: 'dm_1',
              name: 'Opção 2',
              notes: '',
              sortOrder: 0,
              items: [
                { id: 'dmai_1', itemType: 'food', foodId: RICE.id, recipeId: null, grams: 300, servings: null, notes: '', sortOrder: 0 },
              ],
            },
          ],
        },
      ],
      revisions: [
        {
          id: 'rev_1',
          templateId: 'dt_1',
          versionNumber: 1,
          label: 'Base',
          notes: '',
          snapshotJson: JSON.stringify({ meals: [] }),
          totalsKcal: 1800,
          totalsProteinG: 150,
          totalsCarbsG: 200,
          totalsFatG: 45,
          totalsFiberG: 25,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'rev_2',
          templateId: 'dt_1',
          versionNumber: 2,
          label: 'Aumento 1',
          notes: '',
          snapshotJson: JSON.stringify({ meals: [] }),
          totalsKcal: 2000,
          totalsProteinG: 155,
          totalsCarbsG: 240,
          totalsFatG: 47,
          totalsFiberG: 28,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    };

    const hydrated = hydrateDietTemplate(rawTemplate, foodsMap, new Map(), 80);
    // Primary meal: 200g rice (256 kcal) + 100g chicken (159 kcal) = 415 kcal
    assert.equal(hydrated.totals.kcal, 415);
    assert.equal(hydrated.folderId, 'df_1');
    assert.equal(hydrated.meals[0].alternatives[0].totals.kcal, 384);
    assert.equal(hydrated.meals[0].alternatives[0].deltaFromPrimary.kcal, -31);
    assert.equal(hydrated.revisions[0].deltaFromPrevious, null);
    assert.equal(hydrated.revisions[1].deltaFromPrevious?.kcal, 200);
    assert.equal(hydrated.revisions[1].perKg.kcal, 25);
  });
});
