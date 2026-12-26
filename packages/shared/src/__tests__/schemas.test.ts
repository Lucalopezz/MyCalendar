import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CreateBlockSchema,
  CreateDietFolderSchema,
  CreateDietProgressionSchema,
  CreateDietTemplateSchema,
  CreateExerciseSchema,
  CreateFoodSchema,
  CreateRecipeSchema,
  CreateWeightLogSchema,
  CreateWorkoutFolderSchema,
  CreateWorkoutLayerSchema,
  CreateWorkoutPlanSchema,
  TimeStringSchema,
  UpdateMuscleTargetsSchema,
  UpdateUserProfileSchema,
  WeekDayKeySchema,
} from '../index.js';

describe('@meu-espaco/shared — Zod Schemas', () => {
  describe('Calendar schemas', () => {
    it('accepts valid HH:MM time strings and rejects invalid formats', () => {
      assert.equal(TimeStringSchema.safeParse('05:40').success, true);
      assert.equal(TimeStringSchema.safeParse('24:00').success, true);
      assert.equal(TimeStringSchema.safeParse('9:00').success, true);
      assert.equal(TimeStringSchema.safeParse('25:00').success, false);
      assert.equal(TimeStringSchema.safeParse('12:60').success, false);
      assert.equal(TimeStringSchema.safeParse('abc').success, false);
    });

    it('validates weekday keys and block defaults', () => {
      for (const day of ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']) {
        assert.equal(WeekDayKeySchema.safeParse(day).success, true);
      }
      assert.equal(WeekDayKeySchema.safeParse('mon').success, false);

      const parsed = CreateBlockSchema.parse({
        title: '  Estudo de arquitetura  ',
        start: '08:00',
        end: '09:30',
      });
      assert.equal(parsed.title, 'Estudo de arquitetura');
      assert.equal(parsed.categoryId, 'pessoal');
      assert.equal(parsed.optional, false);
      assert.equal(parsed.notes, '');
    });
  });

  describe('Workouts schemas', () => {
    it('validates folders, plans with folderId, exercises and volume layers', () => {
      const folder = CreateWorkoutFolderSchema.parse({ name: '  Planilhas de Treino  ' });
      assert.equal(folder.name, 'Planilhas de Treino');
      assert.equal(CreateWorkoutFolderSchema.safeParse({ name: '   ' }).success, false);

      const plan = CreateWorkoutPlanSchema.parse({
        name: 'Upper / Lower',
        folderId: 'wf_123',
      });
      assert.equal(plan.folderId, 'wf_123');
      assert.equal(plan.active, false);
      assert.equal(plan.activeLayerId, null);

      const ex = CreateExerciseSchema.parse({
        name: 'Remada Curvada',
        primaryMuscleId: 'upper_back',
        secondaryMuscles: [{ muscleGroupId: 'biceps' }],
      });
      assert.equal(ex.secondaryMuscles[0].factor, 0.5);
      assert.equal(ex.defaultSets, 3);

      const layer = CreateWorkoutLayerSchema.parse({
        name: 'Camada 2',
        items: [
          {
            sessionId: 'ws_1',
            action: 'add_exercise',
            exerciseId: 'ex_1',
            setsDelta: 2,
            insertPosition: 1,
          },
        ],
      });
      assert.equal(layer.items[0].insertPosition, 1);

      assert.equal(
        UpdateMuscleTargetsSchema.safeParse([{ id: 'peito', minSets: -1, maxSets: 12 }]).success,
        false
      );
    });
  });

  describe('Diet schemas', () => {
    it('validates foods, recipes, folders, templates and progressions', () => {
      const food = CreateFoodSchema.parse({
        name: 'Aveia em flocos',
        kcal: 394,
        proteinG: 13.9,
        carbsG: 66.6,
        fatG: 8.5,
      });
      assert.equal(food.servingSizeG, 100);
      assert.equal(food.category, 'Personalizado');

      assert.equal(
        CreateRecipeSchema.safeParse({ name: 'Sem ingredientes', ingredients: [] }).success,
        false
      );

      const folder = CreateDietFolderSchema.parse({ name: '  Cutting  ' });
      assert.equal(folder.name, 'Cutting');

      const tpl = CreateDietTemplateSchema.parse({
        name: 'Dieta Base',
        folderId: null,
      });
      assert.equal(tpl.goalType, 'custom');
      assert.equal(tpl.folderId, null);

      const prog = CreateDietProgressionSchema.parse({ label: 'Aumento 1' });
      assert.equal(prog.notes, '');
    });
  });

  describe('Profile & Weight schemas', () => {
    it('enforces biological bounds and ISO date format for weight logs', () => {
      assert.equal(
        UpdateUserProfileSchema.safeParse({
          sex: 'male',
          age: 25,
          heightCm: 178,
          bodyWeightKg: 76.5,
          activityFactor: 1.55,
          goalMode: 'cutting',
        }).success,
        true
      );
      assert.equal(
        UpdateUserProfileSchema.safeParse({
          sex: 'male',
          age: 5,
          heightCm: 178,
          bodyWeightKg: 76.5,
          activityFactor: 1.55,
          goalMode: 'cutting',
        }).success,
        false
      );

      const noWeight = CreateWeightLogSchema.parse({
        logDate: '2026-12-20',
        weightKg: null,
        notes: 'Sem pesagem hoje',
      });
      assert.equal(noWeight.weightKg, null);
      assert.equal(noWeight.fasting, true);

      assert.equal(
        CreateWeightLogSchema.safeParse({ logDate: '20/12/2026', weightKg: 75 }).success,
        false
      );
      assert.equal(
        CreateWeightLogSchema.safeParse({ logDate: '2026-12-20', weightKg: -5 }).success,
        false
      );
      assert.equal(
        CreateWeightLogSchema.safeParse({ logDate: '2026-12-20', weightKg: 400 }).success,
        false
      );
    });
  });
});
