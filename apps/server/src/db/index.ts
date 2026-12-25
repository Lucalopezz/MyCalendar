import type { AppConfig } from '../config.js';
import { BackupManager } from './backup.js';
import { type Db, openDatabase } from './connection.js';
import { importLegacyCalendarIfEmpty } from './importLegacy.js';
import { runMigrations } from './migrations.js';
import { seedDiet, seedDietIfEmpty } from './seedDiet.js';
import { replaceWrong2024SplitsWithNov2026, seedWorkouts, seedWorkoutsIfEmpty } from './seedWorkouts.js';

export interface DatabaseContext {
  db: Db;
  backup: BackupManager;
}

/**
 * Atualiza bancos existentes que ainda contenham seeds fictícios iniciais de
 * treinos ou dieta para os dados reais com fontes TBCA/Growth, sem alterar o calendário.
 */
function upgradeLegacyPlaceholderSeeds(db: Db, tacoDataPath: string): void {
  const alreadyUpgraded = db
    .prepare("SELECT value FROM app_meta WHERE key = 'real_seeds_v3_tbca'")
    .get() as { value: string } | undefined;
  if (alreadyUpgraded) return;

  const hasFakeWorkout = db
    .prepare("SELECT 1 FROM workout_plans WHERE id IN ('wp_ul4', 'wp_ppl') LIMIT 1")
    .get();
  if (hasFakeWorkout) {
    seedWorkouts(db, true);
  }

  const hasOldDiet = db
    .prepare(
      "SELECT 1 FROM diet_templates WHERE id IN ('dt_treino_cut', 'dt_descanso_cut', 'dt_cutting_1') LIMIT 1"
    )
    .get();
  const hasTbcaOvo = db
    .prepare("SELECT 1 FROM foods WHERE id = 'food_ovo_mexido_tbca' LIMIT 1")
    .get();
  if (hasOldDiet && !hasTbcaOvo) {
    seedDiet(db, tacoDataPath, true);
  }

  db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('real_seeds_v3_tbca', '1')").run();
}

/**
 * Garante que exista uma dieta marcada como vigente em bancos recém-migrados ou
 * recém-populados, escolhendo `dt_inc2` (estágio mais recente da progressão real)
 * ou o último template cadastrado caso nenhum esteja ativo.
 */
function ensureActiveDietTemplate(db: Db): void {
  const hasActive = db.prepare('SELECT 1 FROM diet_templates WHERE active = 1 LIMIT 1').get();
  if (hasActive) return;

  const preferred = db
    .prepare("SELECT id FROM diet_templates WHERE id = 'dt_inc2' LIMIT 1")
    .get() as { id: string } | undefined;
  const fallback =
    preferred ??
    (db
      .prepare('SELECT id FROM diet_templates ORDER BY created_at DESC, id DESC LIMIT 1')
      .get() as { id: string } | undefined);

  if (fallback) {
    db.prepare('UPDATE diet_templates SET active = 1 WHERE id = ?').run(fallback.id);
  }
}

/**
 * Inicializa a conexão SQLite, aplica migrações, importa o calendário legado
 * (quando o banco está vazio), popula seeds idempotentes e instancia o gerenciador de backups.
 */
export function initDatabase(config: AppConfig): DatabaseContext {
  const db = openDatabase(config.dbPath);
  runMigrations(db);
  importLegacyCalendarIfEmpty(db, config.legacyJsonPath, config.exampleJsonPath);
  seedWorkoutsIfEmpty(db);
  seedDietIfEmpty(db, config.tacoDataPath);
  upgradeLegacyPlaceholderSeeds(db, config.tacoDataPath);
  replaceWrong2024SplitsWithNov2026(db);
  ensureActiveDietTemplate(db);

  const backup = new BackupManager(db, config.dbPath, config.backupDir);
  return { db, backup };
}

export { type Db, withTransaction } from './connection.js';
