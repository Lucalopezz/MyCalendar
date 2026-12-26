import type {
  Exercise,
  MuscleGroup,
  MuscleVolumeEntry,
  PlanVolumeSummary,
  SessionVolumeSummary,
  UpsertWorkoutLayerItemInput,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSessionExercise,
} from '@meu-espaco/shared';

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

export interface PreviewSessionExercise {
  key: string;
  name: string;
  sets: number;
  repRange: string;
  fromCurrentLayer: boolean;
  setsDeltaInCurrentLayer: number;
  originLayerName: string | null;
}

/**
 * Aplica cumulativamente as camadas de volume de um plano até `targetLayerId`
 * (ou `plan.activeLayerId` por padrão), respeitando a posição de inserção
 * (`insertPosition`) de cada exercício adicionado e preservando metadados visuais.
 */
export function buildEffectiveSessionsForPlan(
  plan: WorkoutPlan,
  targetLayerId: string | null = plan.activeLayerId
): EffectiveWorkoutSession[] {
  const sortedLayers = [...plan.layers].sort((a, b) => a.sortOrder - b.sortOrder);
  const targetIdx = targetLayerId
    ? sortedLayers.findIndex((l) => l.id === targetLayerId)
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
        const added: EffectiveSessionExercise = {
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
        };
        if (item.insertPosition !== null && item.insertPosition !== undefined) {
          const pos = Math.max(0, Math.min(session.exercises.length, item.insertPosition));
          session.exercises.splice(pos, 0, added);
        } else {
          session.exercises.push(added);
        }
      }
    }
  }

  for (const s of sessions) {
    s.exercises.forEach((ex, idx) => {
      ex.sortOrder = idx;
    });
    s.effectiveTotalSets = s.exercises.reduce((acc, e) => acc + e.sets, 0);
  }

  return sessions;
}

/**
 * Gera uma prévia instantânea da ordem final e das séries de uma sessão ao aplicar
 * os ajustes em rascunho da camada atual sobre o estado acumulado da camada anterior.
 */
export function previewSessionWithDraftItems(
  previousSession: EffectiveWorkoutSession,
  draftItems: UpsertWorkoutLayerItemInput[],
  currentLayerName: string,
  exerciseMap: Map<string, Exercise>
): PreviewSessionExercise[] {
  const list: PreviewSessionExercise[] = previousSession.exercises.map((e) => ({
    key: e.id,
    name: e.exercise?.name ?? e.exerciseId,
    sets: e.sets,
    repRange: e.repRange,
    fromCurrentLayer: false,
    setsDeltaInCurrentLayer: 0,
    originLayerName: e.addedByLayerName,
  }));

  const sessionDrafts = draftItems.filter((i) => i.sessionId === previousSession.id);
  for (let idx = 0; idx < sessionDrafts.length; idx++) {
    const item = sessionDrafts[idx];
    if (item.action === 'add_sets' && item.sessionExerciseId) {
      const target = list.find((e) => e.key === item.sessionExerciseId);
      if (target) {
        const delta = item.setsDelta ?? 1;
        target.sets = Math.max(1, target.sets + delta);
        target.setsDeltaInCurrentLayer += delta;
      }
    } else if (item.action === 'add_exercise' && item.exerciseId) {
      const ex = exerciseMap.get(item.exerciseId);
      const entry: PreviewSessionExercise = {
        key: item.id || `draft_${idx}`,
        name: ex?.name ?? item.exerciseId,
        sets: Math.max(1, item.setsDelta ?? 2),
        repRange: item.repRange || '8-12',
        fromCurrentLayer: true,
        setsDeltaInCurrentLayer: Math.max(1, item.setsDelta ?? 2),
        originLayerName: currentLayerName || 'Nova camada',
      };
      if (item.insertPosition !== null && item.insertPosition !== undefined) {
        const pos = Math.max(0, Math.min(list.length, item.insertPosition));
        list.splice(pos, 0, entry);
      } else {
        list.push(entry);
      }
    }
  }

  return list;
}

/**
 * Arredonda um número para duas casas decimais, mantendo paridade com o cálculo
 * de volume semanal do servidor.
 */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Classifica o volume semanal de um músculo frente à sua faixa-alvo (mínimo–máximo).
 */
function classifyStatus(sets: number, minSets: number, maxSets: number): 'below' | 'optimal' | 'above' {
  if (sets < minSets) return 'below';
  if (sets > maxSets) return 'above';
  return 'optimal';
}

/**
 * Calcula o resumo de volume semanal (`PlanVolumeSummary`) a partir das sessões
 * efetivas já montadas para uma camada pré-visualizada, permitindo alternar
 * camadas na interface sem alterar a camada ativa salva no banco.
 */
export function computePlanVolumeFromSessions(
  plan: WorkoutPlan,
  effectiveSessions: EffectiveWorkoutSession[],
  muscles: MuscleGroup[]
): PlanVolumeSummary {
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

  for (const session of effectiveSessions) {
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
