import type {
  CalendarSettings,
  CalendarState,
  Category,
  Routine,
  RoutineBlock,
  RoutineStats,
  TaskBankItem,
  WeekPlan,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId } from '../http/utils.js';
import type { CalendarRepository } from '../repositories/calendarRepo.js';

export function parseTimeToMinutes(value: string | number): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(1440, Math.round(value)));
  }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (h >= 0 && h <= 24 && m >= 0 && m < 60) {
        return Math.min(1440, h * 60 + m);
      }
    }
  }
  return null;
}

export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function normalizeBlock(raw: {
  id?: string;
  title: string;
  start: string;
  end: string;
  categoryId?: string;
  notes?: string;
  optional?: boolean;
}): RoutineBlock {
  const start = parseTimeToMinutes(raw.start);
  const end = parseTimeToMinutes(raw.end);
  if (start === null || end === null || end <= start) {
    throw badRequest('Horário inválido: informe start e end válidos (ex: "05:40" e "07:00") com end > start.');
  }
  return {
    id: raw.id || makeId('blk'),
    title: raw.title.trim() || 'Sem título',
    start: minutesToTime(start),
    end: minutesToTime(end),
    categoryId: raw.categoryId || 'pessoal',
    notes: (raw.notes ?? '').trim(),
    optional: Boolean(raw.optional),
  };
}

export function computeRoutineStats(routine: Routine, settings: CalendarSettings): RoutineStats {
  const dayStart = (settings.startHour ?? 5) * 60;
  const dayEnd = (settings.endHour ?? 23) * 60;
  const wakeStart = parseTimeToMinutes(settings.wakeTime || '05:40') ?? 340;
  const sleepTime = parseTimeToMinutes(settings.sleepTime || '22:00') ?? 1320;

  const byCategory: Record<string, number> = {};
  let totalScheduled = 0;
  let totalOptional = 0;
  const intervals: Array<[number, number]> = [];

  for (const blk of routine.blocks) {
    const s = parseTimeToMinutes(blk.start);
    const e = parseTimeToMinutes(blk.end);
    if (s === null || e === null || e <= s) continue;
    const dur = e - s;
    totalScheduled += dur;
    if (blk.optional) totalOptional += dur;
    byCategory[blk.categoryId] = (byCategory[blk.categoryId] || 0) + dur;

    const cs = Math.max(s, wakeStart);
    const ce = Math.min(e, sleepTime);
    if (ce > cs) intervals.push([cs, ce]);
  }

  intervals.sort((a, b) => a[0] - b[0]);
  let occupiedWake = 0;
  let curS = -1;
  let curE = -1;
  for (const [s, e] of intervals) {
    if (curS === -1) {
      curS = s;
      curE = e;
    } else if (s <= curE) {
      curE = Math.max(curE, e);
    } else {
      occupiedWake += curE - curS;
      curS = s;
      curE = e;
    }
  }
  if (curS !== -1) occupiedWake += curE - curS;

  const wakeDuration = Math.max(0, sleepTime - wakeStart);
  const freeMinutes = Math.max(0, wakeDuration - occupiedWake);

  return {
    totalMinutes: totalScheduled,
    optionalMinutes: totalOptional,
    freeMinutes,
    wakeMinutes: wakeDuration,
    gridMinutes: Math.max(0, dayEnd - dayStart),
    byCategory,
  };
}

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

  replaceState(body: {
    settings?: Partial<CalendarSettings>;
    categories: Category[];
    routines: Array<{
      id?: string;
      name: string;
      subtitle?: string;
      color?: string;
      visible?: boolean;
      dayType?: Routine['dayType'];
      defaultDietTemplateId?: string | null;
      blocks?: Array<{
        id?: string;
        title: string;
        start: string;
        end: string;
        categoryId?: string;
        notes?: string;
        optional?: boolean;
      }>;
    }>;
    taskBank?: Array<{
      id?: string;
      title: string;
      duration?: number;
      categoryId?: string;
      notes?: string;
      optional?: boolean;
    }>;
    weekPlan?: WeekPlan;
  }): CalendarState {
    if (body.routines.length === 0) {
      throw badRequest('Mantenha pelo menos uma rotina.');
    }
    const mergedSettings: CalendarSettings = {
      ...this.repo.getSettings(),
      ...(body.settings ?? {}),
    };
    const routines: Routine[] = body.routines.map((r) => ({
      id: r.id || makeId('rt'),
      name: r.name.trim() || 'Rotina',
      subtitle: (r.subtitle ?? '').trim(),
      color: r.color || '#1a73e8',
      visible: r.visible !== false,
      dayType: r.dayType ?? 'custom',
      defaultDietTemplateId: r.defaultDietTemplateId ?? null,
      blocks: (r.blocks ?? []).map(normalizeBlock),
    }));
    const taskBank: TaskBankItem[] = (body.taskBank ?? []).map((t) => ({
      id: t.id || makeId('tsk'),
      title: t.title.trim() || 'Tarefa',
      duration: Math.max(10, Math.min(480, Number(t.duration) || 60)),
      categoryId: t.categoryId || 'estudo',
      notes: (t.notes ?? '').trim(),
      optional: Boolean(t.optional),
    }));

    this.repo.replaceFullState({
      settings: mergedSettings,
      categories: body.categories,
      routines,
      taskBank,
      weekPlan: body.weekPlan ?? {},
    });

    return this.getState();
  }

  buildMarkdownSummary(): string {
    const state = this.getState();
    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));
    const lines: string[] = [
      '# Cronograma de Rotinas — Meu Espaço',
      `Atualizado em: ${state.updatedAt}`,
      '',
    ];

    for (const r of state.routines) {
      const stats = r.stats ?? computeRoutineStats(r, state.settings);
      lines.push(`## ${r.name}${r.subtitle ? ` — ${r.subtitle}` : ''}`);
      lines.push(`- Visível na comparação: ${r.visible ? 'Sim' : 'Não'}`);
      lines.push(
        `- Ocupado: ${formatDuration(stats.totalMinutes)} | Livre (acordado): ${formatDuration(stats.freeMinutes)}`
      );
      const sorted = [...r.blocks].sort(
        (a, b) => (parseTimeToMinutes(a.start) ?? 0) - (parseTimeToMinutes(b.start) ?? 0)
      );
      for (const b of sorted) {
        const cat = catMap[b.categoryId] || b.categoryId;
        const opt = b.optional ? ' [Opcional]' : '';
        const notes = b.notes ? ` — ${b.notes}` : '';
        lines.push(`  - ${b.start}–${b.end} | **${b.title}** (${cat})${opt}${notes}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  updateSettings(patch: Partial<CalendarSettings>): CalendarSettings {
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

  createRoutine(input: {
    id?: string;
    name: string;
    subtitle?: string;
    color?: string;
    visible?: boolean;
    dayType?: Routine['dayType'];
    defaultDietTemplateId?: string | null;
    blocks?: Array<{
      id?: string;
      title: string;
      start: string;
      end: string;
      categoryId?: string;
      notes?: string;
      optional?: boolean;
    }>;
  }): Routine {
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

  updateRoutine(
    id: string,
    patch: {
      name?: string;
      subtitle?: string;
      color?: string;
      visible?: boolean;
      dayType?: Routine['dayType'];
      defaultDietTemplateId?: string | null;
      blocks?: Array<{
        id?: string;
        title: string;
        start: string;
        end: string;
        categoryId?: string;
        notes?: string;
        optional?: boolean;
      }>;
    }
  ): Routine {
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

  duplicateRoutine(id: string, overrides?: { name?: string; subtitle?: string; color?: string }): Routine {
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

  addBlock(
    routineId: string,
    input: {
      id?: string;
      title: string;
      start: string;
      end: string;
      categoryId?: string;
      notes?: string;
      optional?: boolean;
    }
  ): RoutineBlock {
    const rt = this.repo.getRoutineById(routineId);
    if (!rt) throw notFound('Rotina não encontrada.');
    const blk = normalizeBlock(input);
    return this.repo.addBlock(routineId, blk);
  }

  updateBlock(
    routineId: string,
    blockId: string,
    patch: {
      title?: string;
      start?: string;
      end?: string;
      categoryId?: string;
      notes?: string;
      optional?: boolean;
      targetRoutineId?: string;
    }
  ): RoutineBlock {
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

  createTask(input: {
    id?: string;
    title: string;
    duration?: number;
    categoryId?: string;
    notes?: string;
    optional?: boolean;
  }): TaskBankItem {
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

  createCategory(input: { id?: string; name: string; color?: string }): Category {
    return this.repo.createCategory({
      id: input.id || makeId('cat'),
      name: input.name.trim(),
      color: input.color || '#1a73e8',
    });
  }
}
