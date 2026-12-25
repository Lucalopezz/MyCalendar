import { z } from 'zod';
import { NutritionGoalsSchema } from './diet.js';

export const BiologicalSexSchema = z.enum(['male', 'female']);
export type BiologicalSex = z.infer<typeof BiologicalSexSchema>;

export const CalorieGoalModeSchema = z.enum([
  'cutting_aggressive',
  'cutting',
  'cutting_mild',
  'maintenance',
  'bulking_lean',
  'bulking',
]);
export type CalorieGoalMode = z.infer<typeof CalorieGoalModeSchema>;

export interface ActivityLevelPreset {
  id: string;
  label: string;
  factor: number;
  stepsGuide: string;
  workoutsGuide: string;
  cardioGuide: string;
  routineGuide: string;
}

export const ACTIVITY_LEVEL_PRESETS: readonly ActivityLevelPreset[] = [
  {
    id: 'sedentary',
    label: 'Sedentário',
    factor: 1.2,
    stepsGuide: '< 4.000 passos/dia',
    workoutsGuide: 'Sem treinos',
    cardioGuide: 'Sem cardio estruturado',
    routineGuide: 'Rotina majoritariamente sentado (estudo/escritório) e pouco deslocamento a pé.',
  },
  {
    id: 'light',
    label: 'Levemente ativo',
    factor: 1.375,
    stepsGuide: '4.000 a 6.000 passos/dia',
    workoutsGuide: '1 a 3 treinos/sem',
    cardioGuide: '0 a 2 cardios leves/sem',
    routineGuide: 'Trabalho ou faculdade sentado, mas mantém academia leve ou caminhadas ocasionais.',
  },
  {
    id: 'moderate',
    label: 'Moderadamente ativo',
    factor: 1.55,
    stepsGuide: '6.000 a 9.000 passos/dia',
    workoutsGuide: '3 a 5 treinos/sem',
    cardioGuide: '2 a 3 cardios/sem',
    routineGuide: 'Perfil clássico de quem treina musculação com consistência + cardio moderado na semana.',
  },
  {
    id: 'very_active',
    label: 'Muito ativo',
    factor: 1.725,
    stepsGuide: '9.000 a 12.000+ passos/dia',
    workoutsGuide: '5 a 6 treinos/sem',
    cardioGuide: '3 a 5 cardios/sem',
    routineGuide: 'Alto volume semanal de treino/cardio ou rotina diária com bastante tempo em pé/andando.',
  },
  {
    id: 'extra_active',
    label: 'Extremamente ativo',
    factor: 1.9,
    stepsGuide: '> 12.000–15.000 passos/dia',
    workoutsGuide: '6–7 treinos/sem ou 2x/dia',
    cardioGuide: 'Cardio intenso quase diário',
    routineGuide: 'Atletas de alta demanda energética ou trabalho físico pesado combinado com treinos intensos.',
  },
] as const;

export const CalorieGoalSuggestionSchema = z.object({
  mode: CalorieGoalModeSchema,
  label: z.string(),
  description: z.string(),
  deltaPercent: z.number(),
  deltaKcal: z.number(),
  suggestedKcal: z.number(),
  suggestedProteinPerKg: z.number(),
  suggestedCarbsPerKg: z.number(),
  suggestedFatPerKg: z.number(),
  suggestedProteinG: z.number(),
  suggestedCarbsG: z.number(),
  suggestedFatG: z.number(),
});
export type CalorieGoalSuggestion = z.infer<typeof CalorieGoalSuggestionSchema>;

export const UserProfileSchema = z.object({
  name: z.string().default(''),
  sex: BiologicalSexSchema.default('male'),
  age: z.number().int().min(12).max(110).default(22),
  heightCm: z.number().min(100).max(250).default(175),
  bodyWeightKg: z.number().positive().default(75),
  activityFactor: z.number().min(1.1).max(2.4).default(1.55),
  goalMode: CalorieGoalModeSchema.default('maintenance'),
  weeklyWorkouts: z.number().int().min(0).max(14).default(4),
  weeklyCardioSessions: z.number().int().min(0).max(14).default(2),
  dailySteps: z.number().int().min(0).max(50000).default(7500),
  bmrKcal: z.number(),
  tdeeKcal: z.number(),
  selectedSuggestion: CalorieGoalSuggestionSchema,
  suggestions: z.array(CalorieGoalSuggestionSchema),
  nutritionGoals: NutritionGoalsSchema,
  updatedAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const UpdateUserProfileSchema = z.object({
  name: z.string().trim().max(80).optional(),
  sex: BiologicalSexSchema.optional(),
  age: z.number().int().min(12).max(110).optional(),
  heightCm: z.number().min(100).max(250).optional(),
  bodyWeightKg: z.number().positive().max(350).optional(),
  activityFactor: z.number().min(1.1).max(2.4).optional(),
  goalMode: CalorieGoalModeSchema.optional(),
  weeklyWorkouts: z.number().int().min(0).max(14).optional(),
  weeklyCardioSessions: z.number().int().min(0).max(14).optional(),
  dailySteps: z.number().int().min(0).max(50000).optional(),
  applySuggestionToGoals: z.boolean().optional(),
});
export type UpdateUserProfileInput = z.input<typeof UpdateUserProfileSchema>;

export const IsoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use YYYY-MM-DD)');

export const WeightLogSchema = z.object({
  id: z.string().min(1),
  logDate: IsoDateSchema,
  weightKg: z.number().positive().max(350).nullable(),
  fasting: z.boolean().default(true),
  notes: z.string().default(''),
  createdAt: z.string(),
});
export type WeightLog = z.infer<typeof WeightLogSchema>;

export const CreateWeightLogSchema = z.object({
  logDate: IsoDateSchema,
  weightKg: z.number().positive().max(350).nullable().optional().default(null),
  fasting: z.boolean().optional().default(true),
  notes: z.string().max(400).optional().default(''),
  syncCurrentWeight: z.boolean().optional().default(true),
});
export type CreateWeightLogInput = z.input<typeof CreateWeightLogSchema>;

export const UpdateWeightLogSchema = z.object({
  logDate: IsoDateSchema.optional(),
  weightKg: z.number().positive().max(350).nullable().optional(),
  fasting: z.boolean().optional(),
  notes: z.string().max(400).optional(),
  syncCurrentWeight: z.boolean().optional(),
});
export type UpdateWeightLogInput = z.input<typeof UpdateWeightLogSchema>;

export const ImportWeightLogsTextSchema = z.object({
  text: z.string().trim().min(1, 'Cole ao menos uma linha para importar.'),
  defaultFasting: z.boolean().optional().default(true),
  syncCurrentWeight: z.boolean().optional().default(true),
});
export type ImportWeightLogsTextInput = z.input<typeof ImportWeightLogsTextSchema>;

export const WeightStatsSchema = z.object({
  latestWeightKg: z.number().nullable(),
  latestDate: z.string().nullable(),
  rollingAvg7d: z.number().nullable(),
  prevAvg7d: z.number().nullable(),
  weeklyDeltaKg: z.number().nullable(),
  totalDeltaKg: z.number().nullable(),
  minWeightKg: z.number().nullable(),
  maxWeightKg: z.number().nullable(),
  totalEntries: z.number().int(),
  weighedEntries: z.number().int(),
});
export type WeightStats = z.infer<typeof WeightStatsSchema>;

export const WeightHistoryResponseSchema = z.object({
  entries: z.array(WeightLogSchema),
  stats: WeightStatsSchema,
});
export type WeightHistoryResponse = z.infer<typeof WeightHistoryResponseSchema>;

export interface ImportWeightLogsResult {
  importedCount: number;
  skippedLines: string[];
  history: WeightHistoryResponse;
}
