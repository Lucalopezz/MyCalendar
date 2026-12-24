import type { AppConfig } from '../config.js';
import { BackupManager } from './backup.js';
import { type Db, openDatabase } from './connection.js';
import { importLegacyCalendarIfEmpty } from './importLegacy.js';
import { runMigrations } from './migrations.js';
import { seedDiet, seedDietIfEmpty } from './seedDiet.js';
import { seedWorkouts, seedWorkoutsIfEmpty } from './seedWorkouts.js';

export interface DatabaseContext {
  db: Db;
  backup: BackupManager;
}

function upgradeLegacyPlaceholderSeeds(db: Db, tacoDataPath: string): void {
  const alreadyUpgraded = db
    .prepare("SELECT value FROM app_meta WHERE key = 'real_seeds_v2'")
    .get() as { value: string } | undefined;
  if (alreadyUpgraded) return;

  const hasFakeWorkout = db
    .prepare("SELECT 1 FROM workout_plans WHERE id IN ('wp_ul4', 'wp_ppl') LIMIT 1")
    .get();
  if (hasFakeWorkout) {
    seedWorkouts(db, true);
  }

  const hasFakeDiet = db
    .prepare("SELECT 1 FROM diet_templates WHERE id IN ('dt_treino_cut', 'dt_descanso_cut') LIMIT 1")
    .get();
  if (hasFakeDiet) {
    seedDiet(db, tacoDataPath, true);
  }

  db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('real_seeds_v2', '1')").run();
}

export function initDatabase(config: AppConfig): DatabaseContext {
  const db = openDatabase(config.dbPath);
  runMigrations(db);
  importLegacyCalendarIfEmpty(db, config.legacyJsonPath, config.exampleJsonPath);
  seedWorkoutsIfEmpty(db);
  seedDietIfEmpty(db, config.tacoDataPath);
  upgradeLegacyPlaceholderSeeds(db, config.tacoDataPath);

  const backup = new BackupManager(db, config.dbPath, config.backupDir);
  return { db, backup };
}

export { type Db, withTransaction } from './connection.js';
