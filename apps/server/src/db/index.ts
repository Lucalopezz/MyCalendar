import type { AppConfig } from '../config.js';
import { BackupManager } from './backup.js';
import { type Db, openDatabase } from './connection.js';
import { importLegacyCalendarIfEmpty } from './importLegacy.js';
import { runMigrations } from './migrations.js';
import { seedDietIfEmpty } from './seedDiet.js';
import { seedWorkoutsIfEmpty } from './seedWorkouts.js';

export interface DatabaseContext {
  db: Db;
  backup: BackupManager;
}

export function initDatabase(config: AppConfig): DatabaseContext {
  const db = openDatabase(config.dbPath);
  runMigrations(db);
  importLegacyCalendarIfEmpty(db, config.legacyJsonPath, config.exampleJsonPath);
  seedWorkoutsIfEmpty(db);
  seedDietIfEmpty(db, config.tacoDataPath);

  const backup = new BackupManager(db, config.dbPath, config.backupDir);
  return { db, backup };
}

export { type Db, withTransaction } from './connection.js';
