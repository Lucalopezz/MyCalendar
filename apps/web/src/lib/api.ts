import { useEffect, useRef, useState } from 'react';
import type {
  CalendarSettings,
  CalendarState,
  CreateDietFolderInput,
  CreateDietProgressionInput,
  CreateDietTemplateInput,
  CreateExerciseInput,
  CreateFoodInput,
  CreateRecipeInput,
  CreateWeightLogInput,
  CreateWorkoutFolderInput,
  CreateWorkoutLayerInput,
  CreateWorkoutPlanInput,
  CreateWorkoutSessionInput,
  DietFolder,
  DietTemplate,
  Exercise,
  Food,
  FoodSource,
  ImportWeightLogsResult,
  ImportWeightLogsTextInput,
  MuscleGroup,
  NutritionGoals,
  PutStateInput,
  Recipe,
  RestoreDietRevisionInput,
  Routine,
  UnifiedDayView,
  UnifiedWeekOverview,
  UpdateDietFolderInput,
  UpdateDietTemplateInput,
  UpdateExerciseInput,
  UpdateFoodInput,
  UpdateMuscleTargetsInput,
  UpdateNutritionGoalsInput,
  UpdateRecipeInput,
  UpdateRoutineInput,
  UpdateSettingsInput,
  UpdateUserProfileInput,
  UpdateWeekDayIntegrationInput,
  UpdateWeightLogInput,
  UpdateWorkoutFolderInput,
  UpdateWorkoutLayerInput,
  UpdateWorkoutPlanInput,
  UpdateWorkoutSessionInput,
  UserProfile,
  WeekDayKey,
  WeightHistoryResponse,
  WorkoutFolder,
  WorkoutPlanWithVolume,
  WorkoutSession,
  WorkoutVolumeLayer,
} from '@meu-espaco/shared';

export type { WorkoutPlanWithVolume };

export interface ExerciseQueryParams {
  q?: string;
  muscleId?: string;
  performedOnly?: boolean;
}

export interface FoodQueryParams {
  q?: string;
  category?: string;
  source?: FoodSource;
  limit?: number;
}

export interface DeletedResponse {
  deleted: string;
}

/**
 * Cliente HTTP genérico para chamadas JSON à API, tratando parsing seguro
 * e extraindo a mensagem de erro retornada pelo backend quando a resposta não é 2xx.
 */
export async function api<T = unknown>(url: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Erro HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const calendarApi = {
  getState: () => api<CalendarState>('/api/state'),
  putState: (payload: PutStateInput) =>
    api<CalendarState>('/api/state?source=ui', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  exportSummary: async () => {
    const res = await fetch('/api/export/summary');
    if (!res.ok) throw new Error('Falha ao exportar resumo');
    return res.text();
  },
  updateSettings: (patch: UpdateSettingsInput) =>
    api<CalendarSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  duplicateRoutine: (id: string, name?: string) =>
    api<Routine>(`/api/routines/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(name ? { name } : {}),
    }),
  updateRoutine: (id: string, patch: UpdateRoutineInput) =>
    api<Routine>(`/api/routines/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
};

export const workoutsApi = {
  listMuscles: () => api<MuscleGroup[]>('/api/workouts/muscles'),
  updateMuscleTargets: (items: UpdateMuscleTargetsInput) =>
    api<MuscleGroup[]>('/api/workouts/muscles/targets', {
      method: 'PUT',
      body: JSON.stringify(items),
    }),
  listExercises: (params?: ExerciseQueryParams) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.muscleId) sp.set('muscleId', params.muscleId);
    if (params?.performedOnly) sp.set('performedOnly', 'true');
    const qs = sp.toString();
    return api<Exercise[]>(`/api/workouts/exercises${qs ? `?${qs}` : ''}`);
  },
  createExercise: (payload: CreateExerciseInput) =>
    api<Exercise>('/api/workouts/exercises', { method: 'POST', body: JSON.stringify(payload) }),
  updateExercise: (id: string, payload: UpdateExerciseInput) =>
    api<Exercise>(`/api/workouts/exercises/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteExercise: (id: string) =>
    api<DeletedResponse>(`/api/workouts/exercises/${id}`, { method: 'DELETE' }),
  listFolders: () => api<WorkoutFolder[]>('/api/workouts/folders'),
  createFolder: (payload: CreateWorkoutFolderInput) =>
    api<WorkoutFolder>('/api/workouts/folders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFolder: (id: string, payload: UpdateWorkoutFolderInput) =>
    api<WorkoutFolder>(`/api/workouts/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteFolder: (id: string) =>
    api<DeletedResponse>(`/api/workouts/folders/${id}`, { method: 'DELETE' }),
  listPlans: () => api<WorkoutPlanWithVolume[]>('/api/workouts/plans'),
  createPlan: (payload: CreateWorkoutPlanInput) =>
    api<WorkoutPlanWithVolume>('/api/workouts/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePlan: (id: string, payload: UpdateWorkoutPlanInput) =>
    api<WorkoutPlanWithVolume>(`/api/workouts/plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  duplicatePlan: (id: string, name?: string) =>
    api<WorkoutPlanWithVolume>(`/api/workouts/plans/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(name ? { name } : {}),
    }),
  deletePlan: (id: string) =>
    api<DeletedResponse>(`/api/workouts/plans/${id}`, { method: 'DELETE' }),
  createSession: (planId: string, payload: CreateWorkoutSessionInput) =>
    api<WorkoutSession>(`/api/workouts/plans/${planId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSession: (sessionId: string, payload: UpdateWorkoutSessionInput) =>
    api<WorkoutSession>(`/api/workouts/sessions/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSession: (sessionId: string) =>
    api<DeletedResponse>(`/api/workouts/sessions/${sessionId}`, { method: 'DELETE' }),
  createLayer: (planId: string, payload: CreateWorkoutLayerInput) =>
    api<WorkoutVolumeLayer>(`/api/workouts/plans/${planId}/layers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLayer: (layerId: string, payload: UpdateWorkoutLayerInput) =>
    api<WorkoutVolumeLayer>(`/api/workouts/layers/${layerId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteLayer: (layerId: string) =>
    api<DeletedResponse>(`/api/workouts/layers/${layerId}`, { method: 'DELETE' }),
};

export const dietApi = {
  searchFoods: (params?: FoodQueryParams) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.category) sp.set('category', params.category);
    if (params?.source) sp.set('source', params.source);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return api<Food[]>(`/api/diet/foods${qs ? `?${qs}` : ''}`);
  },
  listFoodCategories: () => api<string[]>('/api/diet/foods/categories'),
  createFood: (payload: CreateFoodInput) =>
    api<Food>('/api/diet/foods', { method: 'POST', body: JSON.stringify(payload) }),
  updateFood: (id: string, payload: UpdateFoodInput) =>
    api<Food>(`/api/diet/foods/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteFood: (id: string) =>
    api<DeletedResponse>(`/api/diet/foods/${id}`, { method: 'DELETE' }),
  listRecipes: () => api<Recipe[]>('/api/diet/recipes'),
  createRecipe: (payload: CreateRecipeInput) =>
    api<Recipe>('/api/diet/recipes', { method: 'POST', body: JSON.stringify(payload) }),
  updateRecipe: (id: string, payload: UpdateRecipeInput) =>
    api<Recipe>(`/api/diet/recipes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteRecipe: (id: string) =>
    api<DeletedResponse>(`/api/diet/recipes/${id}`, { method: 'DELETE' }),
  getGoals: () => api<NutritionGoals>('/api/diet/goals'),
  updateGoals: (patch: UpdateNutritionGoalsInput) =>
    api<NutritionGoals>('/api/diet/goals', { method: 'PUT', body: JSON.stringify(patch) }),
  listFolders: () => api<DietFolder[]>('/api/diet/folders'),
  createFolder: (payload: CreateDietFolderInput) =>
    api<DietFolder>('/api/diet/folders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFolder: (id: string, payload: UpdateDietFolderInput) =>
    api<DietFolder>(`/api/diet/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteFolder: (id: string) =>
    api<DeletedResponse>(`/api/diet/folders/${id}`, { method: 'DELETE' }),
  listTemplates: () => api<DietTemplate[]>('/api/diet/templates'),
  createTemplate: (payload: CreateDietTemplateInput) =>
    api<DietTemplate>('/api/diet/templates', { method: 'POST', body: JSON.stringify(payload) }),
  updateTemplate: (id: string, payload: UpdateDietTemplateInput) =>
    api<DietTemplate>(`/api/diet/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  duplicateTemplate: (id: string, name?: string) =>
    api<DietTemplate>(`/api/diet/templates/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(name ? { name } : {}),
    }),
  deleteTemplate: (id: string) =>
    api<DeletedResponse>(`/api/diet/templates/${id}`, { method: 'DELETE' }),
  createProgression: (id: string, payload: CreateDietProgressionInput) =>
    api<DietTemplate>(`/api/diet/templates/${id}/progressions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  restoreRevision: (id: string, revisionId: string, payload?: RestoreDietRevisionInput) =>
    api<DietTemplate>(`/api/diet/templates/${id}/revisions/${revisionId}/restore`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),
  deleteRevision: (id: string, revisionId: string) =>
    api<DietTemplate>(`/api/diet/templates/${id}/revisions/${revisionId}`, {
      method: 'DELETE',
    }),
};

export const integrationApi = {
  getWeekOverview: () => api<UnifiedWeekOverview>('/api/integration/week'),
  getDay: (dayKey: WeekDayKey) => api<UnifiedDayView>(`/api/integration/day/${dayKey}`),
  updateDay: (dayKey: WeekDayKey, patch: UpdateWeekDayIntegrationInput) =>
    api<UnifiedDayView>(`/api/integration/day/${dayKey}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  syncFromWorkoutPlan: (planId: string) =>
    api<UnifiedWeekOverview>('/api/integration/week/sync-workout-plan', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
};

export const profileApi = {
  get: () => api<UserProfile>('/api/profile'),
  update: (payload: UpdateUserProfileInput) =>
    api<UserProfile>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listWeights: () => api<WeightHistoryResponse>('/api/profile/weights'),
  createWeight: (payload: CreateWeightLogInput) =>
    api<WeightHistoryResponse>('/api/profile/weights', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  importWeights: (payload: ImportWeightLogsTextInput) =>
    api<ImportWeightLogsResult>('/api/profile/weights/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWeight: (id: string, payload: UpdateWeightLogInput) =>
    api<WeightHistoryResponse>(`/api/profile/weights/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteWeight: (id: string) =>
    api<WeightHistoryResponse>(`/api/profile/weights/${id}`, {
      method: 'DELETE',
    }),
};

export interface LiveSyncEvent {
  module: 'calendar' | 'workouts' | 'diet' | 'integration';
  source: string;
  updatedAt: string;
}

/**
 * Hook que mantém conexão SSE (`/api/events`) para sincronização em tempo real
 * entre abas/dispositivos e retorna se o canal está conectado.
 */
export function useLiveSync(onEvent: (ev: LiveSyncEvent) => void): boolean {
  const [connected, setConnected] = useState(true);
  const cbRef = useRef(onEvent);
  cbRef.current = onEvent;

  useEffect(() => {
    const es = new EventSource('/api/events');
    es.addEventListener('connected', () => setConnected(true));
    es.addEventListener('state-updated', (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as LiveSyncEvent;
        cbRef.current(parsed);
      } catch {
        // ignore
      }
    });
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  return connected;
}
