import { z } from 'zod';
import { RoutineSchema, WeekDayKeySchema } from './calendar.js';
import { DietTemplateSchema, NutritionGoalsSchema } from './diet.js';
import { WorkoutSessionSchema } from './workouts.js';

export const WeekDayIntegrationSchema = z.object({
  dayKey: WeekDayKeySchema,
  routineId: z.string().min(1),
  workoutSessionId: z.string().nullable().default(null),
  dietTemplateId: z.string().nullable().default(null),
});
export type WeekDayIntegration = z.infer<typeof WeekDayIntegrationSchema>;

export const UpdateWeekDayIntegrationSchema = z.object({
  routineId: z.string().min(1).optional(),
  workoutSessionId: z.string().nullable().optional(),
  dietTemplateId: z.string().nullable().optional(),
});
export type UpdateWeekDayIntegrationInput = z.infer<typeof UpdateWeekDayIntegrationSchema>;

export const UnifiedDayViewSchema = z.object({
  dayKey: WeekDayKeySchema,
  dayLabel: z.string(),
  routine: RoutineSchema,
  workoutSession: WorkoutSessionSchema.nullable(),
  workoutPlanName: z.string().nullable(),
  dietTemplate: DietTemplateSchema.nullable(),
  dietSource: z.enum(['override', 'routine_default', 'none']),
  nutritionGoals: NutritionGoalsSchema,
});
export type UnifiedDayView = z.infer<typeof UnifiedDayViewSchema>;

export const UnifiedWeekOverviewSchema = z.object({
  days: z.array(
    z.object({
      dayKey: WeekDayKeySchema,
      dayLabel: z.string(),
      routineId: z.string(),
      routineName: z.string(),
      routineColor: z.string(),
      dayType: z.string(),
      workoutSessionId: z.string().nullable(),
      workoutSessionName: z.string().nullable(),
      workoutPlanName: z.string().nullable(),
      dietTemplateId: z.string().nullable(),
      dietTemplateName: z.string().nullable(),
      dietKcal: z.number().nullable(),
      dietSource: z.enum(['override', 'routine_default', 'none']),
    })
  ),
});
export type UnifiedWeekOverview = z.infer<typeof UnifiedWeekOverviewSchema>;
