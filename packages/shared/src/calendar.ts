import { z } from 'zod';

export const WEEK_DAYS = [
  { key: 'seg', label: 'Segunda', short: 'SEG' },
  { key: 'ter', label: 'Terça', short: 'TER' },
  { key: 'qua', label: 'Quarta', short: 'QUA' },
  { key: 'qui', label: 'Quinta', short: 'QUI' },
  { key: 'sex', label: 'Sexta', short: 'SEX' },
  { key: 'sab', label: 'Sábado', short: 'SÁB' },
  { key: 'dom', label: 'Domingo', short: 'DOM' },
] as const;

export const WeekDayKeySchema = z.enum(['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']);
export type WeekDayKey = z.infer<typeof WeekDayKeySchema>;

export const DayTypeSchema = z.enum(['training', 'cardio', 'rest', 'custom']);
export type DayType = z.infer<typeof DayTypeSchema>;

export const TimeStringSchema = z
  .string()
  .trim()
  .regex(/^([01]?\d|2[0-4]):[0-5]\d$/, 'Horário inválido (use HH:MM)');

export const CalendarSettingsSchema = z.object({
  startHour: z.number().int().min(0).max(23).default(5),
  endHour: z.number().int().min(1).max(24).default(23),
  wakeTime: TimeStringSchema.default('05:40'),
  sleepTime: TimeStringSchema.default('22:00'),
  snapMinutes: z.number().int().min(5).max(60).default(10),
  hourHeight: z.number().int().min(32).max(120).default(58),
});
export type CalendarSettings = z.infer<typeof CalendarSettingsSchema>;

export const UpdateSettingsSchema = CalendarSettingsSchema.partial();
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsSchema>;

export const CategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  color: z.string().trim().min(1).default('#1a73e8'),
});
export type Category = z.infer<typeof CategorySchema>;

export const CreateCategorySchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1),
  color: z.string().trim().min(1).default('#1a73e8'),
});
export type CreateCategoryInput = z.input<typeof CreateCategorySchema>;

export const RoutineBlockSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1),
  start: TimeStringSchema,
  end: TimeStringSchema,
  categoryId: z.string().min(1).default('pessoal'),
  notes: z.string().default(''),
  optional: z.boolean().default(false),
});
export type RoutineBlock = z.infer<typeof RoutineBlockSchema>;

export const CreateBlockSchema = z.object({
  id: z.string().min(1).optional(),
  title: z.string().trim().min(1),
  start: TimeStringSchema,
  end: TimeStringSchema,
  categoryId: z.string().min(1).default('pessoal'),
  notes: z.string().optional().default(''),
  optional: z.boolean().optional().default(false),
});
export type CreateBlockInput = z.input<typeof CreateBlockSchema>;

export const UpdateBlockSchema = z.object({
  title: z.string().trim().min(1).optional(),
  start: TimeStringSchema.optional(),
  end: TimeStringSchema.optional(),
  categoryId: z.string().min(1).optional(),
  notes: z.string().optional(),
  optional: z.boolean().optional(),
  targetRoutineId: z.string().min(1).optional(),
});
export type UpdateBlockInput = z.input<typeof UpdateBlockSchema>;

export const RoutineStatsSchema = z.object({
  totalMinutes: z.number(),
  optionalMinutes: z.number(),
  freeMinutes: z.number(),
  wakeMinutes: z.number(),
  gridMinutes: z.number(),
  byCategory: z.record(z.string(), z.number()),
});
export type RoutineStats = z.infer<typeof RoutineStatsSchema>;

export const RoutineSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  subtitle: z.string().default(''),
  color: z.string().default('#1a73e8'),
  visible: z.boolean().default(true),
  dayType: DayTypeSchema.default('custom'),
  defaultDietTemplateId: z.string().nullable().default(null),
  blocks: z.array(RoutineBlockSchema).default([]),
  stats: RoutineStatsSchema.optional(),
});
export type Routine = z.infer<typeof RoutineSchema>;

export const CreateRoutineSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1),
  subtitle: z.string().optional().default(''),
  color: z.string().optional().default('#1a73e8'),
  visible: z.boolean().optional().default(true),
  dayType: DayTypeSchema.optional().default('custom'),
  defaultDietTemplateId: z.string().nullable().optional().default(null),
  blocks: z.array(CreateBlockSchema).optional().default([]),
});
export type CreateRoutineInput = z.input<typeof CreateRoutineSchema>;

export const UpdateRoutineSchema = z.object({
  name: z.string().trim().min(1).optional(),
  subtitle: z.string().optional(),
  color: z.string().optional(),
  visible: z.boolean().optional(),
  dayType: DayTypeSchema.optional(),
  defaultDietTemplateId: z.string().nullable().optional(),
  blocks: z.array(CreateBlockSchema).optional(),
});
export type UpdateRoutineInput = z.input<typeof UpdateRoutineSchema>;

export const DuplicateRoutineSchema = z.object({
  name: z.string().trim().min(1).optional(),
  subtitle: z.string().optional(),
  color: z.string().optional(),
});
export type DuplicateRoutineInput = z.input<typeof DuplicateRoutineSchema>;

export const TaskBankItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1),
  duration: z.number().int().min(10).max(480).default(60),
  categoryId: z.string().min(1).default('estudo'),
  notes: z.string().default(''),
  optional: z.boolean().default(false),
});
export type TaskBankItem = z.infer<typeof TaskBankItemSchema>;

export const CreateTaskSchema = z.object({
  id: z.string().min(1).optional(),
  title: z.string().trim().min(1),
  duration: z.number().int().min(10).max(480).default(60),
  categoryId: z.string().min(1).default('estudo'),
  notes: z.string().optional().default(''),
  optional: z.boolean().optional().default(false),
});
export type CreateTaskInput = z.input<typeof CreateTaskSchema>;

export const WeekPlanSchema = z.record(z.string(), z.string());
export type WeekPlan = Record<string, string>;

export const CalendarStateSchema = z.object({
  version: z.number().default(2),
  updatedAt: z.string(),
  settings: CalendarSettingsSchema,
  categories: z.array(CategorySchema),
  routines: z.array(RoutineSchema),
  taskBank: z.array(TaskBankItemSchema),
  weekPlan: WeekPlanSchema,
});
export type CalendarState = z.infer<typeof CalendarStateSchema>;

export const PutStateSchema = z.object({
  version: z.number().optional(),
  settings: CalendarSettingsSchema.partial().optional(),
  categories: z.array(CategorySchema),
  routines: z.array(
    z.object({
      id: z.string().min(1).optional(),
      name: z.string().trim().min(1),
      subtitle: z.string().optional().default(''),
      color: z.string().optional().default('#1a73e8'),
      visible: z.boolean().optional().default(true),
      dayType: DayTypeSchema.optional(),
      defaultDietTemplateId: z.string().nullable().optional(),
      blocks: z.array(CreateBlockSchema).optional().default([]),
    })
  ),
  taskBank: z.array(CreateTaskSchema).optional().default([]),
  weekPlan: WeekPlanSchema.optional().default({}),
});
export type PutStateInput = z.input<typeof PutStateSchema>;
