import type { Db } from './connection.js';
import { withTransaction } from './connection.js';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '001_calendar_core',
    sql: `
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        start_hour INTEGER NOT NULL DEFAULT 5,
        end_hour INTEGER NOT NULL DEFAULT 23,
        wake_time TEXT NOT NULL DEFAULT '05:40',
        sleep_time TEXT NOT NULL DEFAULT '22:00',
        snap_minutes INTEGER NOT NULL DEFAULT 10,
        hour_height INTEGER NOT NULL DEFAULT 58
      );

      INSERT OR IGNORE INTO settings (id, start_hour, end_hour, wake_time, sleep_time, snap_minutes, hour_height)
      VALUES (1, 5, 23, '05:40', '22:00', 10, 58);

      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#1a73e8',
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS routines (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '#1a73e8',
        visible INTEGER NOT NULL DEFAULT 1,
        day_type TEXT NOT NULL DEFAULT 'custom',
        default_diet_template_id TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS routine_blocks (
        id TEXT PRIMARY KEY,
        routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        category_id TEXT NOT NULL DEFAULT 'pessoal',
        notes TEXT NOT NULL DEFAULT '',
        optional INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_routine_blocks_routine ON routine_blocks(routine_id);

      CREATE TABLE IF NOT EXISTS task_bank (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        duration INTEGER NOT NULL DEFAULT 60,
        category_id TEXT NOT NULL DEFAULT 'estudo',
        notes TEXT NOT NULL DEFAULT '',
        optional INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS week_plan (
        day_key TEXT PRIMARY KEY,
        routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
        workout_session_id TEXT,
        diet_template_id TEXT
      );
    `,
  },
  {
    version: 2,
    name: '002_workouts_module',
    sql: `
      CREATE TABLE IF NOT EXISTS muscle_groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        region TEXT NOT NULL CHECK (region IN ('upper', 'lower', 'core')),
        min_sets REAL NOT NULL DEFAULT 8,
        max_sets REAL NOT NULL DEFAULT 16,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS exercises (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        primary_muscle_id TEXT NOT NULL REFERENCES muscle_groups(id),
        equipment TEXT NOT NULL DEFAULT '',
        base_load_kg REAL,
        default_sets INTEGER NOT NULL DEFAULT 3,
        rep_range TEXT NOT NULL DEFAULT '8-12',
        notes TEXT NOT NULL DEFAULT '',
        performed INTEGER NOT NULL DEFAULT 1,
        is_custom INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_exercises_primary ON exercises(primary_muscle_id);

      CREATE TABLE IF NOT EXISTS exercise_secondary_muscles (
        exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
        muscle_group_id TEXT NOT NULL REFERENCES muscle_groups(id),
        factor REAL NOT NULL DEFAULT 0.5,
        PRIMARY KEY (exercise_id, muscle_group_id)
      );

      CREATE TABLE IF NOT EXISTS workout_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS workout_sessions (
        id TEXT PRIMARY KEY,
        plan_id TEXT NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '#0b8043',
        sort_order INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_workout_sessions_plan ON workout_sessions(plan_id);

      CREATE TABLE IF NOT EXISTS workout_session_exercises (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
        sets INTEGER NOT NULL DEFAULT 3,
        rep_range TEXT NOT NULL DEFAULT '8-12',
        base_load_kg REAL,
        rest_seconds INTEGER NOT NULL DEFAULT 90,
        notes TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_wse_session ON workout_session_exercises(session_id);

      CREATE TABLE IF NOT EXISTS workout_plan_schedule (
        plan_id TEXT NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
        day_key TEXT NOT NULL,
        session_id TEXT REFERENCES workout_sessions(id) ON DELETE SET NULL,
        PRIMARY KEY (plan_id, day_key)
      );
    `,
  },
  {
    version: 3,
    name: '003_diet_taco_module',
    sql: `
      CREATE TABLE IF NOT EXISTS foods (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Personalizado',
        source TEXT NOT NULL CHECK (source IN ('taco', 'custom')) DEFAULT 'custom',
        taco_id INTEGER UNIQUE,
        kcal REAL NOT NULL DEFAULT 0,
        protein_g REAL NOT NULL DEFAULT 0,
        carbs_g REAL NOT NULL DEFAULT 0,
        fat_g REAL NOT NULL DEFAULT 0,
        fiber_g REAL NOT NULL DEFAULT 0,
        sodium_mg REAL NOT NULL DEFAULT 0,
        serving_size_g REAL NOT NULL DEFAULT 100,
        serving_label TEXT NOT NULL DEFAULT '100g',
        notes TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS idx_foods_source ON foods(source);
      CREATE INDEX IF NOT EXISTS idx_foods_category ON foods(category);

      CREATE VIRTUAL TABLE IF NOT EXISTS foods_fts USING fts5(
        food_id UNINDEXED,
        name,
        category,
        tokenize = 'unicode61 remove_diacritics 2'
      );

      CREATE TRIGGER IF NOT EXISTS foods_ai AFTER INSERT ON foods BEGIN
        INSERT INTO foods_fts(food_id, name, category) VALUES (new.id, new.name, new.category);
      END;

      CREATE TRIGGER IF NOT EXISTS foods_ad AFTER DELETE ON foods BEGIN
        DELETE FROM foods_fts WHERE food_id = old.id;
      END;

      CREATE TRIGGER IF NOT EXISTS foods_au AFTER UPDATE ON foods BEGIN
        DELETE FROM foods_fts WHERE food_id = old.id;
        INSERT INTO foods_fts(food_id, name, category) VALUES (new.id, new.name, new.category);
      END;

      CREATE TABLE IF NOT EXISTS recipes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Marmita / Receita',
        servings REAL NOT NULL DEFAULT 1,
        notes TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS recipe_ingredients (
        id TEXT PRIMARY KEY,
        recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        food_id TEXT NOT NULL REFERENCES foods(id) ON DELETE RESTRICT,
        grams REAL NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe ON recipe_ingredients(recipe_id);

      CREATE TABLE IF NOT EXISTS nutrition_goals (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        body_weight_kg REAL NOT NULL DEFAULT 75,
        target_kcal REAL NOT NULL DEFAULT 2200,
        protein_per_kg REAL NOT NULL DEFAULT 2.0,
        carbs_per_kg REAL NOT NULL DEFAULT 3.0,
        fat_per_kg REAL NOT NULL DEFAULT 0.8,
        fiber_g REAL NOT NULL DEFAULT 30
      );

      INSERT OR IGNORE INTO nutrition_goals (id, body_weight_kg, target_kcal, protein_per_kg, carbs_per_kg, fat_per_kg, fiber_g)
      VALUES (1, 75, 2200, 2.0, 3.0, 0.8, 30);

      CREATE TABLE IF NOT EXISTS diet_templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        goal_type TEXT NOT NULL DEFAULT 'custom',
        color TEXT NOT NULL DEFAULT '#e67c00',
        visible INTEGER NOT NULL DEFAULT 1,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS diet_meals (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL REFERENCES diet_templates(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        suggested_time TEXT,
        notes TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_diet_meals_template ON diet_meals(template_id);

      CREATE TABLE IF NOT EXISTS diet_meal_items (
        id TEXT PRIMARY KEY,
        meal_id TEXT NOT NULL REFERENCES diet_meals(id) ON DELETE CASCADE,
        item_type TEXT NOT NULL CHECK (item_type IN ('food', 'recipe')),
        food_id TEXT REFERENCES foods(id) ON DELETE RESTRICT,
        recipe_id TEXT REFERENCES recipes(id) ON DELETE RESTRICT,
        grams REAL NOT NULL,
        servings REAL,
        notes TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_diet_meal_items_meal ON diet_meal_items(meal_id);
    `,
  },
];

/**
 * Executa em ordem todas as migrações SQL pendentes registradas em `MIGRATIONS`,
 * gravando cada versão aplicada na tabela `schema_migrations` de forma transacional.
 */
export function runMigrations(db: Db): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
      (r) => Number(r.version)
    )
  );

  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    withTransaction(db, () => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
        m.version,
        m.name,
        new Date().toISOString()
      );
    });
  }
}
