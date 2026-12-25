import type { AppConfig } from '../config.js';
import { DietRepository } from '../repositories/dietRepo.js';
import { DietService } from '../services/dietService.js';
import { BackupManager } from './backup.js';
import { type Db, openDatabase, withTransaction } from './connection.js';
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
 * Agrupa os 4 templates legados da progressão Cutting 1 (`dt_cutting_1`,
 * `dt_cutting_inc1`, `dt_redist_prot`, `dt_inc2`) em um único template
 * `dt_cutting_1` com 4 etapas cumulativas na timeline:
 * Base → Aumento 1 → Redistribuição de Proteína → Aumento 2.
 * Preserva integralmente os alimentos/gramagens do banco em produção e a etapa vigente.
 */
function consolidateCutting1DietProgressions(db: Db): void {
  const alreadyGrouped = db
    .prepare("SELECT value FROM app_meta WHERE key = 'diet_cutting1_grouped_v1'")
    .get() as { value: string } | undefined;
  if (alreadyGrouped) return;

  const stageSpecs = [
    {
      templateId: 'dt_cutting_1',
      revisionId: 'drev_cut1_base',
      label: 'Cutting 1 (Base)',
      notes: 'Fase inicial base do Cutting 1.',
    },
    {
      templateId: 'dt_cutting_inc1',
      revisionId: 'drev_cut1_inc1',
      label: 'Aumento 1',
      notes: 'Sobre a Base: +100g arroz na Refeição 2 e +1 banana nanica na Refeição 3.',
    },
    {
      templateId: 'dt_redist_prot',
      revisionId: 'drev_cut1_redist',
      label: 'Redistribuição de Proteína',
      notes:
        'Sobre Aumento 1: tapioca + aveia + banana e ajuste de proteína (120g frango / 30g whey).',
    },
    {
      templateId: 'dt_inc2',
      revisionId: 'drev_cut1_inc2',
      label: 'Aumento 2',
      notes: 'Sobre Redistribuição de Proteína: +50g arroz na Refeição 2 e +100g arroz na Refeição 4.',
    },
  ] as const;

  const dietRepo = new DietRepository(db);
  const dietService = new DietService(dietRepo);
  const allTemplates = dietService.listTemplates();
  const tplById = new Map(allTemplates.map((t) => [t.id, t]));

  const baseTpl = tplById.get('dt_cutting_1');
  const legacyExtras = stageSpecs.slice(1).filter((s) => tplById.has(s.templateId));

  if (baseTpl && legacyExtras.length > 0 && baseTpl.revisions.length === 0) {
    const presentStages = stageSpecs
      .map((spec) => {
        const tpl = tplById.get(spec.templateId);
        return tpl ? { spec, tpl } : null;
      })
      .filter((x): x is { spec: (typeof stageSpecs)[number]; tpl: NonNullable<typeof baseTpl> } =>
        Boolean(x)
      );

    // Mantém ativa a etapa que o usuário já havia marcado como vigente (ou a última etapa em bancos novos).
    const activeStage =
      presentStages.find((s) => s.tpl.active) ?? presentStages[presentStages.length - 1];
    const baseTimestamp = Date.now();

    withTransaction(db, () => {
      presentStages.forEach(({ spec, tpl }, idx) => {
        dietRepo.addRevision({
          id: spec.revisionId,
          templateId: 'dt_cutting_1',
          versionNumber: idx + 1,
          label: spec.label,
          notes: spec.notes,
          snapshotJson: JSON.stringify({ meals: tpl.meals }),
          totalsKcal: tpl.totals.kcal,
          totalsProteinG: tpl.totals.proteinG,
          totalsCarbsG: tpl.totals.carbsG,
          totalsFatG: tpl.totals.fatG,
          totalsFiberG: tpl.totals.fiberG,
          createdAt: new Date(baseTimestamp + idx * 1000).toISOString(),
        });
      });

      const extraIds = legacyExtras.map((s) => s.templateId);
      const placeholders = extraIds.map(() => '?').join(', ');
      db.prepare(
        `UPDATE routines SET default_diet_template_id = 'dt_cutting_1' WHERE default_diet_template_id IN (${placeholders})`
      ).run(...extraIds);
      db.prepare(
        `UPDATE week_plan SET diet_template_id = 'dt_cutting_1' WHERE diet_template_id IN (${placeholders})`
      ).run(...extraIds);

      for (const extra of legacyExtras) {
        db.prepare('DELETE FROM diet_templates WHERE id = ?').run(extra.templateId);
      }
    });

    // Ativa a etapa escolhida e atualiza metadados da dieta consolidada.
    dietService.updateTemplate('dt_cutting_1', {
      name: 'Dieta Cutting 1',
      subtitle: 'Base + progressões graduais (Aumento 1 → Redistribuição de Proteína → Aumento 2)',
      active: true,
      activeRevisionId: activeStage.spec.revisionId,
    });
  }

  db.prepare(
    "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('diet_cutting1_grouped_v1', '1')"
  ).run();
}

/**
 * Garante que exista uma dieta marcada como vigente em bancos recém-migrados ou
 * recém-populados, priorizando `dt_cutting_1` ou o último template cadastrado.
 */
function ensureActiveDietTemplate(db: Db): void {
  const hasActive = db.prepare('SELECT 1 FROM diet_templates WHERE active = 1 LIMIT 1').get();
  if (hasActive) return;

  const preferred = db
    .prepare("SELECT id FROM diet_templates WHERE id = 'dt_cutting_1' LIMIT 1")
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
  consolidateCutting1DietProgressions(db);
  ensureActiveDietTemplate(db);

  const backup = new BackupManager(db, config.dbPath, config.backupDir);
  return { db, backup };
}

export { type Db, withTransaction } from './connection.js';
