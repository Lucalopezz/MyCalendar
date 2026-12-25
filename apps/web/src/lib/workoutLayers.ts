import type { WorkoutPlan, WorkoutSession, WorkoutSessionExercise } from '@meu-espaco/shared';

export interface EffectiveSessionExercise extends WorkoutSessionExercise {
  baseSets: number;
  setsDeltaFromBase: number;
  addedByLayerName: string | null;
}

export interface EffectiveWorkoutSession extends Omit<WorkoutSession, 'exercises'> {
  exercises: EffectiveSessionExercise[];
  baseTotalSets: number;
  effectiveTotalSets: number;
}

/**
 * Aplica cumulativamente as camadas de volume de um plano até `activeLayerId`
 * para renderização no frontend, preservando metadados visuais de quantas séries
 * foram somadas sobre a base e quais exercícios vieram de camadas superiores.
 */
export function buildEffectiveSessionsForPlan(plan: WorkoutPlan): EffectiveWorkoutSession[] {
  const sortedLayers = [...plan.layers].sort((a, b) => a.sortOrder - b.sortOrder);
  const targetIdx = plan.activeLayerId
    ? sortedLayers.findIndex((l) => l.id === plan.activeLayerId)
    : -1;
  const activeLayers = targetIdx >= 0 ? sortedLayers.slice(0, targetIdx + 1) : [];

  const sessions: EffectiveWorkoutSession[] = plan.sessions.map((s) => {
    const baseTotalSets = s.exercises.reduce((acc, e) => acc + e.sets, 0);
    return {
      ...s,
      baseTotalSets,
      effectiveTotalSets: baseTotalSets,
      exercises: s.exercises.map((e) => ({
        ...e,
        baseSets: e.sets,
        setsDeltaFromBase: 0,
        addedByLayerName: null,
      })),
    };
  });

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  for (const layer of activeLayers) {
    for (const item of layer.items) {
      const session = sessionMap.get(item.sessionId);
      if (!session) continue;

      if (item.action === 'add_sets' && item.sessionExerciseId) {
        const target = session.exercises.find((e) => e.id === item.sessionExerciseId);
        if (target) {
          target.sets = Math.max(1, target.sets + item.setsDelta);
          target.setsDeltaFromBase = target.sets - target.baseSets;
        }
      } else if (item.action === 'add_exercise' && item.exerciseId) {
        session.exercises.push({
          id: item.id,
          exerciseId: item.exerciseId,
          sets: Math.max(1, item.setsDelta),
          repRange: item.repRange || '8-12',
          baseLoadKg: item.baseLoadKg ?? null,
          restSeconds: item.restSeconds ?? 90,
          notes: item.notes,
          sortOrder: session.exercises.length,
          exercise: item.exercise,
          baseSets: 0,
          setsDeltaFromBase: Math.max(1, item.setsDelta),
          addedByLayerName: layer.name,
        });
      }
    }
  }

  for (const s of sessions) {
    s.effectiveTotalSets = s.exercises.reduce((acc, e) => acc + e.sets, 0);
  }

  return sessions;
}
