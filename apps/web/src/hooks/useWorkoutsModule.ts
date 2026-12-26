import type {
  Exercise,
  MuscleGroup,
  WorkoutFolder,
  WorkoutSession,
  WorkoutVolumeLayer,
} from '@meu-espaco/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FolderModalEditingFolder, SaveFolderPayload } from '../components/ui/FolderModal';
import { useToast } from '../components/ui/Toast';
import type { SaveWorkoutPlanPayload } from '../components/workouts/CreateWorkoutPlanModal';
import type { SaveExercisePayload } from '../components/workouts/ExerciseModal';
import type { SaveSessionPayload } from '../components/workouts/SessionModal';
import type { SaveVolumeLayerPayload } from '../components/workouts/VolumeLayersModal';
import { integrationApi, workoutsApi, type WorkoutPlanWithVolume } from '../lib/api';
import {
  buildEffectiveSessionsForPlan,
  computePlanVolumeFromSessions,
} from '../lib/workoutLayers';
import type { WorkoutVolumeMode, WorkoutsTab } from '../lib/workoutVolumeMeta';

export interface UseWorkoutsModuleOptions {
  syncTick: number;
}

/**
 * Hook que centraliza o estado, carregamento em tempo real, pastas de organização,
 * pré-visualização local de camadas de volume (sem alterar o treino ativo até
 * clicar em "Marcar como ativo") e ações de CRUD do módulo de Treinos.
 */
export function useWorkoutsModule({ syncTick }: UseWorkoutsModuleOptions) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<WorkoutsTab>('plans');
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [folders, setFolders] = useState<WorkoutFolder[]>([]);
  const [plans, setPlans] = useState<WorkoutPlanWithVolume[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [viewedLayerId, setViewedLayerId] = useState<string | null>(null);
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [volumeMode, setVolumeMode] = useState<WorkoutVolumeMode>('fractional');
  const [loading, setLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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
  const [planModal, setPlanModal] = useState<{
    open: boolean;
    editing: WorkoutPlanWithVolume | null;
    defaultFolderId: string | null;
  }>({ open: false, editing: null, defaultFolderId: null });
  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    editing: FolderModalEditingFolder | null;
  }>({ open: false, editing: null });

  const initializedSelectionRef = useRef(false);

  const loadAll = useCallback(async () => {
    try {
      const [m, e, f, p] = await Promise.all([
        workoutsApi.listMuscles(),
        workoutsApi.listExercises(),
        workoutsApi.listFolders(),
        workoutsApi.listPlans(),
      ]);
      setMuscles(m);
      setExercises(e);
      setFolders(f);
      setPlans(p);

      const defaultPlan = p.find((x) => x.active) ?? p[0] ?? null;
      setSelectedPlanId((prev) => {
        if (prev && p.some((x) => x.id === prev)) return prev;
        if (defaultPlan && !initializedSelectionRef.current) {
          setViewedLayerId(defaultPlan.activeLayerId ?? null);
        } else if (defaultPlan) {
          setViewedLayerId(defaultPlan.activeLayerId ?? null);
        }
        return defaultPlan?.id ?? '';
      });
      initializedSelectionRef.current = true;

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

  // Garante que a camada pré-visualizada ainda pertence ao plano atual (ex.: após excluir camada).
  const resolvedViewedLayerId = useMemo(() => {
    if (!activePlan) return null;
    if (viewedLayerId === null) return null;
    return activePlan.layers.some((l) => l.id === viewedLayerId)
      ? viewedLayerId
      : activePlan.activeLayerId;
  }, [activePlan, viewedLayerId]);

  const viewedLayerObj = useMemo(
    () =>
      activePlan && resolvedViewedLayerId
        ? (activePlan.layers.find((l) => l.id === resolvedViewedLayerId) ?? null)
        : null,
    [activePlan, resolvedViewedLayerId]
  );

  const comparedPlans = useMemo(
    () => plans.filter((p) => selectedCompareIds.includes(p.id)),
    [plans, selectedCompareIds]
  );

  const effectiveSessions = useMemo(
    () => (activePlan ? buildEffectiveSessionsForPlan(activePlan, resolvedViewedLayerId) : []),
    [activePlan, resolvedViewedLayerId]
  );

  const viewedVolume = useMemo(() => {
    if (!activePlan) return null;
    if (resolvedViewedLayerId === activePlan.activeLayerId) return activePlan.volume;
    if (resolvedViewedLayerId === null) return activePlan.baseVolume;
    return computePlanVolumeFromSessions(activePlan, effectiveSessions, muscles);
  }, [activePlan, resolvedViewedLayerId, effectiveSessions, muscles]);

  const isPreviewingOtherLayer = useMemo(
    () => Boolean(activePlan && resolvedViewedLayerId !== activePlan.activeLayerId),
    [activePlan, resolvedViewedLayerId]
  );

  const isCurrentSelectionActive = useMemo(
    () => Boolean(activePlan?.active && !isPreviewingOtherLayer),
    [activePlan, isPreviewingOtherLayer]
  );

  /**
   * Seleciona um plano de treino apenas para visualização (sem marcá-lo como ativo),
   * posicionando a prévia inicial na camada salva daquele plano.
   */
  const selectPlan = useCallback(
    (planId: string) => {
      setSelectedPlanId(planId);
      const target = plans.find((p) => p.id === planId);
      setViewedLayerId(target?.activeLayerId ?? null);
    },
    [plans]
  );

  /**
   * Seleciona uma camada de volume apenas para pré-visualização local,
   * sem persistir alterações até que o usuário clique em "Marcar como ativo".
   */
  const selectViewedLayer = useCallback((layerId: string | null) => {
    setViewedLayerId(layerId);
  }, []);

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

  /**
   * Marca explicitamente o plano e a camada de volume atualmente visualizados
   * como o treino ativo (vigente) no banco de dados.
   */
  const handleMarkAsActive = useCallback(async () => {
    if (!activePlan) return;
    try {
      await workoutsApi.updatePlan(activePlan.id, {
        active: true,
        activeLayerId: resolvedViewedLayerId,
      });
      await loadAll();
      const layerLabel = viewedLayerObj ? viewedLayerObj.name : 'Camada 1 — Base';
      toast(`Ativo: ${activePlan.name} (${layerLabel})`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }, [activePlan, loadAll, resolvedViewedLayerId, toast, viewedLayerObj]);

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
          setViewedLayerId(created.id);
          toast(`Camada "${created.name}" criada — clique em "Marcar como ativo" para ativá-la`);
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
        if (viewedLayerId === layerId) setViewedLayerId(null);
        await loadAll();
        toast('Camada de volume excluída');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast, viewedLayerId]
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
        setViewedLayerId(copy.activeLayerId ?? null);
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

  const handleSavePlan = useCallback(
    async (payload: SaveWorkoutPlanPayload) => {
      if (!payload.name.trim()) return;
      try {
        if (payload.editingId) {
          await workoutsApi.updatePlan(payload.editingId, {
            name: payload.name.trim(),
            subtitle: payload.subtitle.trim(),
            folderId: payload.folderId,
          });
          toast('Plano de treino atualizado');
        } else {
          const created = await workoutsApi.createPlan({
            name: payload.name.trim(),
            subtitle: payload.subtitle.trim(),
            folderId: payload.folderId,
          });
          setSelectedPlanId(created.id);
          setViewedLayerId(created.activeLayerId ?? null);
          toast(`Plano "${created.name}" criado`);
        }
        setPlanModal({ open: false, editing: null, defaultFolderId: null });
        await loadAll();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast]
  );

  const handleMovePlanToFolder = useCallback(
    async (planId: string, folderId: string | null) => {
      try {
        await workoutsApi.updatePlan(planId, { folderId });
        await loadAll();
        const folderName = folderId
          ? (folders.find((f) => f.id === folderId)?.name ?? 'pasta')
          : null;
        toast(folderName ? `Movido para "${folderName}"` : 'Removido da pasta');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [folders, loadAll, toast]
  );

  const handleSaveFolder = useCallback(
    async (payload: SaveFolderPayload) => {
      try {
        if (payload.editingId) {
          await workoutsApi.updateFolder(payload.editingId, { name: payload.name });
          toast('Pasta renomeada');
        } else {
          await workoutsApi.createFolder({ name: payload.name });
          toast(`Pasta "${payload.name}" criada`);
        }
        await loadAll();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadAll, toast]
  );

  const handleDeleteFolder = useCallback(
    async (folderId: string) => {
      try {
        await workoutsApi.deleteFolder(folderId);
        await loadAll();
        toast('Pasta excluída (treinos mantidos fora de pastas)');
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
    folders,
    plans,
    selectedPlanId,
    selectPlan,
    viewedLayerId: resolvedViewedLayerId,
    viewedLayerObj,
    selectViewedLayer,
    isPreviewingOtherLayer,
    isCurrentSelectionActive,
    selectedCompareIds,
    setSelectedCompareIds,
    toggleComparePlan,
    volumeMode,
    setVolumeMode,
    loading,
    sidebarOpen,
    setSidebarOpen,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    activePlan,
    viewedVolume,
    comparedPlans,
    effectiveSessions,
    targetsOpen,
    setTargetsOpen,
    exerciseModal,
    setExerciseModal,
    sessionModal,
    setSessionModal,
    layerModal,
    setLayerModal,
    planModal,
    setPlanModal,
    folderModal,
    setFolderModal,
    handleScheduleChange,
    handleMarkAsActive,
    handleSaveLayer,
    handleDeleteLayer,
    handleSyncToCalendar,
    handleDuplicatePlan,
    handleDeletePlan,
    handleSavePlan,
    handleMovePlanToFolder,
    handleSaveFolder,
    handleDeleteFolder,
    handleSaveTargets,
    handleSaveExercise,
    handleDeleteExercise,
    handleSaveSession,
    handleDeleteSession,
  };
}
