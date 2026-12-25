import type {
  Exercise,
  MuscleGroup,
  WorkoutSession,
  WorkoutVolumeLayer,
} from '@meu-espaco/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '../components/ui/Toast';
import type { SaveExercisePayload } from '../components/workouts/ExerciseModal';
import type { SaveSessionPayload } from '../components/workouts/SessionModal';
import type { SaveVolumeLayerPayload } from '../components/workouts/VolumeLayersModal';
import { integrationApi, workoutsApi, type WorkoutPlanWithVolume } from '../lib/api';
import { buildEffectiveSessionsForPlan } from '../lib/workoutLayers';
import type { WorkoutVolumeMode, WorkoutsTab } from '../lib/workoutVolumeMeta';

export interface UseWorkoutsModuleOptions {
  syncTick: number;
}

/**
 * Hook que centraliza o estado, carregamento em tempo real, cálculos derivados
 * (sessões com camada ativa e planos comparados) e ações de CRUD do módulo de Treinos.
 */
export function useWorkoutsModule({ syncTick }: UseWorkoutsModuleOptions) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<WorkoutsTab>('plans');
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [plans, setPlans] = useState<WorkoutPlanWithVolume[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [volumeMode, setVolumeMode] = useState<WorkoutVolumeMode>('fractional');
  const [loading, setLoading] = useState(true);

  const [targetsOpen, setTargetsOpen] = useState(false);
  const [exerciseModal, setExerciseModal] = useState<{ open: boolean; exercise: Exercise | null }>({
    open: false,
    exercise: null,
  });
  const [sessionModal, setSessionModal] = useState<{
    open: boolean;
    session: WorkoutSession | null;
  }>({ open: false, session: null });
  const [layerModal, setLayerModal] = useState<{
    open: boolean;
    layer: WorkoutVolumeLayer | null;
  }>({ open: false, layer: null });
  const [newPlanModal, setNewPlanModal] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [m, e, p] = await Promise.all([
        workoutsApi.listMuscles(),
        workoutsApi.listExercises(),
        workoutsApi.listPlans(),
      ]);
      setMuscles(m);
      setExercises(e);
      setPlans(p);
      setSelectedPlanId((prev) =>
        prev && p.some((x) => x.id === prev) ? prev : (p.find((x) => x.active)?.id ?? p[0]?.id ?? '')
      );
      setSelectedCompareIds((prev) => {
        const validPrev = prev.filter((id) => p.some((x) => x.id === id));
        if (validPrev.length > 0) return validPrev;
        // Por padrão seleciona o plano vigente + o próximo para uma comparação limpa logo ao abrir.
        return p.slice(0, Math.min(2, p.length)).map((x) => x.id);
      });
    } catch (err) {
      toast(`Erro ao carregar treinos: ${(err as Error).message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (syncTick > 0) void loadAll();
  }, [syncTick, loadAll]);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId]
  );

  const comparedPlans = useMemo(
    () => plans.filter((p) => selectedCompareIds.includes(p.id)),
    [plans, selectedCompareIds]
  );

  const effectiveSessions = useMemo(
    () => (activePlan ? buildEffectiveSessionsForPlan(activePlan) : []),
    [activePlan]
  );

  const activeLayerObj = useMemo(
    () =>
      activePlan?.activeLayerId
        ? (activePlan.layers.find((l) => l.id === activePlan.activeLayerId) ?? null)
        : null,
    [activePlan]
  );

  const toggleComparePlan = useCallback((planId: string) => {
    setSelectedCompareIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [...prev, planId]
    );
  }, []);

  const handleScheduleChange = useCallback(
    async (dayKey: string, sessionId: string) => {
      if (!activePlan) return;
      try {
        await workoutsApi.updatePlan(activePlan.id, {
          weekSchedule: { ...activePlan.weekSchedule, [dayKey]: sessionId || null },
        });
        await loadAll();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activePlan, loadAll, toast]
  );

  const handleSetActivePlan = useCallback(
    async (planId: string) => {
      try {
        await workoutsApi.updatePlan(planId, { active: true });
        await loadAll();
        toast('Treino definido como vigente');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast]
  );

  const handleSelectVolumeLayer = useCallback(
    async (layerId: string | null) => {
      if (!activePlan) return;
      try {
        await workoutsApi.updatePlan(activePlan.id, { activeLayerId: layerId });
        await loadAll();
        const targetName = layerId
          ? (activePlan.layers.find((l) => l.id === layerId)?.name ?? 'Camada')
          : 'Camada 1 (Base)';
        toast(`Camada ativa: ${targetName}`);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activePlan, loadAll, toast]
  );

  const handleSaveLayer = useCallback(
    async (payload: SaveVolumeLayerPayload) => {
      if (!activePlan) return;
      try {
        if (payload.layerId) {
          await workoutsApi.updateLayer(payload.layerId, {
            name: payload.name,
            description: payload.description,
            items: payload.items,
          });
          toast('Camada de volume atualizada');
        } else {
          const created = await workoutsApi.createLayer(activePlan.id, {
            name: payload.name,
            description: payload.description,
            items: payload.items,
          });
          await workoutsApi.updatePlan(activePlan.id, { activeLayerId: created.id });
          toast(`Camada "${created.name}" criada e ativada`);
        }
        await loadAll();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activePlan, loadAll, toast]
  );

  const handleDeleteLayer = useCallback(
    async (layerId: string) => {
      try {
        await workoutsApi.deleteLayer(layerId);
        await loadAll();
        toast('Camada de volume excluída');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast]
  );

  const handleSyncToCalendar = useCallback(
    async (planId: string) => {
      try {
        await integrationApi.syncFromWorkoutPlan(planId);
        toast('Sessões sincronizadas com a aba Semana do Calendário!');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [toast]
  );

  const handleDuplicatePlan = useCallback(
    async (planId: string) => {
      try {
        const copy = await workoutsApi.duplicatePlan(planId);
        await loadAll();
        setSelectedPlanId(copy.id);
        toast(`Divisão "${copy.name}" duplicada`);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast]
  );

  const handleDeletePlan = useCallback(
    async (planId: string) => {
      if (plans.length <= 1) {
        toast('Mantenha pelo menos um plano de treino.');
        return;
      }
      try {
        await workoutsApi.deletePlan(planId);
        await loadAll();
        toast('Divisão excluída');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, plans.length, toast]
  );

  const handleCreatePlan = useCallback(
    async (name: string, subtitle: string) => {
      if (!name.trim()) return;
      try {
        const created = await workoutsApi.createPlan({
          name: name.trim(),
          subtitle: subtitle.trim(),
        });
        setNewPlanModal(false);
        await loadAll();
        setSelectedPlanId(created.id);
        toast(`Plano "${created.name}" criado`);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast]
  );

  const handleSaveTargets = useCallback(
    async (items: Array<{ id: string; minSets: number; maxSets: number }>) => {
      await workoutsApi.updateMuscleTargets(items);
      await loadAll();
      toast('Metas de volume atualizadas');
    },
    [loadAll, toast]
  );

  const handleSaveExercise = useCallback(
    async (payload: SaveExercisePayload) => {
      if (payload.id) {
        await workoutsApi.updateExercise(payload.id, payload);
        toast('Exercício atualizado');
      } else {
        await workoutsApi.createExercise(payload);
        toast('Exercício criado');
      }
      await loadAll();
    },
    [loadAll, toast]
  );

  const handleDeleteExercise = useCallback(
    async (id: string) => {
      await workoutsApi.deleteExercise(id);
      await loadAll();
      toast('Exercício excluído');
    },
    [loadAll, toast]
  );

  const handleSaveSession = useCallback(
    async (payload: SaveSessionPayload) => {
      if (!activePlan) return;
      if (payload.sessionId) {
        await workoutsApi.updateSession(payload.sessionId, payload);
        toast('Sessão atualizada');
      } else {
        await workoutsApi.createSession(activePlan.id, payload);
        toast('Nova sessão criada');
      }
      await loadAll();
    },
    [activePlan, loadAll, toast]
  );

  const handleDeleteSession = useCallback(
    async (sid: string) => {
      await workoutsApi.deleteSession(sid);
      await loadAll();
      toast('Sessão excluída');
    },
    [loadAll, toast]
  );

  return {
    subTab,
    setSubTab,
    muscles,
    exercises,
    plans,
    selectedPlanId,
    setSelectedPlanId,
    selectedCompareIds,
    setSelectedCompareIds,
    toggleComparePlan,
    volumeMode,
    setVolumeMode,
    loading,
    activePlan,
    comparedPlans,
    effectiveSessions,
    activeLayerObj,
    targetsOpen,
    setTargetsOpen,
    exerciseModal,
    setExerciseModal,
    sessionModal,
    setSessionModal,
    layerModal,
    setLayerModal,
    newPlanModal,
    setNewPlanModal,
    handleScheduleChange,
    handleSetActivePlan,
    handleSelectVolumeLayer,
    handleSaveLayer,
    handleDeleteLayer,
    handleSyncToCalendar,
    handleDuplicatePlan,
    handleDeletePlan,
    handleCreatePlan,
    handleSaveTargets,
    handleSaveExercise,
    handleDeleteExercise,
    handleSaveSession,
    handleDeleteSession,
  };
}
