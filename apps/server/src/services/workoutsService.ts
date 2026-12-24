import type {
  Exercise,
  ExerciseSecondaryMuscle,
  MuscleGroup,
  MuscleVolumeEntry,
  PlanVolumeSummary,
  SessionVolumeSummary,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSessionExercise,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId, round2 } from '../http/utils.js';
import type { WorkoutsRepository } from '../repositories/workoutsRepo.js';

function classifyStatus(sets: number, minSets: number, maxSets: number): 'below' | 'optimal' | 'above' {
  if (sets < minSets) return 'below';
  if (sets > maxSets) return 'above';
  return 'optimal';
}

export function computePlanVolume(plan: WorkoutPlan, muscles: MuscleGroup[]): PlanVolumeSummary {
  const muscleMap = new Map(muscles.map((m) => [m.id, m]));
  const freqBySession = new Map<string, number>();

  for (const sessionId of Object.values(plan.weekSchedule)) {
    if (!sessionId) continue;
    freqBySession.set(sessionId, (freqBySession.get(sessionId) ?? 0) + 1);
  }

  const weeklyTotals = new Map<string, { direct: number; secondary: number }>();
  for (const m of muscles) {
    weeklyTotals.set(m.id, { direct: 0, secondary: 0 });
  }

  let totalDirectSets = 0;
  let sessionsPerWeek = 0;
  const bySession: SessionVolumeSummary[] = [];

  for (const session of plan.sessions) {
    const freq = freqBySession.get(session.id) ?? 0;
    sessionsPerWeek += freq;

    const sessionMuscles = new Map<string, { direct: number; secondary: number }>();
    let sessionSets = 0;

    for (const item of session.exercises) {
      sessionSets += item.sets;
      const ex = item.exercise;
      if (!ex) continue;

      const sPrim = sessionMuscles.get(ex.primaryMuscleId) ?? { direct: 0, secondary: 0 };
      sPrim.direct += item.sets;
      sessionMuscles.set(ex.primaryMuscleId, sPrim);

      if (freq > 0) {
        totalDirectSets += item.sets * freq;
        const wPrim = weeklyTotals.get(ex.primaryMuscleId);
        if (wPrim) wPrim.direct += item.sets * freq;
      }

      for (const sec of ex.secondaryMuscles) {
        const contrib = item.sets * sec.factor;
        const sSec = sessionMuscles.get(sec.muscleGroupId) ?? { direct: 0, secondary: 0 };
        sSec.secondary += contrib;
        sessionMuscles.set(sec.muscleGroupId, sSec);

        if (freq > 0) {
          const wSec = weeklyTotals.get(sec.muscleGroupId);
          if (wSec) wSec.secondary += contrib * freq;
        }
      }
    }

    bySession.push({
      sessionId: session.id,
      sessionName: session.name,
      frequencyPerWeek: freq,
      totalSets: sessionSets,
      byMuscle: Array.from(sessionMuscles.entries())
        .map(([muscleGroupId, v]) => ({
          muscleGroupId,
          muscleName: muscleMap.get(muscleGroupId)?.name ?? muscleGroupId,
          directSets: round2(v.direct),
          secondarySets: round2(v.secondary),
          totalSets: round2(v.direct + v.secondary),
        }))
        .sort((a, b) => b.totalSets - a.totalSets),
    });
  }

  const byMuscle: MuscleVolumeEntry[] = muscles.map((m) => {
    const v = weeklyTotals.get(m.id) ?? { direct: 0, secondary: 0 };
    const directSets = round2(v.direct);
    const secondarySets = round2(v.secondary);
    const totalSets = round2(directSets + secondarySets);
    return {
      muscleGroupId: m.id,
      muscleName: m.name,
      region: m.region,
      directSets,
      secondarySets,
      totalSets,
      minSets: m.minSets,
      maxSets: m.maxSets,
      statusDirect: classifyStatus(directSets, m.minSets, m.maxSets),
      statusTotal: classifyStatus(totalSets, m.minSets, m.maxSets),
    };
  });

  return {
    planId: plan.id,
    planName: plan.name,
    sessionsPerWeek,
    totalDirectSets: round2(totalDirectSets),
    byMuscle,
    bySession,
  };
}

export class WorkoutsService {
  constructor(private readonly repo: WorkoutsRepository) {}

  listMuscleGroups(): MuscleGroup[] {
    return this.repo.listMuscleGroups();
  }

  updateMuscleTargets(items: Array<{ id: string; minSets: number; maxSets: number }>): MuscleGroup[] {
    for (const item of items) {
      if (item.maxSets < item.minSets) {
        throw badRequest(`Faixa inválida para "${item.id}": máximo precisa ser >= mínimo.`);
      }
    }
    return this.repo.updateMuscleTargets(items);
  }

  listExercises(filters?: {
    search?: string;
    muscleId?: string;
    performedOnly?: boolean;
  }): Exercise[] {
    return this.repo.listExercises(filters);
  }

  createExercise(input: {
    id?: string;
    name: string;
    primaryMuscleId: string;
    secondaryMuscles?: ExerciseSecondaryMuscle[];
    equipment?: string;
    baseLoadKg?: number | null;
    defaultSets?: number;
    repRange?: string;
    notes?: string;
    performed?: boolean;
  }): Exercise {
    const muscles = new Set(this.repo.listMuscleGroups().map((m) => m.id));
    if (!muscles.has(input.primaryMuscleId)) {
      throw badRequest(`Grupamento muscular primário inválido: ${input.primaryMuscleId}`);
    }
    for (const sec of input.secondaryMuscles ?? []) {
      if (!muscles.has(sec.muscleGroupId)) {
        throw badRequest(`Grupamento muscular secundário inválido: ${sec.muscleGroupId}`);
      }
    }

    return this.repo.createExercise({
      id: input.id || makeId('ex'),
      name: input.name.trim(),
      primaryMuscleId: input.primaryMuscleId,
      secondaryMuscles: input.secondaryMuscles ?? [],
      equipment: (input.equipment ?? '').trim(),
      baseLoadKg: input.baseLoadKg ?? null,
      defaultSets: input.defaultSets ?? 3,
      repRange: input.repRange ?? '8-12',
      notes: (input.notes ?? '').trim(),
      performed: input.performed ?? true,
      isCustom: true,
    });
  }

  updateExercise(
    id: string,
    patch: {
      name?: string;
      primaryMuscleId?: string;
      secondaryMuscles?: ExerciseSecondaryMuscle[];
      equipment?: string;
      baseLoadKg?: number | null;
      defaultSets?: number;
      repRange?: string;
      notes?: string;
      performed?: boolean;
    }
  ): Exercise {
    const existing = this.repo.getExerciseById(id);
    if (!existing) throw notFound('Exercício não encontrado.');

    const updated: Exercise = {
      ...existing,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      primaryMuscleId: patch.primaryMuscleId ?? existing.primaryMuscleId,
      secondaryMuscles: patch.secondaryMuscles ?? existing.secondaryMuscles,
      equipment: patch.equipment !== undefined ? patch.equipment.trim() : existing.equipment,
      baseLoadKg: patch.baseLoadKg !== undefined ? patch.baseLoadKg : existing.baseLoadKg,
      defaultSets: patch.defaultSets ?? existing.defaultSets,
      repRange: patch.repRange ?? existing.repRange,
      notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
      performed: patch.performed ?? existing.performed,
    };
    return this.repo.updateExercise(updated);
  }

  deleteExercise(id: string): void {
    const ok = this.repo.deleteExercise(id);
    if (!ok) throw notFound('Exercício não encontrado.');
  }

  listPlans(): Array<WorkoutPlan & { volume: PlanVolumeSummary }> {
    const muscles = this.repo.listMuscleGroups();
    return this.repo.listPlans().map((p) => ({
      ...p,
      volume: computePlanVolume(p, muscles),
    }));
  }

  getPlan(id: string): WorkoutPlan & { volume: PlanVolumeSummary } {
    const plan = this.repo.getPlanById(id);
    if (!plan) throw notFound('Plano de treino não encontrado.');
    return {
      ...plan,
      volume: computePlanVolume(plan, this.repo.listMuscleGroups()),
    };
  }

  getPlanVolume(id: string): PlanVolumeSummary {
    const plan = this.repo.getPlanById(id);
    if (!plan) throw notFound('Plano de treino não encontrado.');
    return computePlanVolume(plan, this.repo.listMuscleGroups());
  }

  createPlan(input: {
    name: string;
    subtitle?: string;
    active?: boolean;
    weekSchedule?: Record<string, string | null>;
  }): WorkoutPlan & { volume: PlanVolumeSummary } {
    const created = this.repo.createPlan({
      id: makeId('wp'),
      name: input.name.trim(),
      subtitle: (input.subtitle ?? '').trim(),
      active: Boolean(input.active),
      weekSchedule: input.weekSchedule ?? {},
    });
    return this.getPlan(created.id);
  }

  updatePlan(
    id: string,
    patch: {
      name?: string;
      subtitle?: string;
      active?: boolean;
      weekSchedule?: Record<string, string | null>;
    }
  ): WorkoutPlan & { volume: PlanVolumeSummary } {
    const updated = this.repo.updatePlan(id, patch);
    if (!updated) throw notFound('Plano de treino não encontrado.');
    return this.getPlan(id);
  }

  duplicatePlan(id: string, name?: string): WorkoutPlan & { volume: PlanVolumeSummary } {
    const orig = this.repo.getPlanById(id);
    if (!orig) throw notFound('Plano de treino não encontrado.');

    const newPlanId = makeId('wp');
    this.repo.createPlan({
      id: newPlanId,
      name: name?.trim() || `${orig.name} (Cópia)`,
      subtitle: orig.subtitle,
      active: false,
      weekSchedule: {},
    });

    const sessionIdMap = new Map<string, string>();
    for (const s of orig.sessions) {
      const newSessionId = makeId('ws');
      sessionIdMap.set(s.id, newSessionId);
      this.repo.createSession(newPlanId, {
        id: newSessionId,
        name: s.name,
        subtitle: s.subtitle,
        color: s.color,
        exercises: s.exercises.map((e, idx) => ({
          id: makeId('wse'),
          exerciseId: e.exerciseId,
          sets: e.sets,
          repRange: e.repRange,
          baseLoadKg: e.baseLoadKg,
          restSeconds: e.restSeconds,
          notes: e.notes,
          sortOrder: idx,
        })),
      });
    }

    const mappedSchedule: Record<string, string | null> = {};
    for (const [dayKey, sid] of Object.entries(orig.weekSchedule)) {
      mappedSchedule[dayKey] = sid ? (sessionIdMap.get(sid) ?? null) : null;
    }
    this.repo.updatePlan(newPlanId, { weekSchedule: mappedSchedule });
    return this.getPlan(newPlanId);
  }

  deletePlan(id: string): void {
    const ok = this.repo.deletePlan(id);
    if (!ok) throw notFound('Plano de treino não encontrado.');
  }

  createSession(
    planId: string,
    input: {
      name: string;
      subtitle?: string;
      color?: string;
      exercises?: Array<{
        id?: string;
        exerciseId: string;
        sets?: number;
        repRange?: string;
        baseLoadKg?: number | null;
        restSeconds?: number;
        notes?: string;
        sortOrder?: number;
      }>;
    }
  ): WorkoutSession {
    if (!this.repo.getPlanById(planId)) throw notFound('Plano de treino não encontrado.');
    const exercises: WorkoutSessionExercise[] = (input.exercises ?? []).map((e, idx) => ({
      id: e.id || makeId('wse'),
      exerciseId: e.exerciseId,
      sets: e.sets ?? 3,
      repRange: e.repRange ?? '8-12',
      baseLoadKg: e.baseLoadKg ?? null,
      restSeconds: e.restSeconds ?? 90,
      notes: (e.notes ?? '').trim(),
      sortOrder: e.sortOrder ?? idx,
    }));
    return this.repo.createSession(planId, {
      id: makeId('ws'),
      name: input.name.trim(),
      subtitle: (input.subtitle ?? '').trim(),
      color: input.color || '#0b8043',
      exercises,
    });
  }

  updateSession(
    sessionId: string,
    patch: {
      name?: string;
      subtitle?: string;
      color?: string;
      sortOrder?: number;
      exercises?: Array<{
        id?: string;
        exerciseId: string;
        sets?: number;
        repRange?: string;
        baseLoadKg?: number | null;
        restSeconds?: number;
        notes?: string;
        sortOrder?: number;
      }>;
    }
  ): WorkoutSession {
    const mappedExercises = patch.exercises?.map((e, idx) => ({
      id: e.id || makeId('wse'),
      exerciseId: e.exerciseId,
      sets: e.sets ?? 3,
      repRange: e.repRange ?? '8-12',
      baseLoadKg: e.baseLoadKg ?? null,
      restSeconds: e.restSeconds ?? 90,
      notes: (e.notes ?? '').trim(),
      sortOrder: e.sortOrder ?? idx,
    }));

    const updated = this.repo.updateSession(sessionId, {
      ...patch,
      exercises: mappedExercises,
    });
    if (!updated) throw notFound('Sessão de treino não encontrada.');
    return updated;
  }

  deleteSession(sessionId: string): void {
    const ok = this.repo.deleteSession(sessionId);
    if (!ok) throw notFound('Sessão de treino não encontrada.');
  }

  getSessionWithPlan(sessionId: string): { session: WorkoutSession; planName: string } | null {
    return this.repo.getSessionById(sessionId);
  }
}
