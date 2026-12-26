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

/**
 * Garante que exista uma dieta marcada como ativa caso existam dietas cadastradas
 * sem nenhuma selecionada (ex.: bancos recém-migrados de versões anteriores).
 */
function ensureActiveDietTemplate(db: Db): void {
  const hasActive = db.prepare('SELECT 1 FROM diet_templates WHERE active = 1 LIMIT 1').get();
  if (hasActive) return;

  const fallback = db
    .prepare('SELECT id FROM diet_templates ORDER BY created_at DESC, id DESC LIMIT 1')
    .get() as { id: string } | undefined;

  if (fallback) {
    db.prepare('UPDATE diet_templates SET active = 1 WHERE id = ?').run(fallback.id);
  }
}

/**
 * Inicializa a conexão SQLite, aplica migrações, importa o calendário inicial
 * (quando vazio), popula seeds idempotentes genéricos somente em bancos vazios
 * e instancia o gerenciador de backups.
 */
export function initDatabase(config: AppConfig): DatabaseContext {
  const db = openDatabase(config.dbPath);
  runMigrations(db);
  importLegacyCalendarIfEmpty(db, config.legacyJsonPath, config.exampleJsonPath);
  seedWorkoutsIfEmpty(db);
  seedDietIfEmpty(db, config.tacoDataPath);
  ensureActiveDietTemplate(db);

  const backup = new BackupManager(db, config.dbPath, config.backupDir);
  return { db, backup };
}

export { type Db, withTransaction } from './connection.js';
