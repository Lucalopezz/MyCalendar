import fs from 'node:fs';
import type { DayType } from '@meu-espaco/shared';
import type { Db } from './connection.js';
import { withTransaction } from './connection.js';

interface LegacySettings {
  startHour?: number;
  endHour?: number;
  wakeTime?: string;
  sleepTime?: string;
  snapMinutes?: number;
  hourHeight?: number;
}

interface LegacyCategory {
  id: string;
  name: string;
  color: string;
}

interface LegacyBlock {
  id: string;
  title: string;
  start: string;
  end: string;
  categoryId?: string;
  notes?: string;
  optional?: boolean;
}

interface LegacyRoutine {
  id: string;
  name: string;
  subtitle?: string;
  color?: string;
  visible?: boolean;
  blocks?: LegacyBlock[];
}

interface LegacyTask {
  id: string;
  title: string;
  duration?: number;
  categoryId?: string;
  notes?: string;
  optional?: boolean;
}

interface LegacyState {
  updatedAt?: string;
  settings?: LegacySettings;
  categories?: LegacyCategory[];
  routines?: LegacyRoutine[];
  taskBank?: LegacyTask[];
  weekPlan?: Record<string, string>;
}

/**
 * Infere o tipo de dia (`training`, `cardio`, `rest` ou `custom`) a partir do nome,
 * identificador e categorias de blocos de uma rotina vinda do JSON legado.
 */
function inferDayType(name: string, id: string, blocks: Array<{ categoryId?: string }>): DayType {
  const lower = `${id} ${name}`.toLowerCase();
  if (lower.includes('cardio')) return 'cardio';
  if (lower.includes('descanso') || lower.includes('fds') || lower.includes('fim de semana')) return 'rest';
  if (lower.includes('treino') || blocks.some((b) => b.categoryId === 'treino')) return 'training';
  return 'custom';
}

/**
 * Importa automaticamente o arquivo legado `data/routines.json` (ou o exemplo padrão)
 * para as tabelas de calendário caso o banco SQLite ainda não possua nenhuma rotina.
 */
export function importLegacyCalendarIfEmpty(
  db: Db,
  legacyJsonPath: string,
  exampleJsonPath: string
): boolean {
  const countRow = db.prepare('SELECT COUNT(*) as c FROM routines').get() as { c: number };
  if (Number(countRow.c) > 0) return false;

  const sourcePath = fs.existsSync(legacyJsonPath)
    ? legacyJsonPath
    : fs.existsSync(exampleJsonPath)
      ? exampleJsonPath
      : null;

  if (!sourcePath) return false;

  const raw = JSON.parse(fs.readFileSync(sourcePath, 'utf8')) as LegacyState;

  withTransaction(db, () => {
    const s = raw.settings ?? {};
    db.prepare(
      `UPDATE settings
       SET start_hour = ?, end_hour = ?, wake_time = ?, sleep_time = ?, snap_minutes = ?, hour_height = ?
       WHERE id = 1`
    ).run(
      s.startHour ?? 5,
      s.endHour ?? 23,
      s.wakeTime ?? '05:40',
      s.sleepTime ?? '22:00',
      s.snapMinutes ?? 10,
      s.hourHeight ?? 58
    );

    const insCat = db.prepare(
      'INSERT OR REPLACE INTO categories (id, name, color, sort_order) VALUES (?, ?, ?, ?)'
    );
    (raw.categories ?? []).forEach((c, idx) => {
      insCat.run(c.id, c.name, c.color || '#1a73e8', idx);
    });

    const insRoutine = db.prepare(
      `INSERT OR REPLACE INTO routines
       (id, name, subtitle, color, visible, day_type, default_diet_template_id, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`
    );
    const insBlock = db.prepare(
      `INSERT OR REPLACE INTO routine_blocks
       (id, routine_id, title, start_time, end_time, category_id, notes, optional)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    (raw.routines ?? []).forEach((rt, idx) => {
      const blocks = rt.blocks ?? [];
      const dayType = inferDayType(rt.name, rt.id, blocks);
      insRoutine.run(
        rt.id,
        rt.name,
        rt.subtitle ?? '',
        rt.color ?? '#1a73e8',
        rt.visible === false ? 0 : 1,
        dayType,
        idx
      );
      for (const blk of blocks) {
        insBlock.run(
          blk.id,
          rt.id,
          blk.title,
          blk.start,
          blk.end,
          blk.categoryId ?? 'pessoal',
          blk.notes ?? '',
          blk.optional ? 1 : 0
        );
      }
    });

    const insTask = db.prepare(
      `INSERT OR REPLACE INTO task_bank
       (id, title, duration, category_id, notes, optional, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    (raw.taskBank ?? []).forEach((t, idx) => {
      insTask.run(
        t.id,
        t.title,
        t.duration ?? 60,
        t.categoryId ?? 'estudo',
        t.notes ?? '',
        t.optional ? 1 : 0,
        idx
      );
    });

    const insWeek = db.prepare(
      'INSERT OR REPLACE INTO week_plan (day_key, routine_id, workout_session_id, diet_template_id) VALUES (?, ?, NULL, NULL)'
    );
    const firstRoutineId = raw.routines?.[0]?.id;
    const week = raw.weekPlan ?? {};
    for (const dayKey of ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']) {
      const rtId = week[dayKey] || firstRoutineId;
      if (rtId) insWeek.run(dayKey, rtId);
    }

    db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
      'calendar_updated_at',
      raw.updatedAt ?? new Date().toISOString()
    );
    db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
      'legacy_imported_from',
      sourcePath
    );
  });

  return true;
}
