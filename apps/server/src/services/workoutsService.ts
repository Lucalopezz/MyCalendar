import type {
  CreateExerciseInput,
  CreateWorkoutPlanInput,
  CreateWorkoutSessionInput,
  Exercise,
  ExerciseSearchFilters,
  MuscleGroup,
  PlanVolumeSummary,
  SessionWithPlanName,
  UpdateExerciseInput,
  UpdateMuscleTargetsInput,
  UpdateWorkoutPlanInput,
  UpdateWorkoutSessionInput,
  WorkoutPlanWithVolume,
  WorkoutSession,
  WorkoutSessionExercise,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId } from '../http/utils.js';
import type { WorkoutsRepository } from '../repositories/workoutsRepo.js';
import { computePlanVolume } from '../utils/workoutVolume.js';

export class WorkoutsService {
  constructor(private readonly repo: WorkoutsRepository) {}

  listMuscleGroups(): MuscleGroup[] {
    return this.repo.listMuscleGroups();
  }

  updateMuscleTargets(items: UpdateMuscleTargetsInput): MuscleGroup[] {
    for (const item of items) {
      if (item.maxSets < item.minSets) {
        throw badRequest(`Faixa inválida para "${item.id}": máximo precisa ser >= mínimo.`);
      }
    }
    return this.repo.updateMuscleTargets(items);
  }

  listExercises(filters?: ExerciseSearchFilters): Exercise[] {
    return this.repo.listExercises(filters);
  }

  createExercise(input: CreateExerciseInput): Exercise {
    const muscles = new Set(this.repo.listMuscleGroups().map((m) => m.id));
    if (!muscles.has(input.primaryMuscleId)) {
      throw badRequest(`Grupamento muscular primário inválido: ${input.primaryMuscleId}`);
    }
    const secondaryMuscles = (input.secondaryMuscles ?? []).map((sec) => {
      if (!muscles.has(sec.muscleGroupId)) {
        throw badRequest(`Grupamento muscular secundário inválido: ${sec.muscleGroupId}`);
      }
      return {
        muscleGroupId: sec.muscleGroupId,
        factor: sec.factor ?? 0.5,
      };
    });

    return this.repo.createExercise({
      id: input.id || makeId('ex'),
      name: input.name.trim(),
      primaryMuscleId: input.primaryMuscleId,
      secondaryMuscles,
      equipment: (input.equipment ?? '').trim(),
      baseLoadKg: input.baseLoadKg ?? null,
      defaultSets: input.defaultSets ?? 3,
      repRange: input.repRange ?? '8-12',
      notes: (input.notes ?? '').trim(),
      performed: input.performed ?? true,
      isCustom: true,
    });
  }

  updateExercise(id: string, patch: UpdateExerciseInput): Exercise {
    const existing = this.repo.getExerciseById(id);
    if (!existing) throw notFound('Exercício não encontrado.');

    const updated: Exercise = {
      ...existing,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      primaryMuscleId: patch.primaryMuscleId ?? existing.primaryMuscleId,
      secondaryMuscles: patch.secondaryMuscles
        ? patch.secondaryMuscles.map((sec) => ({
            muscleGroupId: sec.muscleGroupId,
            factor: sec.factor ?? 0.5,
          }))
        : existing.secondaryMuscles,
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

  listPlans(): WorkoutPlanWithVolume[] {
    const muscles = this.repo.listMuscleGroups();
    return this.repo.listPlans().map((p) => ({
      ...p,
      volume: computePlanVolume(p, muscles),
    }));
  }

  getPlan(id: string): WorkoutPlanWithVolume {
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

  createPlan(input: CreateWorkoutPlanInput): WorkoutPlanWithVolume {
    const created = this.repo.createPlan({
      id: makeId('wp'),
      name: input.name.trim(),
      subtitle: (input.subtitle ?? '').trim(),
      active: Boolean(input.active),
      weekSchedule: input.weekSchedule ?? {},
    });
    return this.getPlan(created.id);
  }

  updatePlan(id: string, patch: UpdateWorkoutPlanInput): WorkoutPlanWithVolume {
    const updated = this.repo.updatePlan(id, patch);
    if (!updated) throw notFound('Plano de treino não encontrado.');
    return this.getPlan(id);
  }

  /**
   * Clona um plano de treino completo com novas sessões, novos exercícios de sessão
   * e o mapeamento da agenda semanal remapeado para os novos IDs de sessão.
   */
  duplicatePlan(id: string, name?: string): WorkoutPlanWithVolume {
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

  createSession(planId: string, input: CreateWorkoutSessionInput): WorkoutSession {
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

  updateSession(sessionId: string, patch: UpdateWorkoutSessionInput): WorkoutSession {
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

  getSessionWithPlan(sessionId: string): SessionWithPlanName | null {
    return this.repo.getSessionById(sessionId);
  }
}
