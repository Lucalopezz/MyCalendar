import type {
  CreateExerciseInput,
  CreateWorkoutFolderInput,
  CreateWorkoutLayerInput,
  CreateWorkoutPlanInput,
  CreateWorkoutSessionInput,
  Exercise,
  ExerciseSearchFilters,
  MuscleGroup,
  PlanVolumeSummary,
  SessionWithPlanName,
  UpdateExerciseInput,
  UpdateMuscleTargetsInput,
  UpdateWorkoutFolderInput,
  UpdateWorkoutLayerInput,
  UpdateWorkoutPlanInput,
  UpdateWorkoutSessionInput,
  UpsertWorkoutLayerItemInput,
  WorkoutFolder,
  WorkoutLayerItem,
  WorkoutPlan,
  WorkoutPlanWithVolume,
  WorkoutSession,
  WorkoutSessionExercise,
  WorkoutVolumeLayer,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId } from '../http/utils.js';
import type { WorkoutsRepository } from '../repositories/workoutsRepo.js';
import { applyVolumeLayersToPlan, computePlanVolume } from '../utils/workoutVolume.js';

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

  listFolders(): WorkoutFolder[] {
    return this.repo.listFolders();
  }

  createFolder(input: CreateWorkoutFolderInput): WorkoutFolder {
    return this.repo.createFolder({
      id: makeId('wf'),
      name: input.name.trim(),
    });
  }

  updateFolder(id: string, patch: UpdateWorkoutFolderInput): WorkoutFolder {
    const updated = this.repo.updateFolder(id, {
      name: patch.name !== undefined ? patch.name.trim() : undefined,
      sortOrder: patch.sortOrder,
    });
    if (!updated) throw notFound('Pasta de treinos não encontrada.');
    return updated;
  }

  deleteFolder(id: string): void {
    const ok = this.repo.deleteFolder(id);
    if (!ok) throw notFound('Pasta de treinos não encontrada.');
  }

  listPlans(): WorkoutPlanWithVolume[] {
    const muscles = this.repo.listMuscleGroups();
    return this.repo.listPlans().map((p) => this.hydratePlanVolume(p, muscles));
  }

  getPlan(id: string): WorkoutPlanWithVolume {
    const plan = this.repo.getPlanById(id);
    if (!plan) throw notFound('Plano de treino não encontrado.');
    return this.hydratePlanVolume(plan, this.repo.listMuscleGroups());
  }

  getPlanVolume(id: string, layerId?: string | null): PlanVolumeSummary {
    const plan = this.repo.getPlanById(id);
    if (!plan) throw notFound('Plano de treino não encontrado.');
    const targetLayerId = layerId !== undefined ? layerId : plan.activeLayerId;
    const effective = applyVolumeLayersToPlan(plan, targetLayerId);
    return computePlanVolume(effective, this.repo.listMuscleGroups());
  }

  createPlan(input: CreateWorkoutPlanInput): WorkoutPlanWithVolume {
    if (input.folderId && !this.repo.getFolderById(input.folderId)) {
      throw badRequest('Pasta de treinos selecionada não existe.');
    }
    const created = this.repo.createPlan({
      id: makeId('wp'),
      name: input.name.trim(),
      subtitle: (input.subtitle ?? '').trim(),
      active: Boolean(input.active),
      activeLayerId: input.activeLayerId ?? null,
      folderId: input.folderId ?? null,
      weekSchedule: input.weekSchedule ?? {},
    });
    return this.getPlan(created.id);
  }

  updatePlan(id: string, patch: UpdateWorkoutPlanInput): WorkoutPlanWithVolume {
    if (patch.folderId && !this.repo.getFolderById(patch.folderId)) {
      throw badRequest('Pasta de treinos selecionada não existe.');
    }
    if (patch.activeLayerId) {
      const plan = this.repo.getPlanById(id);
      if (!plan) throw notFound('Plano de treino não encontrado.');
      const layerExists = plan.layers.some((l) => l.id === patch.activeLayerId);
      if (!layerExists) {
        throw badRequest('Camada de volume selecionada não pertence a este plano.');
      }
    }
    const updated = this.repo.updatePlan(id, patch);
    if (!updated) throw notFound('Plano de treino não encontrado.');
    return this.getPlan(id);
  }

  /**
   * Clona um plano de treino completo com novas sessões, novos exercícios de sessão,
   * camadas de volume remapeadas e agenda semanal apontando para os novos IDs.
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
      activeLayerId: null,
      folderId: orig.folderId,
      weekSchedule: {},
    });

    const sessionIdMap = new Map<string, string>();
    const sessionExerciseIdMap = new Map<string, string>();
    for (const s of orig.sessions) {
      const newSessionId = makeId('ws');
      sessionIdMap.set(s.id, newSessionId);
      this.repo.createSession(newPlanId, {
        id: newSessionId,
        name: s.name,
        subtitle: s.subtitle,
        color: s.color,
        exercises: s.exercises.map((e, idx) => {
          const newSeId = makeId('wse');
          sessionExerciseIdMap.set(e.id, newSeId);
          return {
            id: newSeId,
            exerciseId: e.exerciseId,
            sets: e.sets,
            repRange: e.repRange,
            baseLoadKg: e.baseLoadKg,
            restSeconds: e.restSeconds,
            notes: e.notes,
            sortOrder: idx,
          };
        }),
      });
    }

    const layerIdMap = new Map<string, string>();
    const sortedOrigLayers = [...orig.layers].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const layer of sortedOrigLayers) {
      const newLayerId = makeId('wpl');
      layerIdMap.set(layer.id, newLayerId);
      this.repo.createLayer(newPlanId, {
        id: newLayerId,
        name: layer.name,
        description: layer.description,
        items: layer.items
          .filter((item) => sessionIdMap.has(item.sessionId))
          .map((item, idx) => {
            const newItemId = makeId('wli');
            // Mapeia também itens `add_exercise` para que camadas posteriores que ajustem séries deles preservem o vínculo.
            sessionExerciseIdMap.set(item.id, newItemId);
            return {
              id: newItemId,
              sessionId: sessionIdMap.get(item.sessionId)!,
              action: item.action,
              sessionExerciseId: item.sessionExerciseId
                ? (sessionExerciseIdMap.get(item.sessionExerciseId) ?? null)
                : null,
              exerciseId: item.exerciseId,
              setsDelta: item.setsDelta,
              repRange: item.repRange,
              baseLoadKg: item.baseLoadKg,
              restSeconds: item.restSeconds,
              notes: item.notes,
              insertPosition: item.insertPosition ?? null,
              sortOrder: idx,
            };
          }),
      });
    }

    const mappedSchedule: Record<string, string | null> = {};
    for (const [dayKey, sid] of Object.entries(orig.weekSchedule)) {
      mappedSchedule[dayKey] = sid ? (sessionIdMap.get(sid) ?? null) : null;
    }
    this.repo.updatePlan(newPlanId, {
      weekSchedule: mappedSchedule,
      activeLayerId: orig.activeLayerId ? (layerIdMap.get(orig.activeLayerId) ?? null) : null,
    });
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

  /**
   * Cria uma camada de escalabilidade de volume dentro de um plano existente,
   * validando ajustes sobre o estado acumulado da camada anterior (Camada 2 → Camada 3...).
   */
  createLayer(planId: string, input: CreateWorkoutLayerInput): WorkoutVolumeLayer {
    const plan = this.repo.getPlanById(planId);
    if (!plan) throw notFound('Plano de treino não encontrado.');
    const sortedLayers = [...plan.layers].sort((a, b) => a.sortOrder - b.sortOrder);
    const previousLayerId = sortedLayers[sortedLayers.length - 1]?.id ?? null;
    const referencePlan = applyVolumeLayersToPlan(plan, previousLayerId);
    const items = this.normalizeLayerItems(referencePlan, input.items ?? []);
    return this.repo.createLayer(planId, {
      id: makeId('wpl'),
      name: input.name.trim(),
      description: (input.description ?? '').trim(),
      items,
    });
  }

  /**
   * Atualiza nome, descrição, ordem ou ajustes de uma camada de volume existente,
   * validando referências contra o estado acumulado da camada imediatamente anterior.
   */
  updateLayer(layerId: string, patch: UpdateWorkoutLayerInput): WorkoutVolumeLayer {
    const existing = this.repo.getLayerById(layerId);
    if (!existing) throw notFound('Camada de volume não encontrada.');
    const plan = this.repo.getPlanById(existing.planId);
    if (!plan) throw notFound('Plano de treino não encontrado.');

    const sortedLayers = [...plan.layers].sort((a, b) => a.sortOrder - b.sortOrder);
    const curIdx = sortedLayers.findIndex((l) => l.id === existing.id);
    const previousLayerId = curIdx > 0 ? sortedLayers[curIdx - 1].id : null;
    const referencePlan = applyVolumeLayersToPlan(plan, previousLayerId);
    const items = patch.items ? this.normalizeLayerItems(referencePlan, patch.items) : undefined;
    const updated = this.repo.updateLayer(layerId, {
      name: patch.name !== undefined ? patch.name.trim() : undefined,
      description: patch.description !== undefined ? patch.description.trim() : undefined,
      sortOrder: patch.sortOrder,
      items,
    });
    if (!updated) throw notFound('Camada de volume não encontrada.');
    return updated;
  }

  deleteLayer(layerId: string): void {
    const ok = this.repo.deleteLayer(layerId);
    if (!ok) throw notFound('Camada de volume não encontrada.');
  }

  getSessionWithPlan(sessionId: string): SessionWithPlanName | null {
    return this.repo.getSessionById(sessionId);
  }

  /**
   * Calcula tanto o volume efetivo da camada ativa quanto o volume da Camada 1 (Base)
   * de um plano de treino para exibir deltas precisos na interface e na API de IA.
   */
  private hydratePlanVolume(plan: WorkoutPlan, muscles: MuscleGroup[]): WorkoutPlanWithVolume {
    const baseVolume = computePlanVolume(plan, muscles);
    const activeLayer = plan.activeLayerId
      ? (plan.layers.find((l) => l.id === plan.activeLayerId) ?? null)
      : null;
    const effectivePlan = activeLayer ? applyVolumeLayersToPlan(plan, activeLayer.id) : plan;
    const volume = activeLayer ? computePlanVolume(effectivePlan, muscles) : baseVolume;

    return {
      ...plan,
      volume,
      baseVolume,
      activeLayerName: activeLayer?.name ?? null,
    };
  }

  /**
   * Valida e normaliza a lista de ajustes (`add_exercise` ou `add_sets`) de uma camada,
   * garantindo consistência com as sessões e exercícios cadastrados no plano.
   */
  private normalizeLayerItems(
    plan: WorkoutPlan,
    rawItems: UpsertWorkoutLayerItemInput[]
  ): WorkoutLayerItem[] {
    const sessionMap = new Map(plan.sessions.map((s) => [s.id, s]));
    const exercisesMap = new Map(this.repo.listExercises().map((e) => [e.id, e]));

    return rawItems.map((item, idx) => {
      const session = sessionMap.get(item.sessionId);
      if (!session) {
        throw badRequest(`Sessão inválida para a camada: ${item.sessionId}`);
      }

      if (item.action === 'add_sets') {
        if (!item.sessionExerciseId) {
          throw badRequest('Ajuste de séries precisa informar sessionExerciseId.');
        }
        const existsInSession = session.exercises.some((e) => e.id === item.sessionExerciseId);
        if (!existsInSession) {
          throw badRequest('Exercício da sessão não encontrado para ajuste de séries.');
        }
        return {
          id: item.id || makeId('wli'),
          sessionId: item.sessionId,
          action: 'add_sets',
          sessionExerciseId: item.sessionExerciseId,
          exerciseId: null,
          setsDelta: item.setsDelta ?? 1,
          repRange: item.repRange ?? '8-12',
          baseLoadKg: null,
          restSeconds: item.restSeconds ?? 90,
          notes: (item.notes ?? '').trim(),
          insertPosition: null,
          sortOrder: item.sortOrder ?? idx,
        };
      }

      if (!item.exerciseId || !exercisesMap.has(item.exerciseId)) {
        throw badRequest('Exercício extra da camada não encontrado no catálogo.');
      }
      return {
        id: item.id || makeId('wli'),
        sessionId: item.sessionId,
        action: 'add_exercise',
        sessionExerciseId: null,
        exerciseId: item.exerciseId,
        setsDelta: Math.max(1, item.setsDelta ?? 2),
        repRange: item.repRange ?? '8-12',
        baseLoadKg: item.baseLoadKg ?? null,
        restSeconds: item.restSeconds ?? 90,
        notes: (item.notes ?? '').trim(),
        insertPosition: item.insertPosition ?? null,
        sortOrder: item.sortOrder ?? idx,
      };
    });
  }
}
