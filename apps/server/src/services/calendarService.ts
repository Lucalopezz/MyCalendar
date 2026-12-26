import type {
  CalendarSettings,
  CalendarState,
  Category,
  CreateBlockInput,
  CreateCategoryInput,
  CreateRoutineInput,
  CreateTaskInput,
  DuplicateRoutineInput,
  PutStateInput,
  Routine,
  RoutineBlock,
  TaskBankItem,
  UpdateBlockInput,
  UpdateRoutineInput,
  UpdateSettingsInput,
  WeekPlan,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId } from '../http/utils.js';
import type { CalendarRepository } from '../repositories/calendarRepo.js';
import {
  computeRoutineStats,
  formatCalendarMarkdownSummary,
  normalizeBlock,
} from '../utils/calendar.js';

export class CalendarService {
  constructor(private readonly repo: CalendarRepository) {}

  getState(): CalendarState {
    const settings = this.repo.getSettings();
    const categories = this.repo.listCategories();
    const routines = this.repo.listRoutines().map((r) => ({
      ...r,
      stats: computeRoutineStats(r, settings),
    }));
    const taskBank = this.repo.listTasks();
    const weekPlan = this.repo.getWeekPlan();
    const updatedAt = this.repo.getUpdatedAt();

    return {
      version: 2,
      updatedAt,
      settings,
      categories,
      routines,
      taskBank,
      weekPlan,
    };
  }

  /**
   * Substitui o estado completo do calendário de forma transacional,
   * normalizando blocos, tarefas e categorias antes de persistir.
   */
  replaceState(body: PutStateInput): CalendarState {
    if (body.routines.length === 0) {
      throw badRequest('Mantenha pelo menos uma rotina.');
    }
    const mergedSettings: CalendarSettings = {
      ...this.repo.getSettings(),
      ...(body.settings ?? {}),
    };
    const existingRoutinesById = new Map(this.repo.listRoutines().map((r) => [r.id, r]));
    const routines: Routine[] = body.routines.map((r) => {
      const id = r.id || makeId('rt');
      const prev = existingRoutinesById.get(id);
      return {
        id,
        name: r.name.trim() || 'Rotina',
        subtitle: (r.subtitle ?? '').trim(),
        color: r.color || '#1a73e8',
        visible: r.visible !== false,
        dayType: r.dayType ?? prev?.dayType ?? 'custom',
        defaultDietTemplateId:
          r.defaultDietTemplateId !== undefined
            ? r.defaultDietTemplateId
            : (prev?.defaultDietTemplateId ?? null),
        blocks: (r.blocks ?? []).map(normalizeBlock),
      };
    });
    const taskBank: TaskBankItem[] = (body.taskBank ?? []).map((t) => ({
      id: t.id || makeId('tsk'),
      title: t.title.trim() || 'Tarefa',
      duration: Math.max(10, Math.min(480, Number(t.duration) || 60)),
      categoryId: t.categoryId || 'estudo',
      notes: (t.notes ?? '').trim(),
      optional: Boolean(t.optional),
    }));
    const categories: Category[] = body.categories.map((c) => ({
      id: c.id,
      name: c.name.trim(),
      color: c.color || '#1a73e8',
    }));

    this.repo.replaceFullState({
      settings: mergedSettings,
      categories,
      routines,
      taskBank,
      weekPlan: body.weekPlan ?? {},
    });

    return this.getState();
  }

  buildMarkdownSummary(): string {
    return formatCalendarMarkdownSummary(this.getState());
  }

  updateSettings(patch: UpdateSettingsInput): CalendarSettings {
    const cur = this.repo.getSettings();
    const startHour = patch.startHour ?? cur.startHour;
    const endHour = patch.endHour ?? cur.endHour;
    if (endHour <= startHour) {
      throw badRequest('Horário final da grade precisa ser maior que o inicial.');
    }
    return this.repo.updateSettings(patch);
  }

  updateWeekPlan(patch: WeekPlan): WeekPlan {
    for (const routineId of Object.values(patch)) {
      if (!this.repo.getRoutineById(routineId)) {
        throw notFound(`Rotina não encontrada: ${routineId}`);
      }
    }
    return this.repo.updateWeekPlan(patch);
  }

  listRoutines(): Routine[] {
    const settings = this.repo.getSettings();
    return this.repo.listRoutines().map((r) => ({
      ...r,
      stats: computeRoutineStats(r, settings),
    }));
  }

  getRoutine(id: string): Routine {
    const r = this.repo.getRoutineById(id);
    if (!r) throw notFound('Rotina não encontrada.');
    return { ...r, stats: computeRoutineStats(r, this.repo.getSettings()) };
  }

  createRoutine(input: CreateRoutineInput): Routine {
    const routine: Routine = {
      id: input.id || makeId('rt'),
      name: input.name.trim(),
      subtitle: (input.subtitle ?? '').trim(),
      color: input.color || '#1a73e8',
      visible: input.visible !== false,
      dayType: input.dayType ?? 'custom',
      defaultDietTemplateId: input.defaultDietTemplateId ?? null,
      blocks: (input.blocks ?? []).map(normalizeBlock),
    };
    this.repo.createRoutine(routine);
    return this.getRoutine(routine.id);
  }

  updateRoutine(id: string, patch: UpdateRoutineInput): Routine {
    const cur = this.repo.getRoutineById(id);
    if (!cur) throw notFound('Rotina não encontrada.');

    const updated: Routine = {
      ...cur,
      name: patch.name !== undefined ? patch.name.trim() : cur.name,
      subtitle: patch.subtitle !== undefined ? patch.subtitle.trim() : cur.subtitle,
      color: patch.color !== undefined ? patch.color : cur.color,
      visible: patch.visible !== undefined ? patch.visible : cur.visible,
      dayType: patch.dayType !== undefined ? patch.dayType : cur.dayType,
      defaultDietTemplateId:
        patch.defaultDietTemplateId !== undefined
          ? patch.defaultDietTemplateId
          : cur.defaultDietTemplateId,
      blocks: patch.blocks ? patch.blocks.map(normalizeBlock) : cur.blocks,
    };

    this.repo.updateRoutine(updated, Boolean(patch.blocks));
    return this.getRoutine(id);
  }

  duplicateRoutine(id: string, overrides?: DuplicateRoutineInput): Routine {
    const orig = this.repo.getRoutineById(id);
    if (!orig) throw notFound('Rotina não encontrada.');

    const copy: Routine = {
      id: makeId('rt'),
      name: overrides?.name?.trim() || `${orig.name} (Cópia)`,
      subtitle: overrides?.subtitle !== undefined ? overrides.subtitle.trim() : orig.subtitle,
      color: overrides?.color || orig.color,
      visible: true,
      dayType: orig.dayType,
      defaultDietTemplateId: orig.defaultDietTemplateId,
      blocks: orig.blocks.map((b) => ({ ...b, id: makeId('blk') })),
    };

    this.repo.createRoutine(copy, orig.id);
    return this.getRoutine(copy.id);
  }

  deleteRoutine(id: string): Routine {
    const all = this.repo.listRoutines();
    if (all.length <= 1) {
      throw badRequest('Mantenha pelo menos uma rotina.');
    }
    const target = all.find((r) => r.id === id);
    if (!target) throw notFound('Rotina não encontrada.');
    const fallback = all.find((r) => r.id !== id)!;
    this.repo.deleteRoutine(id, fallback.id);
    return target;
  }

  addBlock(routineId: string, input: CreateBlockInput): RoutineBlock {
    const rt = this.repo.getRoutineById(routineId);
    if (!rt) throw notFound('Rotina não encontrada.');
    const blk = normalizeBlock(input);
    return this.repo.addBlock(routineId, blk);
  }

  updateBlock(routineId: string, blockId: string, patch: UpdateBlockInput): RoutineBlock {
    const rt = this.repo.getRoutineById(routineId);
    if (!rt) throw notFound('Rotina não encontrada.');
    const existing = rt.blocks.find((b) => b.id === blockId);
    if (!existing) throw notFound('Bloco não encontrado.');

    if (patch.targetRoutineId && patch.targetRoutineId !== routineId) {
      if (!this.repo.getRoutineById(patch.targetRoutineId)) {
        throw notFound('Rotina de destino não encontrada.');
      }
    }

    const merged = normalizeBlock({
      ...existing,
      ...patch,
      id: blockId,
    });
    return this.repo.updateBlock(routineId, merged, patch.targetRoutineId);
  }

  deleteBlock(routineId: string, blockId: string): RoutineBlock {
    const rt = this.repo.getRoutineById(routineId);
    if (!rt) throw notFound('Rotina não encontrada.');
    const existing = rt.blocks.find((b) => b.id === blockId);
    if (!existing) throw notFound('Bloco não encontrado.');
    this.repo.deleteBlock(routineId, blockId);
    return existing;
  }

  listTasks(): TaskBankItem[] {
    return this.repo.listTasks();
  }

  createTask(input: CreateTaskInput): TaskBankItem {
    const task: TaskBankItem = {
      id: input.id || makeId('tsk'),
      title: input.title.trim(),
      duration: Math.max(10, Math.min(480, Number(input.duration) || 60)),
      categoryId: input.categoryId || 'estudo',
      notes: (input.notes ?? '').trim(),
      optional: Boolean(input.optional),
    };
    return this.repo.createTask(task);
  }

  deleteTask(id: string): TaskBankItem {
    const deleted = this.repo.deleteTask(id);
    if (!deleted) throw notFound('Tarefa não encontrada.');
    return deleted;
  }

  listCategories(): Category[] {
    return this.repo.listCategories();
  }

  createCategory(input: CreateCategoryInput): Category {
    return this.repo.createCategory({
      id: input.id || makeId('cat'),
      name: input.name.trim(),
      color: input.color || '#1a73e8',
    });
  }
}
