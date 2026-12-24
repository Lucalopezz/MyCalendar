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

  it('seeds 16 muscle groups, real exercise catalog and 4 real splits with fractional volume', async () => {
    const musclesRes = await reqJson<Array<{ id: string }>>('/api/workouts/muscles');
    assert.equal(musclesRes.status, 200);
    assert.equal(musclesRes.data.length, 16);

    const exRes = await reqJson<Array<{ id: string; performed: boolean }>>('/api/workouts/exercises');
    assert.equal(exRes.status, 200);
    assert.equal(exRes.data.length, 139);
    assert.equal(exRes.data.filter((e) => e.performed).length, 82);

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
    assert.equal(plansRes.data.length, 4);

    const ulPlan = plansRes.data.find((p) => p.id === 'wp_ul_atual')!;
    assert.equal(ulPlan.volume.sessionsPerWeek, 4);

    // Direct triceps sets in Current U/L = 2 (Upper 1) + 2 (Upper 2) = 4; plus secondary 0.5 sets from presses
    const triceps = ulPlan.volume.byMuscle.find((m) => m.muscleGroupId === 'triceps')!;
    assert.equal(triceps.directSets, 4);
    assert.ok(triceps.secondarySets > 0, 'Secondary muscles should receive fractional 0.5 sets');
    assert.equal(triceps.totalSets, triceps.directSets + triceps.secondarySets);

    // Chest direct sets in Current U/L = 2 + 2 (Upper 1) + 3 (Upper 2) = 7
    const chest = ulPlan.volume.byMuscle.find((m) => m.muscleGroupId === 'peito')!;
    assert.equal(chest.directSets, 7);

    const dup = await reqJson<{ id: string; sessions: Array<{ id: string }> }>(`/api/workouts/plans/${ulPlan.id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Upper/Lower Deload' }),
    });
    assert.equal(dup.status, 201);
    assert.equal(dup.data.sessions.length, 4);
  });

  it('searches 597 TACO foods offline via FTS5 and seeds all 4 real diet progression templates', async () => {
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

    // Real 4 diet templates: Cutting 1 < Inc 1, Redistribuição < Inc 2
    const tpls = await reqJson<Array<{ id: string; name: string; totals: { kcal: number; proteinG: number }; perKg: { proteinG: number } }>>('/api/diet/templates');
    assert.equal(tpls.status, 200);
    assert.equal(tpls.data.length, 4);

    const cut1 = tpls.data.find((t) => t.id === 'dt_cutting_1')!;
    const inc1 = tpls.data.find((t) => t.id === 'dt_cutting_inc1')!;
    const redist = tpls.data.find((t) => t.id === 'dt_redist_prot')!;
    const inc2 = tpls.data.find((t) => t.id === 'dt_inc2')!;

    assert.ok(inc1.totals.kcal > cut1.totals.kcal, 'Incremento 1 should have more kcal than Cutting 1');
    assert.ok(inc2.totals.kcal > redist.totals.kcal, 'Incremento 2 should have more kcal than Redistribuição');
    assert.ok(redist.totals.proteinG < inc1.totals.proteinG, 'Redistribuição adjusts protein downward vs Cutting 1 + Inc 1');
  });

  it('integrates calendar routines, real workout sessions and real diet templates per weekday', async () => {
    const overview = await reqJson<{ days: Array<{ dayKey: string; workoutSessionId: string | null; dietTemplateId: string | null; dietSource: string }> }>('/api/integration/week');
    assert.equal(overview.status, 200);
    assert.equal(overview.data.days.length, 7);

    const seg = overview.data.days.find((d) => d.dayKey === 'seg')!;
    assert.equal(seg.workoutSessionId, 'ws_ul_u1');
    assert.equal(seg.dietTemplateId, 'dt_inc2');
    assert.equal(seg.dietSource, 'routine_default');

    const updated = await reqJson<{ dietTemplate: { id: string } | null; dietSource: string }>('/api/integration/day/seg', {
      method: 'PATCH',
      body: JSON.stringify({ dietTemplateId: 'dt_cutting_1' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.dietTemplate?.id, 'dt_cutting_1');
    assert.equal(updated.data.dietSource, 'override');
  });

  it('exposes read-only AI consultation endpoints in JSON and Markdown', async () => {
    const manifest = await reqJson<{ mode: string; endpoints: Array<{ name: string; jsonUrl: string; markdownUrl: string }> }>('/api/ai');
    assert.equal(manifest.status, 200);
    assert.equal(manifest.data.mode, 'read-only');
    assert.equal(manifest.data.endpoints.length, 4);

    const workoutsJson = await reqJson<{ activePlanName: string; plans: Array<{ name: string; sessions: unknown[] }>; exerciseCatalog?: unknown[] }>('/api/ai/workouts?activeOnly=true&includeCatalog=true');
    assert.equal(workoutsJson.status, 200);
    assert.equal(workoutsJson.data.activePlanName, 'Upper / Lower (Atual — Dez 2026)');
    assert.equal(workoutsJson.data.plans.length, 1);
    assert.ok((workoutsJson.data.exerciseCatalog?.length ?? 0) >= 130);

    const workoutsMdRes = await fetch(`${baseUrl}/api/ai/workouts.md`);
    assert.equal(workoutsMdRes.status, 200);
    assert.ok((workoutsMdRes.headers.get('content-type') || '').includes('text/markdown'));
    const workoutsMd = await workoutsMdRes.text();
    assert.ok(workoutsMd.includes('# Treinos — Meu Espaço'));
    assert.ok(workoutsMd.includes('Upper / Lower (Atual — Dez 2026)'));

    const dietJson = await reqJson<{ templates: Array<{ name: string }> }>('/api/ai/diet');
    assert.equal(dietJson.status, 200);
    assert.equal(dietJson.data.templates.length, 4);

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
});
