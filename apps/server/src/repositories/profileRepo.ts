import type {
  BiologicalSex,
  CalorieGoalMode,
  UpdateNutritionGoalsInput,
  WeightLog,
} from '@meu-espaco/shared';
import type { Db } from '../db/index.js';
import { withTransaction } from '../db/index.js';

export interface CreateWeightLogRepoInput {
  id: string;
  logDate: string;
  weightKg: number | null;
  fasting: boolean;
  notes: string;
  createdAt: string;
}

export interface UpdateWeightLogRepoInput {
  logDate?: string;
  weightKg?: number | null;
  fasting?: boolean;
  notes?: string;
}

export interface RawUserProfileRow {
  name: string;
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  activityFactor: number;
  goalMode: CalorieGoalMode;
  weeklyWorkouts: number;
  weeklyCardioSessions: number;
  dailySteps: number;
  updatedAt: string;
}

export interface SaveProfileRepoInput {
  profile: RawUserProfileRow;
  goalsPatch?: UpdateNutritionGoalsInput;
}

export class ProfileRepository {
  constructor(private readonly db: Db) {}

  getProfileRow(): RawUserProfileRow {
    const row = this.db.prepare('SELECT * FROM user_profile WHERE id = 1').get() as
      | {
          name: string;
          sex: string;
          age: number;
          height_cm: number;
          activity_factor: number;
          goal_mode: string;
          weekly_workouts: number;
          weekly_cardio_sessions: number;
          daily_steps: number;
          updated_at: string;
        }
      | undefined;

    if (!row) {
      const now = new Date().toISOString();
      this.db
        .prepare(
          `INSERT OR IGNORE INTO user_profile
           (id, name, sex, age, height_cm, activity_factor, goal_mode, weekly_workouts, weekly_cardio_sessions, daily_steps, updated_at)
           VALUES (1, '', 'male', 22, 175, 1.55, 'maintenance', 4, 2, 7500, ?)`
        )
        .run(now);
      return {
        name: '',
        sex: 'male',
        age: 22,
        heightCm: 175,
        activityFactor: 1.55,
        goalMode: 'maintenance',
        weeklyWorkouts: 4,
        weeklyCardioSessions: 2,
        dailySteps: 7500,
        updatedAt: now,
      };
    }

    return {
      name: row.name,
      sex: row.sex === 'female' ? 'female' : 'male',
      age: Number(row.age),
      heightCm: Number(row.height_cm),
      activityFactor: Number(row.activity_factor),
      goalMode: row.goal_mode as CalorieGoalMode,
      weeklyWorkouts: Number(row.weekly_workouts),
      weeklyCardioSessions: Number(row.weekly_cardio_sessions),
      dailySteps: Number(row.daily_steps),
      updatedAt: row.updated_at,
    };
  }

  /**
   * Salva o perfil do usuário e sincroniza na mesma transação as metas nutricionais
   * (`body_weight_kg` e, quando solicitado, `target_kcal` e `g/kg`) para manter
   * fonte única da verdade em toda a aplicação.
   */
  saveProfileAndSyncGoals(input: SaveProfileRepoInput): RawUserProfileRow {
    withTransaction(this.db, () => {
      const p = input.profile;
      this.db
        .prepare(
          `UPDATE user_profile
           SET name = ?, sex = ?, age = ?, height_cm = ?, activity_factor = ?, goal_mode = ?,
               weekly_workouts = ?, weekly_cardio_sessions = ?, daily_steps = ?, updated_at = ?
           WHERE id = 1`
        )
        .run(
          p.name,
          p.sex,
          p.age,
          p.heightCm,
          p.activityFactor,
          p.goalMode,
          p.weeklyWorkouts,
          p.weeklyCardioSessions,
          p.dailySteps,
          p.updatedAt
        );

      if (input.goalsPatch) {
        const curGoals = this.db.prepare('SELECT * FROM nutrition_goals WHERE id = 1').get() as {
          body_weight_kg: number;
          target_kcal: number;
          protein_per_kg: number;
          carbs_per_kg: number;
          fat_per_kg: number;
          fiber_g: number;
        };
        if (curGoals) {
          this.db
            .prepare(
              `UPDATE nutrition_goals
               SET body_weight_kg = ?, target_kcal = ?, protein_per_kg = ?, carbs_per_kg = ?, fat_per_kg = ?, fiber_g = ?
               WHERE id = 1`
            )
            .run(
              input.goalsPatch.bodyWeightKg ?? Number(curGoals.body_weight_kg),
              input.goalsPatch.targetKcal ?? Number(curGoals.target_kcal),
              input.goalsPatch.proteinPerKg ?? Number(curGoals.protein_per_kg),
              input.goalsPatch.carbsPerKg ?? Number(curGoals.carbs_per_kg),
              input.goalsPatch.fatPerKg ?? Number(curGoals.fat_per_kg),
              input.goalsPatch.fiberG ?? Number(curGoals.fiber_g)
            );
        }
      }
    });

    return this.getProfileRow();
  }

  listWeightLogs(): WeightLog[] {
    const rows = this.db
      .prepare('SELECT * FROM weight_logs ORDER BY log_date ASC, created_at ASC, id ASC')
      .all() as Array<{
      id: string;
      log_date: string;
      weight_kg: number | null;
      fasting: number;
      notes: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      logDate: r.log_date,
      weightKg: r.weight_kg === null ? null : Number(r.weight_kg),
      fasting: Boolean(r.fasting),
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  getWeightLogById(id: string): WeightLog | null {
    const r = this.db.prepare('SELECT * FROM weight_logs WHERE id = ?').get(id) as
      | {
          id: string;
          log_date: string;
          weight_kg: number | null;
          fasting: number;
          notes: string;
          created_at: string;
        }
      | undefined;
    if (!r) return null;
    return {
      id: r.id,
      logDate: r.log_date,
      weightKg: r.weight_kg === null ? null : Number(r.weight_kg),
      fasting: Boolean(r.fasting),
      notes: r.notes,
      createdAt: r.created_at,
    };
  }

  createWeightLogsBulk(entries: CreateWeightLogRepoInput[]): void {
    withTransaction(this.db, () => {
      const stmt = this.db.prepare(
        `INSERT INTO weight_logs (id, log_date, weight_kg, fasting, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const item of entries) {
        stmt.run(
          item.id,
          item.logDate,
          item.weightKg,
          item.fasting ? 1 : 0,
          item.notes,
          item.createdAt
        );
      }
    });
  }

  updateWeightLog(id: string, patch: UpdateWeightLogRepoInput): WeightLog | null {
    const existing = this.getWeightLogById(id);
    if (!existing) return null;
    const nextWeight = patch.weightKg !== undefined ? patch.weightKg : existing.weightKg;
    this.db
      .prepare(
        `UPDATE weight_logs
         SET log_date = ?, weight_kg = ?, fasting = ?, notes = ?
         WHERE id = ?`
      )
      .run(
        patch.logDate ?? existing.logDate,
        nextWeight,
        (patch.fasting ?? existing.fasting) ? 1 : 0,
        patch.notes !== undefined ? patch.notes : existing.notes,
        id
      );
    return this.getWeightLogById(id);
  }

  deleteWeightLog(id: string): boolean {
    const info = this.db.prepare('DELETE FROM weight_logs WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  /**
   * Sincroniza apenas o peso corporal em `nutrition_goals` para manter a base única
   * atualizada após um novo registro ou importação de pesagens.
   */
  syncCurrentBodyWeight(weightKg: number): void {
    this.db.prepare('UPDATE nutrition_goals SET body_weight_kg = ? WHERE id = 1').run(weightKg);
  }
}
