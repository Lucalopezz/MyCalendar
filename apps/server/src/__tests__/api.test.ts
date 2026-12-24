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

    // Create + duplicate + add block + delete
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

    // Markdown export
    const mdRes = await fetch(`${baseUrl}/api/export/summary`);
    assert.equal(mdRes.status, 200);
    const mdText = await mdRes.text();
    assert.match(mdText, /Cronograma de Rotinas/);
  });

  it('seeds 16 muscle groups, 127 exercises and computes direct vs fractional weekly volume', async () => {
    const musclesRes = await reqJson<Array<{ id: string }>>('/api/workouts/muscles');
    assert.equal(musclesRes.status, 200);
    assert.equal(musclesRes.data.length, 16);

    const exRes = await reqJson<Array<{ id: string; performed: boolean }>>('/api/workouts/exercises');
    assert.equal(exRes.status, 200);
    assert.equal(exRes.data.length, 127);
    assert.ok(exRes.data.filter((e) => e.performed).length === 70);

    // Check active plan volume (Upper/Lower 4x)
    const plansRes = await reqJson<Array<{ id: string; name: string; volume: { sessionsPerWeek: number; byMuscle: Array<{ muscleGroupId: string; directSets: number; secondarySets: number; totalSets: number }> } }>>('/api/workouts/plans');
    assert.equal(plansRes.status, 200);
    assert.ok(plansRes.data.length >= 2);
    const ulPlan = plansRes.data.find((p) => p.id === 'wp_ul4')!;
    assert.equal(ulPlan.volume.sessionsPerWeek, 4);

    // Triceps gets direct sets (3+3=6) + secondary sets from chest & shoulder presses (>0)
    const triceps = ulPlan.volume.byMuscle.find((m) => m.muscleGroupId === 'triceps')!;
    assert.equal(triceps.directSets, 6);
    assert.ok(triceps.secondarySets > 0, 'Secondary muscles should receive fractional 0.5 sets');
    assert.equal(triceps.totalSets, triceps.directSets + triceps.secondarySets);

    // Duplicate plan
    const dup = await reqJson<{ id: string; sessions: Array<{ id: string }> }>(`/api/workouts/plans/${ulPlan.id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Upper/Lower Deload' }),
    });
    assert.equal(dup.status, 201);
    assert.equal(dup.data.sessions.length, 4);
  });

  it('searches 597 TACO foods offline via FTS5 (accent-insensitive) and computes recipes & diet templates', async () => {
    // Accent-insensitive FTS5 search
    const feijaoRes = await reqJson<Array<{ name: string; source: string }>>('/api/diet/foods?q=feijao%20carioca');
    assert.equal(feijaoRes.status, 200);
    assert.ok(feijaoRes.data.length > 0, 'FTS5 should find Feijão carioca without accent');
    assert.match(feijaoRes.data[0].name.toLowerCase(), /feij/);

    const frangoRes = await reqJson<Array<{ id: string; kcal: number; proteinG: number }>>('/api/diet/foods?q=frango%20peito%20grelhado');
    assert.equal(frangoRes.status, 200);
    assert.ok(frangoRes.data.length > 0);
    assert.ok(frangoRes.data[0].proteinG > 25);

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

    // Diet templates + perKg
    const tpls = await reqJson<Array<{ id: string; totals: { kcal: number; proteinG: number }; perKg: { proteinG: number } }>>('/api/diet/templates');
    assert.equal(tpls.status, 200);
    assert.ok(tpls.data.length >= 2);
    assert.ok(tpls.data[0].totals.kcal > 1000);
    assert.ok(tpls.data[0].perKg.proteinG > 1);
  });

  it('integrates calendar routines, workout sessions and diet templates per weekday', async () => {
    const overview = await reqJson<{ days: Array<{ dayKey: string; workoutSessionId: string | null; dietTemplateId: string | null; dietSource: string }> }>('/api/integration/week');
    assert.equal(overview.status, 200);
    assert.equal(overview.data.days.length, 7);

    const seg = overview.data.days.find((d) => d.dayKey === 'seg')!;
    assert.equal(seg.workoutSessionId, 'ws_ul_a');
    assert.equal(seg.dietTemplateId, 'dt_treino_cut');
    assert.equal(seg.dietSource, 'routine_default');

    // Override diet on Monday
    const updated = await reqJson<{ dietTemplate: { id: string } | null; dietSource: string }>('/api/integration/day/seg', {
      method: 'PATCH',
      body: JSON.stringify({ dietTemplateId: 'dt_descanso_cut' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.dietTemplate?.id, 'dt_descanso_cut');
    assert.equal(updated.data.dietSource, 'override');
  });
});
