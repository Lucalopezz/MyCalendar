import type {
  Exercise,
  ExerciseSearchFilters,
  ExerciseSecondaryMuscle,
  MuscleGroup,
  MuscleRegion,
  SessionWithPlanName,
  UpdateMuscleTargetsInput,
  UpdateWorkoutFolderInput,
  UpdateWorkoutPlanInput,
  WorkoutFolder,
  WorkoutLayerAction,
  WorkoutLayerItem,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSessionExercise,
  WorkoutVolumeLayer,
} from '@meu-espaco/shared';
import type { Db } from '../db/index.js';
import { withTransaction } from '../db/index.js';

export interface CreateWorkoutFolderRepoInput {
  id: string;
  name: string;
}

export interface CreateWorkoutPlanRepoInput {
  id: string;
  name: string;
  subtitle: string;
  active: boolean;
  activeLayerId?: string | null;
  folderId?: string | null;
  weekSchedule: Record<string, string | null>;
}

export interface CreateWorkoutSessionRepoInput {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  exercises: WorkoutSessionExercise[];
}

export interface UpdateWorkoutSessionRepoInput {
  name?: string;
  subtitle?: string;
  color?: string;
  sortOrder?: number;
  exercises?: WorkoutSessionExercise[];
}

export interface CreateWorkoutLayerRepoInput {
  id: string;
  name: string;
  description: string;
  items: WorkoutLayerItem[];
}

export interface UpdateWorkoutLayerRepoInput {
  name?: string;
  description?: string;
  sortOrder?: number;
  items?: WorkoutLayerItem[];
}

export class WorkoutsRepository {
  constructor(private readonly db: Db) {}

  listMuscleGroups(): MuscleGroup[] {
    const rows = this.db
      .prepare('SELECT * FROM muscle_groups ORDER BY sort_order ASC, name ASC')
      .all() as Array<{
      id: string;
      name: string;
      region: string;
      min_sets: number;
      max_sets: number;
      sort_order: number;
    }>;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      region: r.region as MuscleRegion,
      minSets: Number(r.min_sets),
      maxSets: Number(r.max_sets),
      sortOrder: Number(r.sort_order),
    }));
  }

  updateMuscleTargets(items: UpdateMuscleTargetsInput): MuscleGroup[] {
    withTransaction(this.db, () => {
      const stmt = this.db.prepare(
        'UPDATE muscle_groups SET min_sets = ?, max_sets = ? WHERE id = ?'
      );
      for (const item of items) {
        stmt.run(item.minSets, item.maxSets, item.id);
      }
    });
    return this.listMuscleGroups();
  }

  listExercises(filters?: ExerciseSearchFilters): Exercise[] {
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (filters?.search?.trim()) {
      where.push('(LOWER(name) LIKE LOWER(?) OR LOWER(equipment) LIKE LOWER(?))');
      const like = `%${filters.search.trim()}%`;
      params.push(like, like);
    }
    if (filters?.muscleId) {
      where.push(
        '(primary_muscle_id = ? OR id IN (SELECT exercise_id FROM exercise_secondary_muscles WHERE muscle_group_id = ?))'
      );
      params.push(filters.muscleId, filters.muscleId);
    }
    if (filters?.performedOnly) {
      where.push('performed = 1');
    }

    const sql = `SELECT * FROM exercises ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY performed DESC, name ASC`;
    const rows = this.db.prepare(sql).all(...params) as Array<{
      id: string;
      name: string;
      primary_muscle_id: string;
      equipment: string;
      base_load_kg: number | null;
      default_sets: number;
      rep_range: string;
      notes: string;
      performed: number;
      is_custom: number;
    }>;

    const secRows = this.db
      .prepare('SELECT exercise_id, muscle_group_id, factor FROM exercise_secondary_muscles')
      .all() as Array<{ exercise_id: string; muscle_group_id: string; factor: number }>;

    const secMap = new Map<string, ExerciseSecondaryMuscle[]>();
    for (const s of secRows) {
      const list = secMap.get(s.exercise_id) ?? [];
      list.push({ muscleGroupId: s.muscle_group_id, factor: Number(s.factor) });
      secMap.set(s.exercise_id, list);
    }

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      primaryMuscleId: r.primary_muscle_id,
      secondaryMuscles: secMap.get(r.id) ?? [],
      equipment: r.equipment,
      baseLoadKg: r.base_load_kg === null ? null : Number(r.base_load_kg),
      defaultSets: Number(r.default_sets),
      repRange: r.rep_range,
      notes: r.notes,
      performed: Boolean(r.performed),
      isCustom: Boolean(r.is_custom),
    }));
  }

  getExerciseById(id: string): Exercise | null {
    const r = this.db.prepare('SELECT * FROM exercises WHERE id = ?').get(id) as
      | {
          id: string;
          name: string;
          primary_muscle_id: string;
          equipment: string;
          base_load_kg: number | null;
          default_sets: number;
          rep_range: string;
          notes: string;
          performed: number;
          is_custom: number;
        }
      | undefined;
    if (!r) return null;

    const secRows = this.db
      .prepare('SELECT muscle_group_id, factor FROM exercise_secondary_muscles WHERE exercise_id = ?')
      .all(id) as Array<{ muscle_group_id: string; factor: number }>;

    return {
      id: r.id,
      name: r.name,
      primaryMuscleId: r.primary_muscle_id,
      secondaryMuscles: secRows.map((s) => ({
        muscleGroupId: s.muscle_group_id,
        factor: Number(s.factor),
      })),
      equipment: r.equipment,
      baseLoadKg: r.base_load_kg === null ? null : Number(r.base_load_kg),
      defaultSets: Number(r.default_sets),
      repRange: r.rep_range,
      notes: r.notes,
      performed: Boolean(r.performed),
      isCustom: Boolean(r.is_custom),
    };
  }

  createExercise(ex: Exercise): Exercise {
    withTransaction(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO exercises
           (id, name, primary_muscle_id, equipment, base_load_kg, default_sets, rep_range, notes, performed, is_custom)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          ex.id,
          ex.name,
          ex.primaryMuscleId,
          ex.equipment,
          ex.baseLoadKg,
          ex.defaultSets,
          ex.repRange,
          ex.notes,
          ex.performed ? 1 : 0,
          ex.isCustom ? 1 : 0
        );

      const insSec = this.db.prepare(
        'INSERT OR REPLACE INTO exercise_secondary_muscles (exercise_id, muscle_group_id, factor) VALUES (?, ?, ?)'
      );
      for (const s of ex.secondaryMuscles) {
        if (s.muscleGroupId !== ex.primaryMuscleId) {
          insSec.run(ex.id, s.muscleGroupId, s.factor);
        }
      }
    });
    return this.getExerciseById(ex.id)!;
  }

  updateExercise(ex: Exercise): Exercise {
    withTransaction(this.db, () => {
      this.db
        .prepare(
          `UPDATE exercises
           SET name = ?, primary_muscle_id = ?, equipment = ?, base_load_kg = ?, default_sets = ?, rep_range = ?, notes = ?, performed = ?
           WHERE id = ?`
        )
        .run(
          ex.name,
          ex.primaryMuscleId,
          ex.equipment,
          ex.baseLoadKg,
          ex.defaultSets,
          ex.repRange,
          ex.notes,
          ex.performed ? 1 : 0,
          ex.id
        );
      this.db.prepare('DELETE FROM exercise_secondary_muscles WHERE exercise_id = ?').run(ex.id);
      const insSec = this.db.prepare(
        'INSERT OR REPLACE INTO exercise_secondary_muscles (exercise_id, muscle_group_id, factor) VALUES (?, ?, ?)'
      );
      for (const s of ex.secondaryMuscles) {
        if (s.muscleGroupId !== ex.primaryMuscleId) {
          insSec.run(ex.id, s.muscleGroupId, s.factor);
        }
      }
    });
    return this.getExerciseById(ex.id)!;
  }

  deleteExercise(id: string): boolean {
    const info = this.db.prepare('DELETE FROM exercises WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  listFolders(): WorkoutFolder[] {
    const rows = this.db
      .prepare('SELECT * FROM workout_folders ORDER BY sort_order ASC, LOWER(name) ASC, created_at ASC')
      .all() as Array<{
      id: string;
      name: string;
      sort_order: number;
      created_at: string;
      updated_at: string;
    }>;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      sortOrder: Number(r.sort_order),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  getFolderById(id: string): WorkoutFolder | null {
    const r = this.db.prepare('SELECT * FROM workout_folders WHERE id = ?').get(id) as
      | {
          id: string;
          name: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      sortOrder: Number(r.sort_order),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  createFolder(input: CreateWorkoutFolderRepoInput): WorkoutFolder {
    const now = new Date().toISOString();
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM workout_folders')
      .get() as { m: number };
    this.db
      .prepare(
        'INSERT INTO workout_folders (id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(input.id, input.name, Number(maxRow.m) + 1, now, now);
    return this.getFolderById(input.id)!;
  }

  updateFolder(id: string, patch: UpdateWorkoutFolderInput): WorkoutFolder | null {
    const cur = this.getFolderById(id);
    if (!cur) return null;
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE workout_folders SET name = ?, sort_order = ?, updated_at = ? WHERE id = ?')
      .run(
        patch.name !== undefined ? patch.name : cur.name,
        patch.sortOrder !== undefined ? patch.sortOrder : cur.sortOrder,
        now,
        id
      );
    return this.getFolderById(id);
  }

  /**
   * Remove uma pasta de treinos mantendo todos os planos existentes na raiz (`folder_id = NULL`).
   */
  deleteFolder(id: string): boolean {
    let deleted = false;
    withTransaction(this.db, () => {
      this.db.prepare('UPDATE workout_plans SET folder_id = NULL WHERE folder_id = ?').run(id);
      const info = this.db.prepare('DELETE FROM workout_folders WHERE id = ?').run(id);
      deleted = Number(info.changes) > 0;
    });
    return deleted;
  }

  listPlans(): WorkoutPlan[] {
    const planRows = this.db
      .prepare('SELECT * FROM workout_plans ORDER BY active DESC, created_at ASC')
      .all() as Array<{
      id: string;
      name: string;
      subtitle: string;
      active: number;
      active_layer_id: string | null;
      folder_id: string | null;
      created_at: string;
      updated_at: string;
    }>;

    const exercisesMap = new Map(this.listExercises().map((e) => [e.id, e]));
    const sessionsByPlan = this.loadAllSessionsMap(exercisesMap);
    const layersByPlan = this.loadAllLayersMap(exercisesMap);
    const scheduleByPlan = this.loadAllSchedulesMap();

    return planRows.map((p) => ({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      active: Boolean(p.active),
      activeLayerId: p.active_layer_id ?? null,
      folderId: p.folder_id ?? null,
      weekSchedule: scheduleByPlan.get(p.id) ?? {
        seg: null,
        ter: null,
        qua: null,
        qui: null,
        sex: null,
        sab: null,
        dom: null,
      },
      sessions: sessionsByPlan.get(p.id) ?? [],
      layers: layersByPlan.get(p.id) ?? [],
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    }));
  }

  getPlanById(id: string): WorkoutPlan | null {
    return this.listPlans().find((p) => p.id === id) ?? null;
  }

  getSessionById(sessionId: string): SessionWithPlanName | null {
    const row = this.db
      .prepare(
        `SELECT ws.*, wp.name as plan_name
         FROM workout_sessions ws
         JOIN workout_plans wp ON wp.id = ws.plan_id
         WHERE ws.id = ?`
      )
      .get(sessionId) as
      | {
          id: string;
          plan_id: string;
          name: string;
          subtitle: string;
          color: string;
          sort_order: number;
          plan_name: string;
        }
      | undefined;
    if (!row) return null;

    const exercisesMap = new Map(this.listExercises().map((e) => [e.id, e]));
    const seRows = this.db
      .prepare('SELECT * FROM workout_session_exercises WHERE session_id = ? ORDER BY sort_order ASC')
      .all(sessionId) as Array<{
      id: string;
      exercise_id: string;
      sets: number;
      rep_range: string;
      base_load_kg: number | null;
      rest_seconds: number;
      notes: string;
      sort_order: number;
    }>;

    return {
      planName: row.plan_name,
      session: {
        id: row.id,
        planId: row.plan_id,
        name: row.name,
        subtitle: row.subtitle,
        color: row.color,
        sortOrder: Number(row.sort_order),
        exercises: seRows.map((e) => ({
          id: e.id,
          exerciseId: e.exercise_id,
          sets: Number(e.sets),
          repRange: e.rep_range,
          baseLoadKg: e.base_load_kg === null ? null : Number(e.base_load_kg),
          restSeconds: Number(e.rest_seconds),
          notes: e.notes,
          sortOrder: Number(e.sort_order),
          exercise: exercisesMap.get(e.exercise_id),
        })),
      },
    };
  }

  createPlan(input: CreateWorkoutPlanRepoInput): WorkoutPlan {
    const now = new Date().toISOString();
    withTransaction(this.db, () => {
      if (input.active) {
        this.db.prepare('UPDATE workout_plans SET active = 0').run();
      }
      this.db
        .prepare(
          'INSERT INTO workout_plans (id, name, subtitle, active, active_layer_id, folder_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          input.id,
          input.name,
          input.subtitle,
          input.active ? 1 : 0,
          input.activeLayerId ?? null,
          input.folderId ?? null,
          now,
          now
        );

      const insSched = this.db.prepare(
        'INSERT OR REPLACE INTO workout_plan_schedule (plan_id, day_key, session_id) VALUES (?, ?, ?)'
      );
      for (const dayKey of ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']) {
        insSched.run(input.id, dayKey, input.weekSchedule[dayKey] ?? null);
      }
    });
    return this.getPlanById(input.id)!;
  }

  updatePlan(id: string, patch: UpdateWorkoutPlanInput): WorkoutPlan | null {
    const existing = this.getPlanById(id);
    if (!existing) return null;
    const now = new Date().toISOString();

    withTransaction(this.db, () => {
      if (patch.active) {
        this.db.prepare('UPDATE workout_plans SET active = 0 WHERE id != ?').run(id);
      }
      const nextActiveLayerId =
        patch.activeLayerId !== undefined ? patch.activeLayerId : existing.activeLayerId;
      const nextFolderId = patch.folderId !== undefined ? patch.folderId : existing.folderId;
      this.db
        .prepare(
          'UPDATE workout_plans SET name = ?, subtitle = ?, active = ?, active_layer_id = ?, folder_id = ?, updated_at = ? WHERE id = ?'
        )
        .run(
          patch.name ?? existing.name,
          patch.subtitle ?? existing.subtitle,
          (patch.active ?? existing.active) ? 1 : 0,
          nextActiveLayerId,
          nextFolderId,
          now,
          id
        );

      if (patch.weekSchedule) {
        const insSched = this.db.prepare(
          'INSERT OR REPLACE INTO workout_plan_schedule (plan_id, day_key, session_id) VALUES (?, ?, ?)'
        );
        for (const [dayKey, sessionId] of Object.entries(patch.weekSchedule)) {
          insSched.run(id, dayKey, sessionId ?? null);
        }
      }
    });
    return this.getPlanById(id);
  }

  deletePlan(id: string): boolean {
    const info = this.db.prepare('DELETE FROM workout_plans WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  createSession(planId: string, session: CreateWorkoutSessionRepoInput): WorkoutSession {
    withTransaction(this.db, () => {
      const maxRow = this.db
        .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM workout_sessions WHERE plan_id = ?')
        .get(planId) as { m: number };

      this.db
        .prepare(
          'INSERT INTO workout_sessions (id, plan_id, name, subtitle, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(session.id, planId, session.name, session.subtitle, session.color, Number(maxRow.m) + 1);

      const insEx = this.db.prepare(
        `INSERT INTO workout_session_exercises
         (id, session_id, exercise_id, sets, rep_range, base_load_kg, rest_seconds, notes, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      session.exercises.forEach((ex, idx) => {
        insEx.run(
          ex.id,
          session.id,
          ex.exerciseId,
          ex.sets,
          ex.repRange,
          ex.baseLoadKg,
          ex.restSeconds,
          ex.notes,
          idx
        );
      });

      this.db
        .prepare('UPDATE workout_plans SET updated_at = ? WHERE id = ?')
        .run(new Date().toISOString(), planId);
    });
    return this.getSessionById(session.id)!.session;
  }

  updateSession(
    sessionId: string,
    patch: UpdateWorkoutSessionRepoInput
  ): WorkoutSession | null {
    const found = this.getSessionById(sessionId);
    if (!found) return null;
    const cur = found.session;

    withTransaction(this.db, () => {
      this.db
        .prepare(
          'UPDATE workout_sessions SET name = ?, subtitle = ?, color = ?, sort_order = ? WHERE id = ?'
        )
        .run(
          patch.name ?? cur.name,
          patch.subtitle ?? cur.subtitle,
          patch.color ?? cur.color,
          patch.sortOrder ?? cur.sortOrder,
          sessionId
        );

      if (patch.exercises) {
        this.db.prepare('DELETE FROM workout_session_exercises WHERE session_id = ?').run(sessionId);
        const insEx = this.db.prepare(
          `INSERT INTO workout_session_exercises
           (id, session_id, exercise_id, sets, rep_range, base_load_kg, rest_seconds, notes, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        patch.exercises.forEach((ex, idx) => {
          insEx.run(
            ex.id,
            sessionId,
            ex.exerciseId,
            ex.sets,
            ex.repRange,
            ex.baseLoadKg,
            ex.restSeconds,
            ex.notes,
            idx
          );
        });
      }

      this.db
        .prepare('UPDATE workout_plans SET updated_at = ? WHERE id = ?')
        .run(new Date().toISOString(), cur.planId);
    });
    return this.getSessionById(sessionId)?.session ?? null;
  }

  deleteSession(sessionId: string): boolean {
    const info = this.db.prepare('DELETE FROM workout_sessions WHERE id = ?').run(sessionId);
    if (Number(info.changes) > 0) {
      this.db
        .prepare('UPDATE week_plan SET workout_session_id = NULL WHERE workout_session_id = ?')
        .run(sessionId);
      return true;
    }
    return false;
  }

  getLayerById(layerId: string): WorkoutVolumeLayer | null {
    const row = this.db
      .prepare('SELECT * FROM workout_plan_layers WHERE id = ?')
      .get(layerId) as
      | {
          id: string;
          plan_id: string;
          name: string;
          description: string;
          sort_order: number;
        }
      | undefined;
    if (!row) return null;

    const exercisesMap = new Map(this.listExercises().map((e) => [e.id, e]));
    const itemRows = this.db
      .prepare('SELECT * FROM workout_layer_items WHERE layer_id = ? ORDER BY sort_order ASC, id ASC')
      .all(layerId) as Array<{
      id: string;
      session_id: string;
      action: string;
      session_exercise_id: string | null;
      exercise_id: string | null;
      sets_delta: number;
      rep_range: string;
      base_load_kg: number | null;
      rest_seconds: number;
      notes: string;
      insert_position: number | null;
      sort_order: number;
    }>;

    return {
      id: row.id,
      planId: row.plan_id,
      name: row.name,
      description: row.description,
      sortOrder: Number(row.sort_order),
      items: itemRows.map((i) => ({
        id: i.id,
        sessionId: i.session_id,
        action: i.action as WorkoutLayerAction,
        sessionExerciseId: i.session_exercise_id,
        exerciseId: i.exercise_id,
        setsDelta: Number(i.sets_delta),
        repRange: i.rep_range,
        baseLoadKg: i.base_load_kg === null ? null : Number(i.base_load_kg),
        restSeconds: Number(i.rest_seconds),
        notes: i.notes,
        insertPosition: i.insert_position === null || i.insert_position === undefined ? null : Number(i.insert_position),
        sortOrder: Number(i.sort_order),
        exercise: i.exercise_id ? exercisesMap.get(i.exercise_id) : undefined,
      })),
    };
  }

  createLayer(planId: string, layer: CreateWorkoutLayerRepoInput): WorkoutVolumeLayer {
    withTransaction(this.db, () => {
      const maxRow = this.db
        .prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM workout_plan_layers WHERE plan_id = ?')
        .get(planId) as { m: number };

      this.db
        .prepare(
          'INSERT INTO workout_plan_layers (id, plan_id, name, description, sort_order) VALUES (?, ?, ?, ?, ?)'
        )
        .run(layer.id, planId, layer.name, layer.description, Number(maxRow.m) + 1);

      const insItem = this.db.prepare(
        `INSERT INTO workout_layer_items
         (id, layer_id, session_id, action, session_exercise_id, exercise_id, sets_delta, rep_range, base_load_kg, rest_seconds, notes, insert_position, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      layer.items.forEach((item, idx) => {
        insItem.run(
          item.id,
          layer.id,
          item.sessionId,
          item.action,
          item.sessionExerciseId,
          item.exerciseId,
          item.setsDelta,
          item.repRange,
          item.baseLoadKg,
          item.restSeconds,
          item.notes,
          item.insertPosition ?? null,
          idx
        );
      });

      this.db
        .prepare('UPDATE workout_plans SET updated_at = ? WHERE id = ?')
        .run(new Date().toISOString(), planId);
    });
    return this.getLayerById(layer.id)!;
  }

  updateLayer(layerId: string, patch: UpdateWorkoutLayerRepoInput): WorkoutVolumeLayer | null {
    const cur = this.getLayerById(layerId);
    if (!cur) return null;

    withTransaction(this.db, () => {
      this.db
        .prepare(
          'UPDATE workout_plan_layers SET name = ?, description = ?, sort_order = ? WHERE id = ?'
        )
        .run(
          patch.name ?? cur.name,
          patch.description ?? cur.description,
          patch.sortOrder ?? cur.sortOrder,
          layerId
        );

      if (patch.items) {
        this.db.prepare('DELETE FROM workout_layer_items WHERE layer_id = ?').run(layerId);
        const insItem = this.db.prepare(
          `INSERT INTO workout_layer_items
           (id, layer_id, session_id, action, session_exercise_id, exercise_id, sets_delta, rep_range, base_load_kg, rest_seconds, notes, insert_position, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        patch.items.forEach((item, idx) => {
          insItem.run(
            item.id,
            layerId,
            item.sessionId,
            item.action,
            item.sessionExerciseId,
            item.exerciseId,
            item.setsDelta,
            item.repRange,
            item.baseLoadKg,
            item.restSeconds,
            item.notes,
            item.insertPosition ?? null,
            idx
          );
        });
      }

      this.db
        .prepare('UPDATE workout_plans SET updated_at = ? WHERE id = ?')
        .run(new Date().toISOString(), cur.planId);
    });
    return this.getLayerById(layerId);
  }

  deleteLayer(layerId: string): boolean {
    const existing = this.getLayerById(layerId);
    if (!existing) return false;

    withTransaction(this.db, () => {
      this.db
        .prepare('UPDATE workout_plans SET active_layer_id = NULL WHERE active_layer_id = ?')
        .run(layerId);
      // Remove ajustes em camadas posteriores que apontavam para exercícios introduzidos por esta camada.
      this.db
        .prepare(
          `DELETE FROM workout_layer_items
           WHERE session_exercise_id IN (
             SELECT id FROM workout_layer_items WHERE layer_id = ?
           )`
        )
        .run(layerId);
      this.db.prepare('DELETE FROM workout_plan_layers WHERE id = ?').run(layerId);
      this.db
        .prepare('UPDATE workout_plans SET updated_at = ? WHERE id = ?')
        .run(new Date().toISOString(), existing.planId);
    });
    return true;
  }

  /**
   * Carrega todas as camadas de escalabilidade de volume e seus ajustes em um
   * mapa indexado por `planId`, evitando consultas N+1 ao listar planos.
   */
  private loadAllLayersMap(exercisesMap: Map<string, Exercise>): Map<string, WorkoutVolumeLayer[]> {
    const layerRows = this.db
      .prepare('SELECT * FROM workout_plan_layers ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      plan_id: string;
      name: string;
      description: string;
      sort_order: number;
    }>;

    const itemRows = this.db
      .prepare('SELECT * FROM workout_layer_items ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      layer_id: string;
      session_id: string;
      action: string;
      session_exercise_id: string | null;
      exercise_id: string | null;
      sets_delta: number;
      rep_range: string;
      base_load_kg: number | null;
      rest_seconds: number;
      notes: string;
      insert_position: number | null;
      sort_order: number;
    }>;

    const itemsByLayer = new Map<string, WorkoutLayerItem[]>();
    for (const i of itemRows) {
      const list = itemsByLayer.get(i.layer_id) ?? [];
      list.push({
        id: i.id,
        sessionId: i.session_id,
        action: i.action as WorkoutLayerAction,
        sessionExerciseId: i.session_exercise_id,
        exerciseId: i.exercise_id,
        setsDelta: Number(i.sets_delta),
        repRange: i.rep_range,
        baseLoadKg: i.base_load_kg === null ? null : Number(i.base_load_kg),
        restSeconds: Number(i.rest_seconds),
        notes: i.notes,
        insertPosition: i.insert_position === null || i.insert_position === undefined ? null : Number(i.insert_position),
        sortOrder: Number(i.sort_order),
        exercise: i.exercise_id ? exercisesMap.get(i.exercise_id) : undefined,
      });
      itemsByLayer.set(i.layer_id, list);
    }

    const byPlan = new Map<string, WorkoutVolumeLayer[]>();
    for (const l of layerRows) {
      const list = byPlan.get(l.plan_id) ?? [];
      list.push({
        id: l.id,
        planId: l.plan_id,
        name: l.name,
        description: l.description,
        sortOrder: Number(l.sort_order),
        items: itemsByLayer.get(l.id) ?? [],
      });
      byPlan.set(l.plan_id, list);
    }
    return byPlan;
  }

  /**
   * Carrega todas as sessões e seus exercícios ordenados em um único mapa indexado
   * por `planId`, evitando consultas N+1 ao listar planos de treino.
   */
  private loadAllSessionsMap(exercisesMap: Map<string, Exercise>): Map<string, WorkoutSession[]> {
    const sessionRows = this.db
      .prepare('SELECT * FROM workout_sessions ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      plan_id: string;
      name: string;
      subtitle: string;
      color: string;
      sort_order: number;
    }>;

    const seRows = this.db
      .prepare('SELECT * FROM workout_session_exercises ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: string;
      session_id: string;
      exercise_id: string;
      sets: number;
      rep_range: string;
      base_load_kg: number | null;
      rest_seconds: number;
      notes: string;
      sort_order: number;
    }>;

    const exBySession = new Map<string, WorkoutSessionExercise[]>();
    for (const e of seRows) {
      const list = exBySession.get(e.session_id) ?? [];
      list.push({
        id: e.id,
        exerciseId: e.exercise_id,
        sets: Number(e.sets),
        repRange: e.rep_range,
        baseLoadKg: e.base_load_kg === null ? null : Number(e.base_load_kg),
        restSeconds: Number(e.rest_seconds),
        notes: e.notes,
        sortOrder: Number(e.sort_order),
        exercise: exercisesMap.get(e.exercise_id),
      });
      exBySession.set(e.session_id, list);
    }

    const byPlan = new Map<string, WorkoutSession[]>();
    for (const s of sessionRows) {
      const list = byPlan.get(s.plan_id) ?? [];
      list.push({
        id: s.id,
        planId: s.plan_id,
        name: s.name,
        subtitle: s.subtitle,
        color: s.color,
        sortOrder: Number(s.sort_order),
        exercises: exBySession.get(s.id) ?? [],
      });
      byPlan.set(s.plan_id, list);
    }
    return byPlan;
  }

  /**
   * Carrega a agenda semanal (`seg`–`dom`) de todos os planos em um mapa indexado por `planId`.
   */
  private loadAllSchedulesMap(): Map<string, Record<string, string | null>> {
    const rows = this.db
      .prepare('SELECT plan_id, day_key, session_id FROM workout_plan_schedule')
      .all() as Array<{ plan_id: string; day_key: string; session_id: string | null }>;

    const map = new Map<string, Record<string, string | null>>();
    for (const r of rows) {
      const sched = map.get(r.plan_id) ?? {
        seg: null,
        ter: null,
        qua: null,
        qui: null,
        sex: null,
        sab: null,
        dom: null,
      };
      sched[r.day_key] = r.session_id;
      map.set(r.plan_id, sched);
    }
    return map;
  }
}
