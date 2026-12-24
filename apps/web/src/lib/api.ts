import { useEffect, useRef, useState } from 'react';
import type {
  CalendarSettings,
  CalendarState,
  DietTemplate,
  Exercise,
  Food,
  FoodSource,
  MuscleGroup,
  NutritionGoals,
  PlanVolumeSummary,
  Recipe,
  Routine,
  UnifiedDayView,
  UnifiedWeekOverview,
  WeekDayKey,
  WorkoutPlan,
  WorkoutSession,
} from '@meu-espaco/shared';

export type WorkoutPlanWithVolume = WorkoutPlan & { volume: PlanVolumeSummary };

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
  putState: (payload: Omit<CalendarState, 'updatedAt'>) =>
    api<CalendarState>('/api/state?source=ui', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  exportSummary: async () => {
    const res = await fetch('/api/export/summary');
    if (!res.ok) throw new Error('Falha ao exportar resumo');
    return res.text();
  },
  updateSettings: (patch: Partial<CalendarSettings>) =>
    api<CalendarSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  duplicateRoutine: (id: string, name?: string) =>
    api<Routine>(`/api/routines/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(name ? { name } : {}),
    }),
  updateRoutine: (id: string, patch: Partial<Routine>) =>
    api<Routine>(`/api/routines/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
};

export const workoutsApi = {
  listMuscles: () => api<MuscleGroup[]>('/api/workouts/muscles'),
  updateMuscleTargets: (items: Array<{ id: string; minSets: number; maxSets: number }>) =>
    api<MuscleGroup[]>('/api/workouts/muscles/targets', {
      method: 'PUT',
      body: JSON.stringify(items),
    }),
  listExercises: (params?: { q?: string; muscleId?: string; performedOnly?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.muscleId) sp.set('muscleId', params.muscleId);
    if (params?.performedOnly) sp.set('performedOnly', 'true');
    const qs = sp.toString();
    return api<Exercise[]>(`/api/workouts/exercises${qs ? `?${qs}` : ''}`);
  },
  createExercise: (payload: Partial<Exercise> & { name: string; primaryMuscleId: string }) =>
    api<Exercise>('/api/workouts/exercises', { method: 'POST', body: JSON.stringify(payload) }),
  updateExercise: (id: string, payload: Partial<Exercise>) =>
    api<Exercise>(`/api/workouts/exercises/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteExercise: (id: string) =>
    api<{ deleted: string }>(`/api/workouts/exercises/${id}`, { method: 'DELETE' }),
  listPlans: () => api<WorkoutPlanWithVolume[]>('/api/workouts/plans'),
  createPlan: (payload: { name: string; subtitle?: string; active?: boolean }) =>
    api<WorkoutPlanWithVolume>('/api/workouts/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePlan: (
    id: string,
    payload: {
      name?: string;
      subtitle?: string;
      active?: boolean;
      weekSchedule?: Record<string, string | null>;
    }
  ) =>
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
    api<{ deleted: string }>(`/api/workouts/plans/${id}`, { method: 'DELETE' }),
  createSession: (
    planId: string,
    payload: {
      name: string;
      subtitle?: string;
      color?: string;
      exercises?: Array<{
        exerciseId: string;
        sets?: number;
        repRange?: string;
        baseLoadKg?: number | null;
        restSeconds?: number;
        notes?: string;
      }>;
    }
  ) =>
    api<WorkoutSession>(`/api/workouts/plans/${planId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSession: (
    sessionId: string,
    payload: {
      name?: string;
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
      }>;
    }
  ) =>
    api<WorkoutSession>(`/api/workouts/sessions/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSession: (sessionId: string) =>
    api<{ deleted: string }>(`/api/workouts/sessions/${sessionId}`, { method: 'DELETE' }),
};

export const dietApi = {
  searchFoods: (params?: { q?: string; category?: string; source?: FoodSource; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.category) sp.set('category', params.category);
    if (params?.source) sp.set('source', params.source);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return api<Food[]>(`/api/diet/foods${qs ? `?${qs}` : ''}`);
  },
  listFoodCategories: () => api<string[]>('/api/diet/foods/categories'),
  createFood: (payload: {
    name: string;
    category?: string;
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
    sodiumMg?: number;
    servingSizeG?: number;
    servingLabel?: string;
    notes?: string;
  }) => api<Food>('/api/diet/foods', { method: 'POST', body: JSON.stringify(payload) }),
  updateFood: (id: string, payload: Partial<Food>) =>
    api<Food>(`/api/diet/foods/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteFood: (id: string) =>
    api<{ deleted: string }>(`/api/diet/foods/${id}`, { method: 'DELETE' }),
  listRecipes: () => api<Recipe[]>('/api/diet/recipes'),
  createRecipe: (payload: {
    name: string;
    category?: string;
    servings?: number;
    notes?: string;
    ingredients: Array<{ foodId: string; grams: number }>;
  }) => api<Recipe>('/api/diet/recipes', { method: 'POST', body: JSON.stringify(payload) }),
  updateRecipe: (
    id: string,
    payload: {
      name?: string;
      category?: string;
      servings?: number;
      notes?: string;
      ingredients?: Array<{ foodId: string; grams: number }>;
    }
  ) => api<Recipe>(`/api/diet/recipes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteRecipe: (id: string) =>
    api<{ deleted: string }>(`/api/diet/recipes/${id}`, { method: 'DELETE' }),
  getGoals: () => api<NutritionGoals>('/api/diet/goals'),
  updateGoals: (patch: Partial<NutritionGoals>) =>
    api<NutritionGoals>('/api/diet/goals', { method: 'PUT', body: JSON.stringify(patch) }),
  listTemplates: () => api<DietTemplate[]>('/api/diet/templates'),
  createTemplate: (payload: {
    name: string;
    subtitle?: string;
    goalType?: DietTemplate['goalType'];
    color?: string;
    visible?: boolean;
    notes?: string;
    meals?: Array<{
      id?: string;
      name: string;
      suggestedTime?: string | null;
      notes?: string;
      items?: Array<{
        id?: string;
        itemType: 'food' | 'recipe';
        foodId?: string | null;
        recipeId?: string | null;
        grams?: number;
        servings?: number | null;
        notes?: string;
      }>;
    }>;
  }) => api<DietTemplate>('/api/diet/templates', { method: 'POST', body: JSON.stringify(payload) }),
  updateTemplate: (
    id: string,
    payload: {
      name?: string;
      subtitle?: string;
      goalType?: DietTemplate['goalType'];
      color?: string;
      visible?: boolean;
      notes?: string;
      meals?: Array<{
        id?: string;
        name: string;
        suggestedTime?: string | null;
        notes?: string;
        items?: Array<{
          id?: string;
          itemType: 'food' | 'recipe';
          foodId?: string | null;
          recipeId?: string | null;
          grams?: number;
          servings?: number | null;
          notes?: string;
        }>;
      }>;
    }
  ) =>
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
    api<{ deleted: string }>(`/api/diet/templates/${id}`, { method: 'DELETE' }),
};

export const integrationApi = {
  getWeekOverview: () => api<UnifiedWeekOverview>('/api/integration/week'),
  getDay: (dayKey: WeekDayKey) => api<UnifiedDayView>(`/api/integration/day/${dayKey}`),
  updateDay: (
    dayKey: WeekDayKey,
    patch: {
      routineId?: string;
      workoutSessionId?: string | null;
      dietTemplateId?: string | null;
    }
  ) =>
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

export interface LiveSyncEvent {
  module: 'calendar' | 'workouts' | 'diet' | 'integration';
  source: string;
  updatedAt: string;
}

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
