import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { loadConfig } from '../../config.js';
import { initDatabase, type DatabaseContext } from '../../db/index.js';
import { HttpError } from '../../http/errors.js';
import { CalendarRepository } from '../../repositories/calendarRepo.js';
import { DietRepository } from '../../repositories/dietRepo.js';
import { IntegrationRepository } from '../../repositories/integrationRepo.js';
import { ProfileRepository } from '../../repositories/profileRepo.js';
import { WorkoutsRepository } from '../../repositories/workoutsRepo.js';
import { CalendarService } from '../../services/calendarService.js';
import { DietService } from '../../services/dietService.js';
import { IntegrationService } from '../../services/integrationService.js';
import { ProfileService } from '../../services/profileService.js';
import { WorkoutsService } from '../../services/workoutsService.js';

describe('Integration — Services + SQLite Repositories', () => {
  let ctx: DatabaseContext;
  let calendarService: CalendarService;
  let workoutsService: WorkoutsService;
  let dietService: DietService;
  let profileService: ProfileService;
  let integrationService: IntegrationService;

  beforeEach(() => {
    const config = loadConfig({ dbPath: ':memory:' });
    ctx = initDatabase(config);
    const calendarRepo = new CalendarRepository(ctx.db);
    const workoutsRepo = new WorkoutsRepository(ctx.db);
    const dietRepo = new DietRepository(ctx.db);
    const profileRepo = new ProfileRepository(ctx.db);
    const integrationRepo = new IntegrationRepository(ctx.db);

    calendarService = new CalendarService(calendarRepo);
    workoutsService = new WorkoutsService(workoutsRepo);
    dietService = new DietService(dietRepo);
    profileService = new ProfileService(profileRepo, dietRepo);
    integrationService = new IntegrationService(
      integrationRepo,
      calendarService,
      workoutsService,
      dietService
    );
  });

  afterEach(() => {
    ctx.db.close();
  });

  it('CalendarService duplicates routines with new block IDs and preserves metadata on replaceFullState', () => {
    const initial = calendarService.getState();
    const first = initial.routines[0];
    assert.ok(first);

    const copy = calendarService.duplicateRoutine(first.id, { name: 'Cópia Teste' });
    assert.notEqual(copy.id, first.id);
    assert.equal(copy.name, 'Cópia Teste');
    assert.equal(copy.blocks.length, first.blocks.length);
    if (first.blocks.length > 0) {
      assert.notEqual(copy.blocks[0].id, first.blocks[0].id);
    }

    // replaceState preserva defaultDietTemplateId mesmo quando payload do front não o reenvia
    const dietId = dietService.listTemplates()[0].id;
    calendarService.updateRoutine(first.id, { defaultDietTemplateId: dietId });

    const replaced = calendarService.replaceState({
      settings: initial.settings,
      categories: initial.categories,
      routines: [
        {
          id: first.id,
          name: 'Dia Atualizado',
          subtitle: first.subtitle,
          color: first.color,
          visible: first.visible,
          blocks: first.blocks,
        },
      ],
      taskBank: initial.taskBank,
      weekPlan: { seg: first.id },
    });
    const refreshed = replaced.routines.find((r) => r.id === first.id)!;
    assert.equal(refreshed.name, 'Dia Atualizado');
    assert.equal(refreshed.defaultDietTemplateId, dietId);
  });

  it('WorkoutsService enforces target validation, remaps stacked layers on duplicate and keeps plans on folder delete', () => {
    assert.throws(
      () => workoutsService.updateMuscleTargets([{ id: 'peito', minSets: 14, maxSets: 6 }]),
      (err: unknown) => err instanceof HttpError && err.status === 400
    );

    const folder = workoutsService.createFolder({ name: 'Planilhas' });
    const plan = workoutsService.getPlan('wp_starter_ul');
    workoutsService.updatePlan(plan.id, { folderId: folder.id });

    // Cria 2 camadas empilhadas (Camada 2 adiciona exercício, Camada 3 soma séries nele)
    const u1 = plan.sessions[0];
    const l2 = workoutsService.createLayer(plan.id, {
      name: 'Camada 2',
      items: [
        {
          sessionId: u1.id,
          action: 'add_exercise',
          exerciseId: 'ex_face_pull',
          setsDelta: 2,
          insertPosition: 1,
        },
      ],
    });
    const l3 = workoutsService.createLayer(plan.id, {
      name: 'Camada 3',
      items: [
        {
          sessionId: u1.id,
          action: 'add_sets',
          sessionExerciseId: l2.items[0].id,
          setsDelta: 1,
        },
      ],
    });
    workoutsService.updatePlan(plan.id, { activeLayerId: l3.id });

    const copy = workoutsService.duplicatePlan(plan.id, 'Clone Empilhado');
    assert.equal(copy.folderId, folder.id);
    assert.equal(copy.active, false);
    assert.equal(copy.layers.length, 2);
    assert.notEqual(copy.activeLayerId, l3.id);
    assert.equal(copy.volume.totalDirectSets, plan.baseVolume.totalDirectSets + 3);

    // Excluir pasta devolve planos para a raiz sem apagá-los
    workoutsService.deleteFolder(folder.id);
    assert.equal(workoutsService.getPlan(plan.id).folderId, null);
    assert.equal(workoutsService.getPlan(copy.id).folderId, null);
  });

  it('DietService protects TACO foods, blocks deleting foods in use, and syncs edits to active revision', () => {
    const tacoResults = dietService.searchFoods({ query: 'feijao carioca', source: 'taco' });
    assert.ok(tacoResults.length > 0);
    const tacoFood = tacoResults[0];

    assert.throws(
      () => dietService.updateFood(tacoFood.id, { name: 'Editado' }),
      (err: unknown) => err instanceof HttpError && err.status === 400
    );
    assert.throws(
      () => dietService.deleteFood(tacoFood.id),
      (err: unknown) => err instanceof HttpError && err.status === 400
    );

    const custom = dietService.createFood({
      name: 'Iogurte Proteico Teste',
      kcal: 90,
      proteinG: 15,
      carbsG: 5,
      fatG: 1,
    });
    const rec = dietService.createRecipe({
      name: 'Bowl Proteico',
      servings: 1,
      ingredients: [{ foodId: custom.id, grams: 200 }],
    });

    // Não permite excluir alimento em uso por uma receita
    assert.throws(
      () => dietService.deleteFood(custom.id),
      (err: unknown) => err instanceof HttpError && err.status === 400
    );

    // Progressão + edição direta mantém snapshot da etapa ativa sincronizado
    const base = dietService.getTemplate('dt_cutting_base');
    const progressed = dietService.createProgression(base.id, {
      label: 'Etapa 2',
      notes: 'Mais energia',
    });
    assert.equal(progressed.revisions.length, 2);
    const activeRevId = progressed.activeRevisionId!;

    const updated = dietService.updateTemplate(base.id, {
      meals: [
        ...progressed.meals.map((m) => ({
          id: m.id,
          name: m.name,
          suggestedTime: m.suggestedTime,
          notes: m.notes,
          items: m.items.map((i) => ({
            id: i.id,
            itemType: i.itemType,
            foodId: i.foodId,
            recipeId: i.recipeId,
            grams: i.grams,
            servings: i.servings,
            notes: i.notes,
          })),
        })),
        {
          name: 'Ceia',
          suggestedTime: '21:30',
          items: [{ itemType: 'recipe', recipeId: rec.id, servings: 1 }],
        },
      ],
    });
    const syncedRev = updated.revisions.find((r) => r.id === activeRevId)!;
    assert.equal(syncedRev.totals.kcal, updated.totals.kcal);
    assert.equal(syncedRev.meals.length, 5);
  });

  it('ProfileService syncs body weight to Diet goals and IntegrationService resolves diet precedence', () => {
    const profile = profileService.updateProfile({
      sex: 'male',
      age: 26,
      heightCm: 178,
      bodyWeightKg: 82,
      activityFactor: 1.55,
      goalMode: 'cutting',
      applySuggestionToGoals: true,
    });
    const goals = dietService.getGoals();
    assert.equal(goals.bodyWeightKg, 82);
    assert.equal(goals.targetKcal, profile.selectedSuggestion.suggestedKcal);

    // Novo registro de peso sincroniza o peso atual
    profileService.createWeightLog({
      logDate: '2026-12-25',
      weightKg: 80.5,
      fasting: true,
      notes: 'Em jejum',
      syncCurrentWeight: true,
    });
    assert.equal(dietService.getGoals().bodyWeightKg, 80.5);

    // Precedência de dieta na integração semanal: override > routine_default
    const altDiet = dietService.createTemplate({
      name: 'Dieta Refeed',
      goalType: 'maintenance',
      meals: [],
    });

    const before = integrationService.getUnifiedDay('seg');
    assert.equal(before.dietSource, 'routine_default');
    assert.equal(before.dietTemplate?.id, 'dt_cutting_base');

    const overridden = integrationService.updateWeekDay('seg', { dietTemplateId: altDiet.id });
    assert.equal(overridden.dietSource, 'override');
    assert.equal(overridden.dietTemplate?.id, altDiet.id);

    const cleared = integrationService.updateWeekDay('seg', { dietTemplateId: null });
    assert.equal(cleared.dietSource, 'routine_default');
    assert.equal(cleared.dietTemplate?.id, 'dt_cutting_base');
  });
});
