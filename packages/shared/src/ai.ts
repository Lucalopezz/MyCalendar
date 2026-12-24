import type { DietGoalType, MuscleRegion, WeekDayKey } from './index.js';

export interface AiEndpointEntry {
  name: string;
  description: string;
  jsonUrl: string;
  markdownUrl: string;
}

export interface AiManifest {
  service: string;
  version: string;
  mode: 'read-only';
  generatedAt: string;
  tokenProtected: boolean;
  usageNotes: string[];
  endpoints: AiEndpointEntry[];
}

export interface AiWorkoutsQueryOptions {
  activeOnly?: boolean;
  includeCatalog?: boolean;
}

export interface AiWorkoutExerciseSummary {
  name: string;
  sets: number;
  repRange: string;
  baseLoadKg: number | null;
  restSeconds: number;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  notes: string;
}

export interface AiWorkoutSessionSummary {
  name: string;
  subtitle: string;
  totalSets: number;
  scheduledDays: string[];
  exercises: AiWorkoutExerciseSummary[];
}

export interface AiMuscleVolumeSummary {
  muscle: string;
  region: MuscleRegion;
  directSets: number;
  secondarySets: number;
  totalFractionalSets: number;
  targetRange: string;
  statusDirect: 'below' | 'optimal' | 'above';
  statusTotal: 'below' | 'optimal' | 'above';
}

export interface AiWorkoutPlanSummary {
  name: string;
  subtitle: string;
  active: boolean;
  sessionsPerWeek: number;
  totalDirectSetsPerWeek: number;
  weekSchedule: Record<WeekDayKey, string | null>;
  sessions: AiWorkoutSessionSummary[];
  weeklyVolumeByMuscle: AiMuscleVolumeSummary[];
}

export interface AiCatalogExerciseSummary {
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  performedBefore: boolean;
  notes: string;
}

export interface AiWorkoutsSnapshot {
  generatedAt: string;
  activePlanName: string | null;
  plansCount: number;
  catalogSummary: {
    totalExercises: number;
    performedInHistory: number;
    additionalSuggestions: number;
  };
  plans: AiWorkoutPlanSummary[];
  exerciseCatalog?: AiCatalogExerciseSummary[];
}

export interface AiDietMealItemSummary {
  name: string;
  itemType: 'food' | 'recipe';
  grams: number;
  servings: number | null;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  notes: string;
}

export interface AiDietMealSummary {
  name: string;
  suggestedTime: string | null;
  notes: string;
  totals: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  items: AiDietMealItemSummary[];
}

export interface AiDietTemplateSummary {
  name: string;
  subtitle: string;
  goalType: DietGoalType;
  notes: string;
  totals: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  perKg: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  meals: AiDietMealSummary[];
}

export interface AiRecipeSummary {
  name: string;
  servings: number;
  totalGrams: number;
  perServing: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  ingredients: Array<{ foodName: string; grams: number }>;
}

export interface AiDietSnapshot {
  generatedAt: string;
  goals: {
    bodyWeightKg: number;
    targetKcal: number;
    proteinPerKg: number;
    carbsPerKg: number;
    fatPerKg: number;
    targetProteinG: number;
    targetCarbsG: number;
    targetFatG: number;
    fiberG: number;
  };
  templates: AiDietTemplateSummary[];
  recipes: AiRecipeSummary[];
}

export interface AiWeekDaySummary {
  dayKey: WeekDayKey;
  dayLabel: string;
  routineName: string;
  dayType: string;
  workoutSession: string | null;
  workoutPlan: string | null;
  dietTemplate: string | null;
  dietKcal: number | null;
}

export interface AiBlockSummary {
  start: string;
  end: string;
  title: string;
  category: string;
  optional: boolean;
  notes: string;
}

export interface AiRoutineSummary {
  name: string;
  subtitle: string;
  dayType: string;
  occupiedFormatted: string;
  freeAwakeFormatted: string;
  blocks: AiBlockSummary[];
}

export interface AiCalendarSnapshot {
  generatedAt: string;
  wakeTime: string;
  sleepTime: string;
  weekOverview: AiWeekDaySummary[];
  routines: AiRoutineSummary[];
}

export interface AiFullContextSnapshot {
  generatedAt: string;
  service: string;
  version: string;
  mode: 'read-only';
  calendar: AiCalendarSnapshot;
  workouts: AiWorkoutsSnapshot;
  diet: AiDietSnapshot;
}
