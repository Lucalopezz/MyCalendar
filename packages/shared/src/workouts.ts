import { z } from 'zod';
import { WeekDayKeySchema } from './calendar.js';

export const MuscleRegionSchema = z.enum(['upper', 'lower', 'core']);
export type MuscleRegion = z.infer<typeof MuscleRegionSchema>;

export const MuscleGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  region: MuscleRegionSchema,
  minSets: z.number().min(0).max(60),
  maxSets: z.number().min(0).max(60),
  sortOrder: z.number().int().default(0),
});
export type MuscleGroup = z.infer<typeof MuscleGroupSchema>;

export const UpdateMuscleTargetsSchema = z.array(
  z.object({
    id: z.string().min(1),
    minSets: z.number().min(0).max(60),
    maxSets: z.number().min(0).max(60),
  })
);
export type UpdateMuscleTargetsInput = z.infer<typeof UpdateMuscleTargetsSchema>;

export const ExerciseSecondaryMuscleSchema = z.object({
  muscleGroupId: z.string().min(1),
  factor: z.number().min(0.1).max(1.0).default(0.5),
});
export type ExerciseSecondaryMuscle = z.infer<typeof ExerciseSecondaryMuscleSchema>;

export const ExerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  primaryMuscleId: z.string().min(1),
  secondaryMuscles: z.array(ExerciseSecondaryMuscleSchema).default([]),
  equipment: z.string().default(''),
  baseLoadKg: z.number().min(0).nullable().default(null),
  defaultSets: z.number().int().min(1).max(20).default(3),
  repRange: z.string().default('8-12'),
  notes: z.string().default(''),
  performed: z.boolean().default(true),
  isCustom: z.boolean().default(false),
});
export type Exercise = z.infer<typeof ExerciseSchema>;

export const CreateExerciseSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1),
  primaryMuscleId: z.string().min(1),
  secondaryMuscles: z.array(ExerciseSecondaryMuscleSchema).optional().default([]),
  equipment: z.string().optional().default(''),
  baseLoadKg: z.number().min(0).nullable().optional().default(null),
  defaultSets: z.number().int().min(1).max(20).optional().default(3),
  repRange: z.string().optional().default('8-12'),
  notes: z.string().optional().default(''),
  performed: z.boolean().optional().default(true),
});
export type CreateExerciseInput = z.input<typeof CreateExerciseSchema>;

export const UpdateExerciseSchema = CreateExerciseSchema.partial();
export type UpdateExerciseInput = z.input<typeof UpdateExerciseSchema>;

export const WorkoutSessionExerciseSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  sets: z.number().int().min(1).max(30).default(3),
  repRange: z.string().default('8-12'),
  baseLoadKg: z.number().min(0).nullable().default(null),
  restSeconds: z.number().int().min(0).max(600).default(90),
  notes: z.string().default(''),
  sortOrder: z.number().int().default(0),
  exercise: ExerciseSchema.optional(),
});
export type WorkoutSessionExercise = z.infer<typeof WorkoutSessionExerciseSchema>;

export const UpsertSessionExerciseSchema = z.object({
  id: z.string().min(1).optional(),
  exerciseId: z.string().min(1),
  sets: z.number().int().min(1).max(30).default(3),
  repRange: z.string().optional().default('8-12'),
  baseLoadKg: z.number().min(0).nullable().optional().default(null),
  restSeconds: z.number().int().min(0).max(600).optional().default(90),
  notes: z.string().optional().default(''),
  sortOrder: z.number().int().optional(),
});
export type UpsertSessionExerciseInput = z.input<typeof UpsertSessionExerciseSchema>;

export const WorkoutSessionSchema = z.object({
  id: z.string().min(1),
  planId: z.string().min(1),
  name: z.string().trim().min(1),
  subtitle: z.string().default(''),
  color: z.string().default('#0b8043'),
  sortOrder: z.number().int().default(0),
  exercises: z.array(WorkoutSessionExerciseSchema).default([]),
});
export type WorkoutSession = z.infer<typeof WorkoutSessionSchema>;

export const CreateWorkoutSessionSchema = z.object({
  name: z.string().trim().min(1),
  subtitle: z.string().optional().default(''),
  color: z.string().optional().default('#0b8043'),
  exercises: z.array(UpsertSessionExerciseSchema).optional().default([]),
});
export type CreateWorkoutSessionInput = z.input<typeof CreateWorkoutSessionSchema>;

export const UpdateWorkoutSessionSchema = z.object({
  name: z.string().trim().min(1).optional(),
  subtitle: z.string().optional(),
  color: z.string().optional(),
  sortOrder: z.number().int().optional(),
  exercises: z.array(UpsertSessionExerciseSchema).optional(),
});
export type UpdateWorkoutSessionInput = z.input<typeof UpdateWorkoutSessionSchema>;

export const WorkoutWeekScheduleSchema = z.record(WeekDayKeySchema, z.string().nullable());
export type WorkoutWeekSchedule = Record<string, string | null>;

export const WorkoutLayerActionSchema = z.enum(['add_exercise', 'add_sets']);
export type WorkoutLayerAction = z.infer<typeof WorkoutLayerActionSchema>;

export const WorkoutLayerItemSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  action: WorkoutLayerActionSchema,
  sessionExerciseId: z.string().nullable().default(null),
  exerciseId: z.string().nullable().default(null),
  setsDelta: z.number().int().min(-10).max(20).default(1),
  repRange: z.string().default('8-12'),
  baseLoadKg: z.number().min(0).nullable().default(null),
  restSeconds: z.number().int().min(0).max(600).default(90),
  notes: z.string().default(''),
  insertPosition: z.number().int().min(0).nullable().default(null),
  sortOrder: z.number().int().default(0),
  exercise: ExerciseSchema.optional(),
});
export type WorkoutLayerItem = z.infer<typeof WorkoutLayerItemSchema>;

export const UpsertWorkoutLayerItemSchema = z.object({
  id: z.string().min(1).optional(),
  sessionId: z.string().min(1),
  action: WorkoutLayerActionSchema,
  sessionExerciseId: z.string().nullable().optional().default(null),
  exerciseId: z.string().nullable().optional().default(null),
  setsDelta: z.number().int().min(-10).max(20).default(1),
  repRange: z.string().optional().default('8-12'),
  baseLoadKg: z.number().min(0).nullable().optional().default(null),
  restSeconds: z.number().int().min(0).max(600).optional().default(90),
  notes: z.string().optional().default(''),
  insertPosition: z.number().int().min(0).nullable().optional().default(null),
  sortOrder: z.number().int().optional(),
});
export type UpsertWorkoutLayerItemInput = z.input<typeof UpsertWorkoutLayerItemSchema>;

export const WorkoutVolumeLayerSchema = z.object({
  id: z.string().min(1),
  planId: z.string().min(1),
  name: z.string().trim().min(1),
  description: z.string().default(''),
  sortOrder: z.number().int().default(1),
  items: z.array(WorkoutLayerItemSchema).default([]),
});
export type WorkoutVolumeLayer = z.infer<typeof WorkoutVolumeLayerSchema>;

export const CreateWorkoutLayerSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().optional().default(''),
  items: z.array(UpsertWorkoutLayerItemSchema).optional().default([]),
});
export type CreateWorkoutLayerInput = z.input<typeof CreateWorkoutLayerSchema>;

export const UpdateWorkoutLayerSchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().optional(),
  sortOrder: z.number().int().optional(),
  items: z.array(UpsertWorkoutLayerItemSchema).optional(),
});
export type UpdateWorkoutLayerInput = z.input<typeof UpdateWorkoutLayerSchema>;

export const WorkoutFolderSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  sortOrder: z.number().int().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WorkoutFolder = z.infer<typeof WorkoutFolderSchema>;

export const CreateWorkoutFolderSchema = z.object({
  name: z.string().trim().min(1),
});
export type CreateWorkoutFolderInput = z.input<typeof CreateWorkoutFolderSchema>;

export const UpdateWorkoutFolderSchema = z.object({
  name: z.string().trim().min(1).optional(),
  sortOrder: z.number().int().optional(),
});
export type UpdateWorkoutFolderInput = z.input<typeof UpdateWorkoutFolderSchema>;

export const WorkoutPlanSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  subtitle: z.string().default(''),
  active: z.boolean().default(false),
  activeLayerId: z.string().nullable().default(null),
  folderId: z.string().nullable().default(null),
  weekSchedule: z.record(z.string(), z.string().nullable()).default({}),
  sessions: z.array(WorkoutSessionSchema).default([]),
  layers: z.array(WorkoutVolumeLayerSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WorkoutPlan = z.infer<typeof WorkoutPlanSchema>;

export const CreateWorkoutPlanSchema = z.object({
  name: z.string().trim().min(1),
  subtitle: z.string().optional().default(''),
  active: z.boolean().optional().default(false),
  activeLayerId: z.string().nullable().optional().default(null),
  folderId: z.string().nullable().optional().default(null),
  weekSchedule: z.record(z.string(), z.string().nullable()).optional().default({}),
});
export type CreateWorkoutPlanInput = z.input<typeof CreateWorkoutPlanSchema>;

export const UpdateWorkoutPlanSchema = z.object({
  name: z.string().trim().min(1).optional(),
  subtitle: z.string().optional(),
  active: z.boolean().optional(),
  activeLayerId: z.string().nullable().optional(),
  folderId: z.string().nullable().optional(),
  weekSchedule: z.record(z.string(), z.string().nullable()).optional(),
});
export type UpdateWorkoutPlanInput = z.input<typeof UpdateWorkoutPlanSchema>;

export const MuscleVolumeEntrySchema = z.object({
  muscleGroupId: z.string(),
  muscleName: z.string(),
  region: MuscleRegionSchema,
  directSets: z.number(),
  secondarySets: z.number(),
  totalSets: z.number(),
  minSets: z.number(),
  maxSets: z.number(),
  statusDirect: z.enum(['below', 'optimal', 'above']),
  statusTotal: z.enum(['below', 'optimal', 'above']),
});
export type MuscleVolumeEntry = z.infer<typeof MuscleVolumeEntrySchema>;

export const SessionVolumeSummarySchema = z.object({
  sessionId: z.string(),
  sessionName: z.string(),
  frequencyPerWeek: z.number(),
  totalSets: z.number(),
  byMuscle: z.array(
    z.object({
      muscleGroupId: z.string(),
      muscleName: z.string(),
      directSets: z.number(),
      secondarySets: z.number(),
      totalSets: z.number(),
    })
  ),
});
export type SessionVolumeSummary = z.infer<typeof SessionVolumeSummarySchema>;

export const PlanVolumeSummarySchema = z.object({
  planId: z.string(),
  planName: z.string(),
  sessionsPerWeek: z.number(),
  totalDirectSets: z.number(),
  byMuscle: z.array(MuscleVolumeEntrySchema),
  bySession: z.array(SessionVolumeSummarySchema),
});
export type PlanVolumeSummary = z.infer<typeof PlanVolumeSummarySchema>;

export interface ExerciseSearchFilters {
  search?: string;
  muscleId?: string;
  performedOnly?: boolean;
}

export type WorkoutPlanWithVolume = WorkoutPlan & {
  volume: PlanVolumeSummary;
  baseVolume: PlanVolumeSummary;
  activeLayerName: string | null;
};

export interface SessionWithPlanName {
  session: WorkoutSession;
  planName: string;
}
