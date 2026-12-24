import type { WeekDayIntegration, WeekDayKey } from '@meu-espaco/shared';
import type { Db } from '../db/index.js';
import { withTransaction } from '../db/index.js';

export class IntegrationRepository {
  constructor(private readonly db: Db) {}

  listWeekIntegration(): WeekDayIntegration[] {
    const rows = this.db
      .prepare('SELECT day_key, routine_id, workout_session_id, diet_template_id FROM week_plan')
      .all() as Array<{
      day_key: string;
      routine_id: string;
      workout_session_id: string | null;
      diet_template_id: string | null;
    }>;

    return rows.map((r) => ({
      dayKey: r.day_key as WeekDayKey,
      routineId: r.routine_id,
      workoutSessionId: r.workout_session_id,
      dietTemplateId: r.diet_template_id,
    }));
  }

  getWeekDay(dayKey: WeekDayKey): WeekDayIntegration | null {
    const r = this.db
      .prepare(
        'SELECT day_key, routine_id, workout_session_id, diet_template_id FROM week_plan WHERE day_key = ?'
      )
      .get(dayKey) as
      | {
          day_key: string;
          routine_id: string;
          workout_session_id: string | null;
          diet_template_id: string | null;
        }
      | undefined;
    if (!r) return null;
    return {
      dayKey: r.day_key as WeekDayKey,
      routineId: r.routine_id,
      workoutSessionId: r.workout_session_id,
      dietTemplateId: r.diet_template_id,
    };
  }

  updateWeekDay(
    dayKey: WeekDayKey,
    patch: {
      routineId?: string;
      workoutSessionId?: string | null;
      dietTemplateId?: string | null;
    }
  ): WeekDayIntegration | null {
    const cur = this.getWeekDay(dayKey);
    if (!cur) return null;
    const nextRoutineId = patch.routineId ?? cur.routineId;
    const nextWorkout =
      patch.workoutSessionId !== undefined ? patch.workoutSessionId : cur.workoutSessionId;
    const nextDiet =
      patch.dietTemplateId !== undefined ? patch.dietTemplateId : cur.dietTemplateId;

    this.db
      .prepare(
        `UPDATE week_plan
         SET routine_id = ?, workout_session_id = ?, diet_template_id = ?
         WHERE day_key = ?`
      )
      .run(nextRoutineId, nextWorkout, nextDiet, dayKey);

    return this.getWeekDay(dayKey);
  }

  syncWeekSessions(schedule: Record<string, string | null>): void {
    withTransaction(this.db, () => {
      const stmt = this.db.prepare(
        'UPDATE week_plan SET workout_session_id = ? WHERE day_key = ?'
      );
      for (const [dayKey, sessionId] of Object.entries(schedule)) {
        stmt.run(sessionId ?? null, dayKey);
      }
    });
  }
}
