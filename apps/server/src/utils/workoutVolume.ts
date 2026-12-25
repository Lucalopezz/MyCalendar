import type {
  MuscleGroup,
  MuscleVolumeEntry,
  PlanVolumeSummary,
  SessionVolumeSummary,
  WorkoutPlan,
  WorkoutSession,
} from '@meu-espaco/shared';
import { round2 } from '../http/utils.js';

/**
 * Aplica cumulativamente as camadas de escalabilidade de volume de um plano
 * (da primeira camada extra até `targetLayerId`) sobre as sessões base.
 * Quando `targetLayerId` é nulo, retorna o plano na Camada 1 (Base) sem alterações.
 */
export function applyVolumeLayersToPlan(
  plan: WorkoutPlan,
  targetLayerId: string | null = plan.activeLayerId
): WorkoutPlan {
  if (!targetLayerId || plan.layers.length === 0) return plan;

  const sortedLayers = [...plan.layers].sort((a, b) => a.sortOrder - b.sortOrder);
  const targetIdx = sortedLayers.findIndex((l) => l.id === targetLayerId);
  if (targetIdx === -1) return plan;

  const activeLayers = sortedLayers.slice(0, targetIdx + 1);
  const sessions: WorkoutSession[] = plan.sessions.map((s) => ({
    ...s,
    exercises: s.exercises.map((e) => ({ ...e })),
  }));
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  for (const layer of activeLayers) {
    for (const item of layer.items) {
      const session = sessionMap.get(item.sessionId);
      if (!session) continue;

      if (item.action === 'add_sets' && item.sessionExerciseId) {
        const targetEx = session.exercises.find((e) => e.id === item.sessionExerciseId);
        if (targetEx) {
          targetEx.sets = Math.max(1, targetEx.sets + item.setsDelta);
          if (item.notes) {
            targetEx.notes = targetEx.notes
              ? `${targetEx.notes} · [${layer.name}] ${item.notes}`
              : `[${layer.name}] ${item.notes}`;
          }
        }
      } else if (item.action === 'add_exercise' && item.exerciseId) {
        const addedExercise = {
          id: item.id,
          exerciseId: item.exerciseId,
          sets: Math.max(1, item.setsDelta),
          repRange: item.repRange || '8-12',
          baseLoadKg: item.baseLoadKg ?? null,
          restSeconds: item.restSeconds ?? 90,
          notes: item.notes ? `[${layer.name}] ${item.notes}` : `[${layer.name}]`,
          sortOrder: session.exercises.length,
          exercise: item.exercise,
        };
        if (item.insertPosition !== null && item.insertPosition !== undefined) {
          const pos = Math.max(0, Math.min(session.exercises.length, item.insertPosition));
          session.exercises.splice(pos, 0, addedExercise);
        } else {
          session.exercises.push(addedExercise);
        }
      }
    }
  }

  for (const session of sessions) {
    session.exercises.forEach((ex, idx) => {
      ex.sortOrder = idx;
    });
  }

  return {
    ...plan,
    sessions,
  };
}

/**
 * Classifica um volume semanal de séries em relação à faixa alvo (mínimo–máximo)
 * de um grupamento muscular.
 */
export function classifyVolumeStatus(
  sets: number,
  minSets: number,
  maxSets: number
): 'below' | 'optimal' | 'above' {
  if (sets < minSets) return 'below';
  if (sets > maxSets) return 'above';
  return 'optimal';
}

/**
 * Calcula o volume semanal de um plano de treino (séries diretas 1.0×,
 * séries secundárias ponderadas pelo fator de cada músculo e total fracionado),
 * tanto consolidado por grupamento muscular quanto detalhado por sessão.
 */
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
      statusDirect: classifyVolumeStatus(directSets, m.minSets, m.maxSets),
      statusTotal: classifyVolumeStatus(totalSets, m.minSets, m.maxSets),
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
