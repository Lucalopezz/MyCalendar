import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp, type AppInstance } from '../app.js';
import { loadConfig } from '../config.js';

describe('Meu Espaço REST API (Calendar, Workouts, Diet & Integration)', () => {
  let app: AppInstance;
  let baseUrl: string;

  before(async () => {
    const config = loadConfig({
      port: 0,
      host: '127.0.0.1',
      dbPath: ':memory:',
    });
    app = createApp(config);
    await new Promise<void>((resolve) => {
      app.server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = app.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await app.close();
  });

  async function reqJson<T = unknown>(path: string, init?: RequestInit): Promise<{ status: number; data: T }> {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
      ...init,
    });
    const text = await res.text();
    const data = text ? (JSON.parse(text) as T) : (null as T);
    return { status: res.status, data };
  }

  it('returns health status', async () => {
    const { status, data } = await reqJson<{ ok: boolean; service: string }>('/api/health');
    assert.equal(status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.service, 'meu-espaco');
  });

  it('imports legacy calendar state and supports full routine & block CRUD', async () => {
    const stateRes = await reqJson<{
      routines: Array<{ id: string; name: string; blocks: Array<{ id: string }>; stats?: { totalMinutes: number; freeMinutes: number } }>;
      categories: Array<{ id: string }>;
      taskBank: Array<{ id: string }>;
      weekPlan: Record<string, string>;
    }>('/api/state');
    assert.equal(stateRes.status, 200);
    assert.ok(stateRes.data.routines.length >= 5, 'Should import starter routines');
    assert.ok(stateRes.data.routines[0].stats && stateRes.data.routines[0].stats.totalMinutes > 0);

    const created = await reqJson<{ id: string; name: string }>('/api/routines', {
      method: 'POST',
      body: JSON.stringify({ name: 'Teste Semana Prova', dayType: 'custom' }),
    });
    assert.equal(created.status, 201);

    const blk = await reqJson<{ id: string; start: string; end: string }>(
      `/api/routines/${created.data.id}/blocks`,
      {
        method: 'POST',
        body: JSON.stringify({ title: 'Revisão', start: '19:30', end: '21:00', categoryId: 'estudo', optional: true }),
      }
    );
    assert.equal(blk.status, 201);
    assert.equal(blk.data.start, '19:30');

    const delRes = await reqJson(`/api/routines/${created.data.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    const mdRes = await fetch(`${baseUrl}/api/export/summary`);
    assert.equal(mdRes.status, 200);
    const mdText = await mdRes.text();
    assert.match(mdText, /Cronograma de Rotinas/);
  });

  it('seeds 16 muscle groups, exercise catalog and 1 starter split with fractional volume', async () => {
    const musclesRes = await reqJson<Array<{ id: string }>>('/api/workouts/muscles');
    assert.equal(musclesRes.status, 200);
    assert.equal(musclesRes.data.length, 16);

    const exRes = await reqJson<Array<{ id: string; performed: boolean }>>('/api/workouts/exercises');
    assert.equal(exRes.status, 200);
    assert.equal(exRes.data.length, 138);
    assert.equal(exRes.data.filter((e) => e.performed).length, 81);

    const plansRes = await reqJson<
      Array<{
        id: string;
        name: string;
        volume: {
          sessionsPerWeek: number;
          byMuscle: Array<{ muscleGroupId: string; directSets: number; secondarySets: number; totalSets: number }>;
        };
      }>
    >('/api/workouts/plans');
    assert.equal(plansRes.status, 200);
    assert.equal(plansRes.data.length, 1);

    const ulPlan = plansRes.data.find((p) => p.id === 'wp_starter_ul')!;
    assert.equal(ulPlan.volume.sessionsPerWeek, 4);

    // Direct triceps sets in starter U/L = 2 (Upper A) + 2 (Upper B) = 4; plus secondary 0.5 sets from presses
    const triceps = ulPlan.volume.byMuscle.find((m) => m.muscleGroupId === 'triceps')!;
    assert.equal(triceps.directSets, 4);
    assert.ok(triceps.secondarySets > 0, 'Secondary muscles should receive fractional 0.5 sets');
    assert.equal(triceps.totalSets, triceps.directSets + triceps.secondarySets);

    // Chest direct sets in starter U/L = 3 + 2 (Upper A) + 3 (Upper B) = 8
    const chest = ulPlan.volume.byMuscle.find((m) => m.muscleGroupId === 'peito')!;
    assert.equal(chest.directSets, 8);

    const dup = await reqJson<{ id: string; sessions: Array<{ id: string }> }>(`/api/workouts/plans/${ulPlan.id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Upper/Lower Deload' }),
    });
    assert.equal(dup.status, 201);
    assert.equal(dup.data.sessions.length, 4);
  });

  it('searches 597 TACO foods offline via FTS5 and seeds 1 starter cutting diet template', async () => {
    const feijaoRes = await reqJson<Array<{ name: string; source: string }>>('/api/diet/foods?q=feijao%20carioca');
    assert.equal(feijaoRes.status, 200);
    assert.ok(feijaoRes.data.length > 0);
    assert.match(feijaoRes.data[0].name.toLowerCase(), /feij/);

    // Custom food + composite recipe
    const customFood = await reqJson<{ id: string }>('/api/diet/foods', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Whey Isolado Teste',
        category: 'Suplementos',
        kcal: 370,
        proteinG: 90,
        carbsG: 2,
        fatG: 1,
      }),
    });
    assert.equal(customFood.status, 201);

    const rec = await reqJson<{ id: string; totalGrams: number; perServing: { proteinG: number } }>(
      '/api/diet/recipes',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Shake Teste',
          servings: 1,
          ingredients: [{ foodId: customFood.data.id, grams: 30 }],
        }),
      }
    );
    assert.equal(rec.status, 201);
    assert.equal(rec.data.totalGrams, 30);
    assert.equal(rec.data.perServing.proteinG, 27);

    // Dieta Cutting Base de exemplo (1 template inicial ativo)
    const tpls = await reqJson<
      Array<{
        id: string;
        name: string;
        active: boolean;
        activeRevisionId: string | null;
        totals: { kcal: number; proteinG: number };
        meals: Array<{ id: string }>;
        revisions: Array<{ id: string; label: string; totals: { kcal: number; proteinG: number } }>;
      }>
    >('/api/diet/templates');
    assert.equal(tpls.status, 200);
    assert.equal(tpls.data.length, 1);

    const cutBase = tpls.data[0];
    assert.equal(cutBase.id, 'dt_cutting_base');
    assert.equal(cutBase.active, true);
    assert.equal(cutBase.meals.length, 4);
    assert.ok(cutBase.totals.kcal > 1200);
  });

  it('integrates calendar routines, starter workout sessions and starter diet template per weekday', async () => {
    const overview = await reqJson<{ days: Array<{ dayKey: string; workoutSessionId: string | null; dietTemplateId: string | null; dietSource: string }> }>('/api/integration/week');
    assert.equal(overview.status, 200);
    assert.equal(overview.data.days.length, 7);

    const seg = overview.data.days.find((d) => d.dayKey === 'seg')!;
    assert.equal(seg.workoutSessionId, 'ws_starter_u1');
    assert.equal(seg.dietTemplateId, 'dt_cutting_base');
    assert.equal(seg.dietSource, 'routine_default');

    const updated = await reqJson<{ dietTemplate: { id: string } | null; dietSource: string }>('/api/integration/day/seg', {
      method: 'PATCH',
      body: JSON.stringify({ dietTemplateId: 'dt_cutting_base' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.dietTemplate?.id, 'dt_cutting_base');
    assert.equal(updated.data.dietSource, 'override');
  });

  it('exposes read-only AI consultation endpoints in JSON and Markdown', async () => {
    const manifest = await reqJson<{ mode: string; endpoints: Array<{ name: string; jsonUrl: string; markdownUrl: string }> }>('/api/ai');
    assert.equal(manifest.status, 200);
    assert.equal(manifest.data.mode, 'read-only');
    assert.equal(manifest.data.endpoints.length, 5);

    const workoutsJson = await reqJson<{ activePlanName: string; plans: Array<{ name: string; sessions: unknown[] }>; exerciseCatalog?: unknown[] }>('/api/ai/workouts?activeOnly=true&includeCatalog=true');
    assert.equal(workoutsJson.status, 200);
    assert.equal(workoutsJson.data.activePlanName, 'Upper / Lower (Exemplo)');
    assert.equal(workoutsJson.data.plans.length, 1);
    assert.ok((workoutsJson.data.exerciseCatalog?.length ?? 0) >= 130);

    const workoutsMdRes = await fetch(`${baseUrl}/api/ai/workouts.md`);
    assert.equal(workoutsMdRes.status, 200);
    assert.ok((workoutsMdRes.headers.get('content-type') || '').includes('text/markdown'));
    const workoutsMd = await workoutsMdRes.text();
    assert.ok(workoutsMd.includes('# Treinos — Meu Espaço'));
    assert.ok(workoutsMd.includes('Upper / Lower (Exemplo)'));

    const dietJson = await reqJson<{ templates: Array<{ name: string; revisionsTimeline: unknown[] }> }>('/api/ai/diet');
    assert.equal(dietJson.status, 200);
    assert.equal(dietJson.data.templates.length, 1);
    assert.equal(dietJson.data.templates[0].name, 'Dieta Cutting Base (Exemplo)');

    const contextMdRes = await fetch(`${baseUrl}/api/ai/context?format=markdown`);
    assert.equal(contextMdRes.status, 200);
    const contextMd = await contextMdRes.text();
    assert.ok(contextMd.includes('# Calendário & Rotinas'));
    assert.ok(contextMd.includes('# Treinos — Meu Espaço'));
    assert.ok(contextMd.includes('# Dieta & Nutrição'));
  });

  it('protects /api/ai/* endpoints when AI_READ_TOKEN is configured', async () => {
    const protectedApp = createApp(
      loadConfig({
        port: 0,
        dbPath: ':memory:',
        aiReadToken: 'segredo-ia-teste',
      })
    );
    await new Promise<void>((resolve) => protectedApp.server.listen(0, '127.0.0.1', () => resolve()));
    const addr = protectedApp.server.address();
    assert.ok(addr && typeof addr === 'object');
    const protectedBase = `http://127.0.0.1:${addr.port}`;

    try {
      const noToken = await fetch(`${protectedBase}/api/ai/workouts`);
      assert.equal(noToken.status, 401);

      const wrongToken = await fetch(`${protectedBase}/api/ai/workouts?token=errado`);
      assert.equal(wrongToken.status, 401);

      const queryOk = await fetch(`${protectedBase}/api/ai/workouts?token=segredo-ia-teste`);
      assert.equal(queryOk.status, 200);

      const bearerOk = await fetch(`${protectedBase}/api/ai/diet.md`, {
        headers: { Authorization: 'Bearer segredo-ia-teste' },
      });
      assert.equal(bearerOk.status, 200);
    } finally {
      await protectedApp.close();
    }
  });

  it('supports volume scalability layers within the same workout plan (issue #5)', async () => {
    const planBefore = await reqJson<{
      id: string;
      activeLayerId: string | null;
      sessions: Array<{ id: string; exercises: Array<{ id: string; sets: number }> }>;
      volume: { totalDirectSets: number };
      baseVolume: { totalDirectSets: number };
    }>('/api/workouts/plans/wp_starter_ul');
    assert.equal(planBefore.status, 200);
    assert.equal(planBefore.data.activeLayerId, null);
    const baseSets = planBefore.data.baseVolume.totalDirectSets;
    const upper1 = planBefore.data.sessions[0];
    const firstEx = upper1.exercises[0];

    // Cria Camada 2 somando +1 série no 1º exercício da Upper A e adicionando 2 séries de Face Pull na 2ª posição (index 1 — issue #11)
    const createdLayer = await reqJson<{
      id: string;
      name: string;
      items: Array<{ id: string; action: string; insertPosition: number | null }>;
    }>('/api/workouts/plans/wp_starter_ul/layers', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Camada 2 — +Volume Upper',
        description: 'Mais volume na Upper A',
        items: [
          {
            sessionId: upper1.id,
            action: 'add_sets',
            sessionExerciseId: firstEx.id,
            setsDelta: 1,
          },
          {
            sessionId: upper1.id,
            action: 'add_exercise',
            exerciseId: 'ex_face_pull',
            setsDelta: 2,
            repRange: '12-15',
            insertPosition: 1,
          },
        ],
      }),
    });
    assert.equal(createdLayer.status, 201);
    assert.equal(createdLayer.data.items.length, 2);
    const addedFacePullItem = createdLayer.data.items.find((i) => i.action === 'add_exercise')!;
    assert.equal(addedFacePullItem.insertPosition, 1);

    // Ativa Camada 2 no plano e confirma ordem do exercício inserido (index 1) via API de IA
    const activated = await reqJson<{
      activeLayerId: string | null;
      activeLayerName: string | null;
      volume: { totalDirectSets: number };
      baseVolume: { totalDirectSets: number };
    }>('/api/workouts/plans/wp_starter_ul', {
      method: 'PATCH',
      body: JSON.stringify({ activeLayerId: createdLayer.data.id }),
    });
    assert.equal(activated.status, 200);
    assert.equal(activated.data.activeLayerId, createdLayer.data.id);
    assert.equal(activated.data.activeLayerName, 'Camada 2 — +Volume Upper');
    assert.equal(activated.data.baseVolume.totalDirectSets, baseSets);
    assert.equal(activated.data.volume.totalDirectSets, baseSets + 3);

    const aiLayer2 = await reqJson<{
      plans: Array<{
        sessions: Array<{ exercises: Array<{ name: string; sets: number }> }>;
      }>;
    }>('/api/ai/workouts?activeOnly=true');
    assert.equal(aiLayer2.status, 200);
    assert.equal(
      aiLayer2.data.plans[0].sessions[0].exercises[1].name,
      'Face Pull',
      'Added exercise must appear at chosen insertPosition (index 1)'
    );
    assert.equal(aiLayer2.data.plans[0].sessions[0].exercises[1].sets, 2);

    // Issue #12: Camada 3 construída cumulativamente sobre Camada 2 (somando +1 série no Face Pull vindo da Camada 2)
    const createdLayer3 = await reqJson<{ id: string; name: string }>(
      '/api/workouts/plans/wp_starter_ul/layers',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Camada 3 — +Volume sobre Camada 2',
          description: 'Escala em cima da Camada 2',
          items: [
            {
              sessionId: upper1.id,
              action: 'add_sets',
              sessionExerciseId: addedFacePullItem.id,
              setsDelta: 1,
            },
          ],
        }),
      }
    );
    assert.equal(createdLayer3.status, 201);

    const activatedLayer3 = await reqJson<{
      activeLayerId: string | null;
      volume: { totalDirectSets: number };
    }>('/api/workouts/plans/wp_starter_ul', {
      method: 'PATCH',
      body: JSON.stringify({ activeLayerId: createdLayer3.data.id }),
    });
    assert.equal(activatedLayer3.status, 200);
    assert.equal(activatedLayer3.data.volume.totalDirectSets, baseSets + 4);

    const aiLayer3 = await reqJson<{
      plans: Array<{
        sessions: Array<{ exercises: Array<{ name: string; sets: number }> }>;
      }>;
    }>('/api/ai/workouts?activeOnly=true');
    assert.equal(aiLayer3.data.plans[0].sessions[0].exercises[1].name, 'Face Pull');
    assert.equal(aiLayer3.data.plans[0].sessions[0].exercises[1].sets, 3);

    // Verifica que a consulta ?layerId=base continua retornando o volume da Camada 1 Base
    const baseVol = await reqJson<{ totalDirectSets: number }>(
      '/api/workouts/plans/wp_starter_ul/volume?layerId=base'
    );
    assert.equal(baseVol.status, 200);
    assert.equal(baseVol.data.totalDirectSets, baseSets);

    // Excluir Camada 3 e Camada 2 volta automaticamente para activeLayerId = null
    const del3 = await reqJson<{ deleted: string }>(
      `/api/workouts/layers/${createdLayer3.data.id}`,
      { method: 'DELETE' }
    );
    assert.equal(del3.status, 200);
    const del = await reqJson<{ deleted: string }>(
      `/api/workouts/layers/${createdLayer.data.id}`,
      { method: 'DELETE' }
    );
    assert.equal(del.status, 200);
    const afterDel = await reqJson<{ activeLayerId: string | null; volume: { totalDirectSets: number } }>(
      '/api/workouts/plans/wp_starter_ul'
    );
    assert.equal(afterDel.data.activeLayerId, null);
    assert.equal(afterDel.data.volume.totalDirectSets, baseSets);
  });

  it('supports active (vigente) diet, equivalent meal alternatives, timeline progressions and AI activeOnly filtering (issues #4, #6, #7, #8)', async () => {
    // Issue #6: Dieta vigente (ativa)
    const initialTpls = await reqJson<Array<{ id: string; active: boolean }>>('/api/diet/templates');
    assert.equal(initialTpls.status, 200);
    assert.equal(initialTpls.data.filter((t) => t.active).length, 1);

    const setVigente = await reqJson<{ id: string; active: boolean }>(
      '/api/diet/templates/dt_cutting_base',
      { method: 'PATCH', body: JSON.stringify({ active: true }) }
    );
    assert.equal(setVigente.status, 200);
    assert.equal(setVigente.data.active, true);

    const afterVigente = await reqJson<Array<{ id: string; active: boolean }>>('/api/diet/templates');
    assert.equal(afterVigente.data.filter((t) => t.active).length, 1);
    assert.equal(afterVigente.data.find((t) => t.active)?.id, 'dt_cutting_base');

    // Issue #4: API de contexto IA filtrando treino vigente + dieta vigente
    const aiDietActive = await reqJson<{ activeDietName: string; templates: Array<{ name: string; active: boolean }> }>(
      '/api/ai/diet?activeOnly=true'
    );
    assert.equal(aiDietActive.status, 200);
    assert.equal(aiDietActive.data.templates.length, 1);
    assert.equal(aiDietActive.data.templates[0].active, true);
    assert.equal(aiDietActive.data.activeDietName, aiDietActive.data.templates[0].name);

    const aiContextActive = await reqJson<{
      workouts: { plans: Array<{ active: boolean }> };
      diet: { templates: Array<{ active: boolean }> };
    }>('/api/ai/context?currentOnly=true');
    assert.equal(aiContextActive.status, 200);
    assert.equal(aiContextActive.data.workouts.plans.length, 1);
    assert.equal(aiContextActive.data.workouts.plans[0].active, true);
    assert.equal(aiContextActive.data.diet.templates.length, 1);
    assert.equal(aiContextActive.data.diet.templates[0].active, true);

    // Issue #7: Refeições equivalentes (substitutivas) não somam em dobro no total diário
    const cutBefore = await reqJson<{
      id: string;
      totals: { kcal: number };
      meals: Array<{
        id: string;
        name: string;
        suggestedTime: string | null;
        notes: string;
        items: Array<{ id: string; itemType: 'food' | 'recipe'; foodId: string | null; recipeId: string | null; grams: number; servings: number | null; notes: string }>;
      }>;
    }>('/api/diet/templates/dt_cutting_base');
    const kcalBeforeAlt = cutBefore.data.totals.kcal;
    const sampleFoodId = cutBefore.data.meals[1].items[0].foodId!;

    const withAlt = await reqJson<{
      totals: { kcal: number };
      meals: Array<{
        id: string;
        alternatives: Array<{ name: string; totals: { kcal: number }; deltaFromPrimary: { kcal: number } }>;
      }>;
    }>('/api/diet/templates/dt_cutting_base', {
      method: 'PATCH',
      body: JSON.stringify({
        meals: cutBefore.data.meals.map((m, idx) => ({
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
          ...(idx === 0
            ? {
                alternatives: [
                  {
                    name: 'Opção 2 — Equivalente rápida',
                    notes: 'Substituição para dias corridos',
                    items: [{ itemType: 'food', foodId: sampleFoodId, grams: 200 }],
                  },
                ],
              }
            : {}),
        })),
      }),
    });
    assert.equal(withAlt.status, 200);
    assert.equal(withAlt.data.totals.kcal, kcalBeforeAlt, 'Alternative meal must not inflate daily totals');
    assert.equal(withAlt.data.meals[0].alternatives.length, 1);
    assert.ok(withAlt.data.meals[0].alternatives[0].totals.kcal > 0);

    // Issue #8: Escalabilidade & timeline de progressões dentro da mesma dieta
    const prog = await reqJson<{
      currentStageLabel: string;
      totals: { kcal: number };
      revisions: Array<{
        id: string;
        versionNumber: number;
        label: string;
        totals: { kcal: number };
        deltaFromPrevious: { kcal: number } | null;
      }>;
    }>('/api/diet/templates/dt_cutting_base/progressions', {
      method: 'POST',
      body: JSON.stringify({
        initialBaselineLabel: 'Fase base — Cutting',
        label: 'Aporte +150g carbo',
        notes: 'Subindo calorias dentro da mesma dieta',
        meals: cutBefore.data.meals.map((m, idx) => ({
          id: m.id,
          name: m.name,
          suggestedTime: m.suggestedTime,
          notes: m.notes,
          items: m.items.map((i, iIdx) => ({
            id: i.id,
            itemType: i.itemType,
            foodId: i.foodId,
            recipeId: i.recipeId,
            grams: idx === 1 && iIdx === 0 ? i.grams + 300 : i.grams,
            servings: i.servings,
            notes: i.notes,
          })),
        })),
      }),
    });
    assert.equal(prog.status, 201);
    assert.equal(prog.data.currentStageLabel, 'Aporte +150g carbo');
    assert.equal(prog.data.revisions.length, 2);
    assert.equal(prog.data.revisions[0].label, 'Fase base — Cutting');
    assert.ok(prog.data.totals.kcal > kcalBeforeAlt);
    assert.ok((prog.data.revisions[1].deltaFromPrevious?.kcal ?? 0) > 0);

    // Troca direta de etapa ativa via activeRevisionId sem duplicar entradas na timeline
    const switched = await reqJson<{
      activeRevisionId: string | null;
      currentStageLabel: string;
      totals: { kcal: number };
      revisions: unknown[];
    }>('/api/diet/templates/dt_cutting_base', {
      method: 'PATCH',
      body: JSON.stringify({ activeRevisionId: prog.data.revisions[0].id }),
    });
    assert.equal(switched.status, 200);
    assert.equal(switched.data.activeRevisionId, prog.data.revisions[0].id);
    assert.equal(switched.data.currentStageLabel, 'Fase base — Cutting');
    assert.equal(switched.data.totals.kcal, prog.data.revisions[0].totals.kcal);
    assert.equal(switched.data.revisions.length, 2);

    // Restaurar Etapa #1 preserva o histórico (cria Etapa #3 com os macros da Base)
    const restored = await reqJson<{
      totals: { kcal: number };
      revisions: Array<{ versionNumber: number }>;
    }>(`/api/diet/templates/dt_cutting_base/revisions/${prog.data.revisions[0].id}/restore`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert.equal(restored.status, 200);
    assert.equal(restored.data.totals.kcal, prog.data.revisions[0].totals.kcal);
    assert.equal(restored.data.revisions.length, 3);

    // Confirma que equivalentes e timeline aparecem no Markdown da API de IA
    const aiDietMd = await (await fetch(`${baseUrl}/api/ai/diet.md?activeOnly=true`)).text();
    assert.ok(aiDietMd.includes('[VIGENTE]'));
    assert.ok(aiDietMd.includes('Opção equivalente — Opção 2 — Equivalente rápida'));
    assert.ok(aiDietMd.includes('Histórico / Timeline de progressões'));
  });

  it('calculates Mifflin-St Jeor energy expenditure and syncs profile as single source of truth', async () => {
    const updated = await reqJson<{
      sex: string;
      bodyWeightKg: number;
      bmrKcal: number;
      tdeeKcal: number;
      selectedSuggestion: { mode: string; suggestedKcal: number };
      nutritionGoals: { bodyWeightKg: number; targetKcal: number };
    }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Usuário Teste',
        sex: 'male',
        age: 25,
        heightCm: 180,
        bodyWeightKg: 80,
        activityFactor: 1.55,
        goalMode: 'cutting',
        weeklyWorkouts: 4,
        weeklyCardioSessions: 2,
        dailySteps: 8000,
        applySuggestionToGoals: true,
      }),
    });
    assert.equal(updated.status, 200);
    // 10*80 + 6.25*180 - 5*25 + 5 = 800 + 1125 - 125 + 5 = 1805
    assert.equal(updated.data.bmrKcal, 1805);
    // Math.round(1805 * 1.55) = 2798
    assert.equal(updated.data.tdeeKcal, 2798);
    assert.equal(updated.data.selectedSuggestion.mode, 'cutting');
    assert.equal(updated.data.nutritionGoals.bodyWeightKg, 80);
    assert.equal(updated.data.nutritionGoals.targetKcal, updated.data.selectedSuggestion.suggestedKcal);

    // Garante que /api/diet/goals reflete exatamente os mesmos valores (zero divergência)
    const goals = await reqJson<{ bodyWeightKg: number; targetKcal: number }>('/api/diet/goals');
    assert.equal(goals.status, 200);
    assert.equal(goals.data.bodyWeightKg, 80);
    assert.equal(goals.data.targetKcal, updated.data.selectedSuggestion.suggestedKcal);

    // Garante que a API de IA já inclui TMB e GET do perfil unificado
    const aiDietMd = await (await fetch(`${baseUrl}/api/ai/diet.md?activeOnly=true`)).text();
    assert.ok(aiDietMd.includes('Mifflin-St Jeor'));
    assert.ok(aiDietMd.includes('TMB: 1805 kcal'));
    assert.ok(aiDietMd.includes('GET (TDEE): 2798 kcal'));
  });

  it('tracks daily weight logs, supports fasting/notes without weight and bulk text import in DD/MM format', async () => {
    const bulkSample = [
      '29/11 - 74.3',
      '02/12 - 74.7 - creatina',
      '05/12 - 75.2',
      '08/12 - 75.9 - retido',
      '13/12 - 76.0 - jantar fora ontem',
      '15/12 - 76.05 ',
      '16/12 - 76.45',
      '18/12 - 75.3 - jantar fora ontem, peso estavel',
      '21/12 - nao pesei mas houve refeicao livre ',
      '22/12 - 76.4',
      '23/12 - 76.2',
      '23/12 - 76.4',
    ].join('\n');

    const imported = await reqJson<{
      importedCount: number;
      skippedLines: string[];
      history: {
        entries: Array<{ id: string; logDate: string; weightKg: number | null; fasting: boolean; notes: string }>;
        stats: {
          latestWeightKg: number | null;
          rollingAvg7d: number | null;
          weeklyDeltaKg: number | null;
          minWeightKg: number | null;
          maxWeightKg: number | null;
          totalEntries: number;
          weighedEntries: number;
        };
      };
    }>('/api/profile/weights/import', {
      method: 'POST',
      body: JSON.stringify({
        text: bulkSample,
        defaultFasting: true,
        syncCurrentWeight: true,
      }),
    });

    assert.equal(imported.status, 201);
    assert.equal(imported.data.importedCount, 12);
    assert.equal(imported.data.skippedLines.length, 0);
    assert.equal(imported.data.history.stats.totalEntries, 12);
    assert.equal(imported.data.history.stats.weighedEntries, 11);
    assert.equal(imported.data.history.stats.latestWeightKg, 76.4);
    assert.equal(imported.data.history.stats.minWeightKg, 74.3);
    assert.equal(imported.data.history.stats.maxWeightKg, 76.45);
    assert.ok(imported.data.history.stats.rollingAvg7d !== null);

    // Verifica dia sem pesagem preservado com observação
    const noWeightDay = imported.data.history.entries.find((e) => e.weightKg === null);
    assert.ok(noWeightDay);
    assert.ok(noWeightDay.notes.includes('refeicao livre'));

    // Verifica sincronização do peso mais recente com o Perfil e Dieta (fonte única)
    const profileAfter = await reqJson<{ bodyWeightKg: number }>('/api/profile');
    assert.equal(profileAfter.data.bodyWeightKg, 76.4);

    // Registro avulso sem jejum + exclusão
    const single = await reqJson<{ entries: Array<{ id: string; fasting: boolean }> }>(
      '/api/profile/weights',
      {
        method: 'POST',
        body: JSON.stringify({
          logDate: '2026-12-24',
          weightKg: 76.1,
          fasting: false,
          notes: 'Pós-almoço',
          syncCurrentWeight: false,
        }),
      }
    );
    assert.equal(single.status, 201);
    const added = single.data.entries.find((e) => !e.fasting)!;
    assert.ok(added);

    const afterDel = await reqJson<{ entries: unknown[] }>(`/api/profile/weights/${added.id}`, {
      method: 'DELETE',
    });
    assert.equal(afterDel.status, 200);
    assert.equal(afterDel.data.entries.length, 12);

    // Confirma presença do histórico de peso no Markdown da API de IA
    const aiDietMd = await (await fetch(`${baseUrl}/api/ai/diet.md?activeOnly=true`)).text();
    assert.ok(aiDietMd.includes('Evolução de peso'));
    assert.ok(aiDietMd.includes('Histórico recente de peso'));
  });

  it('supports 1-level folders for workouts and diets without deleting items when a folder is removed', async () => {
    // 1. Pastas de treinos
    const wFolder = await reqJson<{ id: string; name: string }>('/api/workouts/folders', {
      method: 'POST',
      body: JSON.stringify({ name: 'Planilhas de treino' }),
    });
    assert.equal(wFolder.status, 201);
    assert.equal(wFolder.data.name, 'Planilhas de treino');

    const wRenamed = await reqJson<{ id: string; name: string }>(
      `/api/workouts/folders/${wFolder.data.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Treinos principais' }),
      }
    );
    assert.equal(wRenamed.status, 200);
    assert.equal(wRenamed.data.name, 'Treinos principais');

    // Cria plano dentro da pasta e valida duplicação preservando folderId
    const wPlan = await reqJson<{ id: string; folderId: string | null }>('/api/workouts/plans', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Upper / Lower Teste',
        subtitle: 'Dentro da pasta',
        folderId: wFolder.data.id,
      }),
    });
    assert.equal(wPlan.status, 201);
    assert.equal(wPlan.data.folderId, wFolder.data.id);

    const wDup = await reqJson<{ id: string; folderId: string | null }>(
      `/api/workouts/plans/${wPlan.data.id}/duplicate`,
      { method: 'POST', body: JSON.stringify({ name: 'Cópia na pasta' }) }
    );
    assert.equal(wDup.status, 201);
    assert.equal(wDup.data.folderId, wFolder.data.id);

    // Pasta inexistente deve retornar 400
    const wInvalid = await reqJson<{ error: string }>(`/api/workouts/plans/${wPlan.data.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ folderId: 'wf_inexistente' }),
    });
    assert.equal(wInvalid.status, 400);

    // Excluir pasta mantém os planos existentes e limpa folderId para null
    const wFolderDel = await reqJson(`/api/workouts/folders/${wFolder.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(wFolderDel.status, 200);

    const wPlanAfter = await reqJson<{ id: string; folderId: string | null }>(
      `/api/workouts/plans/${wPlan.data.id}`
    );
    assert.equal(wPlanAfter.status, 200);
    assert.equal(wPlanAfter.data.folderId, null);

    // 2. Pastas de dietas
    const dFolder = await reqJson<{ id: string; name: string }>('/api/diet/folders', {
      method: 'POST',
      body: JSON.stringify({ name: 'Protocolos de cutting' }),
    });
    assert.equal(dFolder.status, 201);

    const dTpl = await reqJson<{ id: string; folderId: string | null }>('/api/diet/templates', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Cutting Pasta Teste',
        goalType: 'cutting',
        folderId: dFolder.data.id,
      }),
    });
    assert.equal(dTpl.status, 201);
    assert.equal(dTpl.data.folderId, dFolder.data.id);

    const dInvalid = await reqJson<{ error: string }>(`/api/diet/templates/${dTpl.data.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ folderId: 'df_inexistente' }),
    });
    assert.equal(dInvalid.status, 400);

    // Marcar dieta + etapa como ativa atomicamente em um único PATCH
    const dProg = await reqJson<{
      id: string;
      active: boolean;
      revisions: Array<{ id: string; label: string }>;
    }>(`/api/diet/templates/${dTpl.data.id}/progressions`, {
      method: 'POST',
      body: JSON.stringify({ label: 'Etapa 2' }),
    });
    assert.equal(dProg.status, 201);
    const firstRev = dProg.data.revisions[0]!;

    const dActivated = await reqJson<{
      id: string;
      active: boolean;
      activeRevisionId: string | null;
      currentStageLabel: string;
    }>(`/api/diet/templates/${dTpl.data.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: true, activeRevisionId: firstRev.id }),
    });
    assert.equal(dActivated.status, 200);
    assert.equal(dActivated.data.active, true);
    assert.equal(dActivated.data.activeRevisionId, firstRev.id);
    assert.equal(dActivated.data.currentStageLabel, firstRev.label);

    // Excluir pasta de dietas mantém o template na raiz
    const dFolderDel = await reqJson(`/api/diet/folders/${dFolder.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(dFolderDel.status, 200);

    const dTplAfter = await reqJson<{ id: string; folderId: string | null }>(
      `/api/diet/templates/${dTpl.data.id}`
    );
    assert.equal(dTplAfter.status, 200);
    assert.equal(dTplAfter.data.folderId, null);

    // Restaura dt_cutting_base como ativa para não interferir em asserções futuras
    await reqJson('/api/diet/templates/dt_cutting_base', {
      method: 'PATCH',
      body: JSON.stringify({ active: true }),
    });
  });
});
