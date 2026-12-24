import type {
  CalendarSettings,
  Category,
  DayType,
  Routine,
  RoutineBlock,
  TaskBankItem,
  UpdateSettingsInput,
  WeekPlan,
} from '@meu-espaco/shared';
import type { Db } from '../db/index.js';
import { withTransaction } from '../db/index.js';

export interface ReplaceCalendarStateInput {
  settings: CalendarSettings;
  categories: Category[];
  routines: Routine[];
  taskBank: TaskBankItem[];
  weekPlan: WeekPlan;
}

export class CalendarRepository {
  constructor(private readonly db: Db) {}

  getUpdatedAt(): string {
    const row = this.db
      .prepare("SELECT value FROM app_meta WHERE key = 'calendar_updated_at'")
      .get() as { value: string } | undefined;
    return row?.value ?? new Date().toISOString();
  }

  touchUpdatedAt(): string {
    const now = new Date().toISOString();
    this.db
      .prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('calendar_updated_at', ?)")
      .run(now);
    return now;
  }

  getSettings(): CalendarSettings {
    const row = this.db.prepare('SELECT * FROM settings WHERE id = 1').get() as {
      start_hour: number;
      end_hour: number;
      wake_time: string;
      sleep_time: string;
      snap_minutes: number;
      hour_height: number;
    };
    return {
      startHour: row.start_hour,
      endHour: row.end_hour,
      wakeTime: row.wake_time,
      sleepTime: row.sleep_time,
      snapMinutes: row.snap_minutes,
      hourHeight: row.hour_height,
    };
  }

  updateSettings(patch: UpdateSettingsInput): CalendarSettings {
    const current = this.getSettings();
    const merged: CalendarSettings = { ...current, ...patch };
    this.db
      .prepare(
        `UPDATE settings
         SET start_hour = ?, end_hour = ?, wake_time = ?, sleep_time = ?, snap_minutes = ?, hour_height = ?
         WHERE id = 1`
      )
      .run(
        merged.startHour,
        merged.endHour,
        merged.wakeTime,
        merged.sleepTime,
        merged.snapMinutes,
        merged.hourHeight
      );
    this.touchUpdatedAt();
    return merged;
  }

  listCategories(): Category[] {
    const rows = this.db
      .prepare('SELECT id, name, color FROM categories ORDER BY sort_order ASC, name ASC')
      .all() as Array<{ id: string; name: string; color: string }>;
    return rows;
  }

  createCategory(cat: Category): Category {
    const maxRow = this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM categories').get() as {
      m: number;
    };
    this.db
      .prepare('INSERT INTO categories (id, name, color, sort_order) VALUES (?, ?, ?, ?)')
      .run(cat.id, cat.name, cat.color, Number(maxRow.m) + 1);
    this.touchUpdatedAt();
    return cat;
  }

  listRoutines(): Routine[] {
    const routineRows = this.db
      .prepare('SELECT * FROM routines ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      name: string;
      subtitle: string;
      color: string;
      visible: number;
      day_type: string;
      default_diet_template_id: string | null;
    }>;

    const blockRows = this.db
      .prepare('SELECT * FROM routine_blocks ORDER BY start_time ASC, id ASC')
      .all() as Array<{
      id: string;
      routine_id: string;
      title: string;
      start_time: string;
      end_time: string;
      category_id: string;
      notes: string;
      optional: number;
    }>;

    const blocksByRoutine = new Map<string, RoutineBlock[]>();
    for (const b of blockRows) {
      const list = blocksByRoutine.get(b.routine_id) ?? [];
      list.push({
        id: b.id,
        title: b.title,
        start: b.start_time,
        end: b.end_time,
        categoryId: b.category_id,
        notes: b.notes,
        optional: Boolean(b.optional),
      });
      blocksByRoutine.set(b.routine_id, list);
    }

    return routineRows.map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: r.subtitle,
      color: r.color,
      visible: Boolean(r.visible),
      dayType: (r.day_type as DayType) || 'custom',
      defaultDietTemplateId: r.default_diet_template_id ?? null,
      blocks: blocksByRoutine.get(r.id) ?? [],
    }));
  }

  getRoutineById(id: string): Routine | null {
    const r = this.db.prepare('SELECT * FROM routines WHERE id = ?').get(id) as
      | {
          id: string;
          name: string;
          subtitle: string;
          color: string;
          visible: number;
          day_type: string;
          default_diet_template_id: string | null;
        }
      | undefined;
    if (!r) return null;

    const blockRows = this.db
      .prepare('SELECT * FROM routine_blocks WHERE routine_id = ? ORDER BY start_time ASC, id ASC')
      .all(id) as Array<{
      id: string;
      title: string;
      start_time: string;
      end_time: string;
      category_id: string;
      notes: string;
      optional: number;
    }>;

    return {
      id: r.id,
      name: r.name,
      subtitle: r.subtitle,
      color: r.color,
      visible: Boolean(r.visible),
      dayType: (r.day_type as DayType) || 'custom',
      defaultDietTemplateId: r.default_diet_template_id ?? null,
      blocks: blockRows.map((b) => ({
        id: b.id,
        title: b.title,
        start: b.start_time,
        end: b.end_time,
        categoryId: b.category_id,
        notes: b.notes,
        optional: Boolean(b.optional),
      })),
    };
  }

  createRoutine(routine: Routine, afterRoutineId?: string): Routine {
    withTransaction(this.db, () => {
      let sortOrder = 0;
      if (afterRoutineId) {
        const ref = this.db
          .prepare('SELECT sort_order FROM routines WHERE id = ?')
          .get(afterRoutineId) as { sort_order: number } | undefined;
        if (ref) {
          sortOrder = Number(ref.sort_order) + 1;
          this.db
            .prepare('UPDATE routines SET sort_order = sort_order + 1 WHERE sort_order >= ?')
            .run(sortOrder);
        }
      } else {
        const maxRow = this.db
          .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM routines')
          .get() as { m: number };
        sortOrder = Number(maxRow.m) + 1;
      }

      this.db
        .prepare(
          `INSERT INTO routines
           (id, name, subtitle, color, visible, day_type, default_diet_template_id, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          routine.id,
          routine.name,
          routine.subtitle,
          routine.color,
          routine.visible ? 1 : 0,
          routine.dayType,
          routine.defaultDietTemplateId,
          sortOrder
        );

      const insBlk = this.db.prepare(
        `INSERT INTO routine_blocks
         (id, routine_id, title, start_time, end_time, category_id, notes, optional)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const b of routine.blocks) {
        insBlk.run(
          b.id,
          routine.id,
          b.title,
          b.start,
          b.end,
          b.categoryId,
          b.notes,
          b.optional ? 1 : 0
        );
      }
      this.touchUpdatedAt();
    });
    return routine;
  }

  updateRoutine(routine: Routine, replaceBlocks: boolean): Routine {
    withTransaction(this.db, () => {
      this.db
        .prepare(
          `UPDATE routines
           SET name = ?, subtitle = ?, color = ?, visible = ?, day_type = ?, default_diet_template_id = ?
           WHERE id = ?`
        )
        .run(
          routine.name,
          routine.subtitle,
          routine.color,
          routine.visible ? 1 : 0,
          routine.dayType,
          routine.defaultDietTemplateId,
          routine.id
        );

      if (replaceBlocks) {
        this.db.prepare('DELETE FROM routine_blocks WHERE routine_id = ?').run(routine.id);
        const insBlk = this.db.prepare(
          `INSERT INTO routine_blocks
           (id, routine_id, title, start_time, end_time, category_id, notes, optional)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const b of routine.blocks) {
          insBlk.run(
            b.id,
            routine.id,
            b.title,
            b.start,
            b.end,
            b.categoryId,
            b.notes,
            b.optional ? 1 : 0
          );
        }
      }
      this.touchUpdatedAt();
    });
    return routine;
  }

  deleteRoutine(id: string, fallbackId: string): void {
    withTransaction(this.db, () => {
      this.db
        .prepare('UPDATE week_plan SET routine_id = ? WHERE routine_id = ?')
        .run(fallbackId, id);
      this.db.prepare('DELETE FROM routines WHERE id = ?').run(id);
      this.touchUpdatedAt();
    });
  }

  addBlock(routineId: string, block: RoutineBlock): RoutineBlock {
    this.db
      .prepare(
        `INSERT INTO routine_blocks
         (id, routine_id, title, start_time, end_time, category_id, notes, optional)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        block.id,
        routineId,
        block.title,
        block.start,
        block.end,
        block.categoryId,
        block.notes,
        block.optional ? 1 : 0
      );
    this.touchUpdatedAt();
    return block;
  }

  updateBlock(routineId: string, block: RoutineBlock, targetRoutineId?: string): RoutineBlock {
    const dstId = targetRoutineId || routineId;
    this.db
      .prepare(
        `UPDATE routine_blocks
         SET routine_id = ?, title = ?, start_time = ?, end_time = ?, category_id = ?, notes = ?, optional = ?
         WHERE id = ? AND routine_id = ?`
      )
      .run(
        dstId,
        block.title,
        block.start,
        block.end,
        block.categoryId,
        block.notes,
        block.optional ? 1 : 0,
        block.id,
        routineId
      );
    this.touchUpdatedAt();
    return block;
  }

  deleteBlock(routineId: string, blockId: string): boolean {
    const info = this.db
      .prepare('DELETE FROM routine_blocks WHERE id = ? AND routine_id = ?')
      .run(blockId, routineId);
    if (Number(info.changes) > 0) {
      this.touchUpdatedAt();
      return true;
    }
    return false;
  }

  listTasks(): TaskBankItem[] {
    const rows = this.db
      .prepare('SELECT * FROM task_bank ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      title: string;
      duration: number;
      category_id: string;
      notes: string;
      optional: number;
    }>;
    return rows.map((t) => ({
      id: t.id,
      title: t.title,
      duration: t.duration,
      categoryId: t.category_id,
      notes: t.notes,
      optional: Boolean(t.optional),
    }));
  }

  createTask(task: TaskBankItem): TaskBankItem {
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM task_bank')
      .get() as { m: number };
    this.db
      .prepare(
        `INSERT INTO task_bank (id, title, duration, category_id, notes, optional, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        task.id,
        task.title,
        task.duration,
        task.categoryId,
        task.notes,
        task.optional ? 1 : 0,
        Number(maxRow.m) + 1
      );
    this.touchUpdatedAt();
    return task;
  }

  deleteTask(id: string): TaskBankItem | null {
    const row = this.db.prepare('SELECT * FROM task_bank WHERE id = ?').get(id) as
      | {
          id: string;
          title: string;
          duration: number;
          category_id: string;
          notes: string;
          optional: number;
        }
      | undefined;
    if (!row) return null;
    this.db.prepare('DELETE FROM task_bank WHERE id = ?').run(id);
    this.touchUpdatedAt();
    return {
      id: row.id,
      title: row.title,
      duration: row.duration,
      categoryId: row.category_id,
      notes: row.notes,
      optional: Boolean(row.optional),
    };
  }

  getWeekPlan(): WeekPlan {
    const rows = this.db.prepare('SELECT day_key, routine_id FROM week_plan').all() as Array<{
      day_key: string;
      routine_id: string;
    }>;
    const plan: WeekPlan = {};
    for (const r of rows) {
      plan[r.day_key] = r.routine_id;
    }
    return plan;
  }

  updateWeekPlan(patch: WeekPlan): WeekPlan {
    withTransaction(this.db, () => {
      const upsert = this.db.prepare(
        `INSERT INTO week_plan (day_key, routine_id)
         VALUES (?, ?)
         ON CONFLICT(day_key) DO UPDATE SET routine_id = excluded.routine_id`
      );
      for (const [dayKey, routineId] of Object.entries(patch)) {
        upsert.run(dayKey, routineId);
      }
      this.touchUpdatedAt();
    });
    return this.getWeekPlan();
  }

  replaceFullState(input: ReplaceCalendarStateInput): string {
    let updatedAt = '';
    withTransaction(this.db, () => {
      // Preserve integration metadata (workout_session_id, diet_template_id) per day_key
      const prevWeekRows = this.db
        .prepare('SELECT day_key, workout_session_id, diet_template_id FROM week_plan')
        .all() as Array<{
        day_key: string;
        workout_session_id: string | null;
        diet_template_id: string | null;
      }>;
      const prevWeekMeta = new Map(prevWeekRows.map((r) => [r.day_key, r]));

      // Preserve routine day_type & default_diet_template_id when caller omits them
      const prevRoutines = this.db
        .prepare('SELECT id, day_type, default_diet_template_id FROM routines')
        .all() as Array<{ id: string; day_type: string; default_diet_template_id: string | null }>;
      const prevRoutineMeta = new Map(prevRoutines.map((r) => [r.id, r]));

      this.db
        .prepare(
          `UPDATE settings
           SET start_hour = ?, end_hour = ?, wake_time = ?, sleep_time = ?, snap_minutes = ?, hour_height = ?
           WHERE id = 1`
        )
        .run(
          input.settings.startHour,
          input.settings.endHour,
          input.settings.wakeTime,
          input.settings.sleepTime,
          input.settings.snapMinutes,
          input.settings.hourHeight
        );

      this.db.prepare('DELETE FROM categories').run();
      const insCat = this.db.prepare(
        'INSERT INTO categories (id, name, color, sort_order) VALUES (?, ?, ?, ?)'
      );
      input.categories.forEach((c, idx) => insCat.run(c.id, c.name, c.color, idx));

      this.db.prepare('DELETE FROM week_plan').run();
      this.db.prepare('DELETE FROM routine_blocks').run();
      this.db.prepare('DELETE FROM routines').run();

      const insRt = this.db.prepare(
        `INSERT INTO routines
         (id, name, subtitle, color, visible, day_type, default_diet_template_id, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insBlk = this.db.prepare(
        `INSERT INTO routine_blocks
         (id, routine_id, title, start_time, end_time, category_id, notes, optional)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );

      input.routines.forEach((rt, idx) => {
        const prev = prevRoutineMeta.get(rt.id);
        insRt.run(
          rt.id,
          rt.name,
          rt.subtitle,
          rt.color,
          rt.visible ? 1 : 0,
          rt.dayType ?? (prev?.day_type as DayType) ?? 'custom',
          rt.defaultDietTemplateId !== undefined
            ? rt.defaultDietTemplateId
            : (prev?.default_diet_template_id ?? null),
          idx
        );
        for (const b of rt.blocks) {
          insBlk.run(
            b.id,
            rt.id,
            b.title,
            b.start,
            b.end,
            b.categoryId,
            b.notes,
            b.optional ? 1 : 0
          );
        }
      });

      this.db.prepare('DELETE FROM task_bank').run();
      const insTask = this.db.prepare(
        `INSERT INTO task_bank (id, title, duration, category_id, notes, optional, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      input.taskBank.forEach((t, idx) => {
        insTask.run(t.id, t.title, t.duration, t.categoryId, t.notes, t.optional ? 1 : 0, idx);
      });

      const validRoutineIds = new Set(input.routines.map((r) => r.id));
      const fallbackId = input.routines[0]?.id;
      const insWeek = this.db.prepare(
        `INSERT INTO week_plan (day_key, routine_id, workout_session_id, diet_template_id)
         VALUES (?, ?, ?, ?)`
      );
      for (const dayKey of ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']) {
        const requested = input.weekPlan[dayKey];
        const rtId = requested && validRoutineIds.has(requested) ? requested : fallbackId;
        if (!rtId) continue;
        const meta = prevWeekMeta.get(dayKey);
        insWeek.run(dayKey, rtId, meta?.workout_session_id ?? null, meta?.diet_template_id ?? null);
      }

      updatedAt = this.touchUpdatedAt();
    });
    return updatedAt;
  }
}
