import type { DietTemplate, NutritionGoals } from '@meu-espaco/shared';
import { ArrowLeftRight, CheckCircle2, Plus } from 'lucide-react';
import { DIET_GOAL_LABELS, type SimulatedDayPreview } from '../../lib/dietHelpers';

export interface DietMacroSummaryCardProps {
  template: DietTemplate;
  goals: NutritionGoals;
  simulatedDayPreview: SimulatedDayPreview | null;
  onAddMeal: () => void;
  onResetSimulation: () => void;
}

/**
 * Painel de resumo nutricional diário da dieta selecionada vs. metas configuradas,
 * incluindo banner de simulação quando há refeições equivalentes selecionadas.
 */
export function DietMacroSummaryCard({
  template,
  goals,
  simulatedDayPreview,
  onAddMeal,
  onResetSimulation,
}: DietMacroSummaryCardProps) {
  const kpis = [
    {
      label: 'Calorias',
      val: `${template.totals.kcal}`,
      unit: 'kcal',
      target: `Meta ${goals.targetKcal}`,
      sub: `${template.perKg.kcal} kcal/kg`,
      pct: Math.min(100, (template.totals.kcal / goals.targetKcal) * 100),
      color: 'var(--text)',
    },
    {
      label: 'Proteína',
      val: `${template.totals.proteinG}g`,
      unit: '',
      target: `Meta ${goals.targetProteinG ?? Math.round(goals.bodyWeightKg * goals.proteinPerKg)}g`,
      sub: `${template.perKg.proteinG} g/kg`,
      pct: Math.min(
        100,
        (template.totals.proteinG /
          Math.max(1, goals.targetProteinG ?? goals.bodyWeightKg * goals.proteinPerKg)) *
          100
      ),
      color: '#1a73e8',
    },
    {
      label: 'Carboidratos',
      val: `${template.totals.carbsG}g`,
      unit: '',
      target: `Meta ${goals.targetCarbsG ?? Math.round(goals.bodyWeightKg * goals.carbsPerKg)}g`,
      sub: `${template.perKg.carbsG} g/kg`,
      pct: Math.min(
        100,
        (template.totals.carbsG /
          Math.max(1, goals.targetCarbsG ?? goals.bodyWeightKg * goals.carbsPerKg)) *
          100
      ),
      color: '#c76b00',
    },
    {
      label: 'Gorduras',
      val: `${template.totals.fatG}g`,
      unit: '',
      target: `Meta ${goals.targetFatG ?? Math.round(goals.bodyWeightKg * goals.fatPerKg)}g`,
      sub: `${template.perKg.fatG} g/kg`,
      pct: Math.min(
        100,
        (template.totals.fatG /
          Math.max(1, goals.targetFatG ?? goals.bodyWeightKg * goals.fatPerKg)) *
          100
      ),
      color: '#7c3aed',
    },
    {
      label: 'Fibras',
      val: `${template.totals.fiberG}g`,
      unit: '',
      target: `Meta ${goals.fiberG}g`,
      sub: `${template.meals.length} refeições`,
      pct: Math.min(100, (template.totals.fiberG / Math.max(1, goals.fiberG)) * 100),
      color: '#0b8043',
    },
  ];

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-[var(--text)]">{template.name}</h2>
            {template.active && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Vigente
              </span>
            )}
            <span className="rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--warn)]">
              {DIET_GOAL_LABELS[template.goalType]}
            </span>
            {template.currentStageLabel && (
              <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                Etapa: {template.currentStageLabel}
              </span>
            )}
          </div>
          {template.subtitle && (
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{template.subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onAddMeal}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova refeição
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[var(--border-light)] bg-[var(--bg)] p-3.5"
          >
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span className="font-medium">{k.label}</span>
              <span>{k.target}</span>
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--text)]">
              {k.val}{' '}
              {k.unit && (
                <span className="text-sm font-medium text-[var(--text-muted)]">{k.unit}</span>
              )}
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--border-light)]">
              <div
                className="h-full rounded-full"
                style={{ width: `${k.pct.toFixed(1)}%`, background: k.color }}
              />
            </div>
            <div className="mt-1.5 text-xs text-[var(--text-muted)]">{k.sub}</div>
          </div>
        ))}
      </div>

      {simulatedDayPreview && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[var(--text)]">
            <ArrowLeftRight className="h-4 w-4 text-[var(--primary)]" />
            <span className="font-semibold">Simulação com refeição(ões) equivalente(s):</span>
            <strong className="tabular-nums">
              {simulatedDayPreview.kcal} kcal (
              {simulatedDayPreview.diffKcal >= 0
                ? `+${simulatedDayPreview.diffKcal}`
                : simulatedDayPreview.diffKcal}{' '}
              kcal)
            </strong>
            <span className="tabular-nums text-[var(--text-secondary)]">
              · P {simulatedDayPreview.proteinG}g · C {simulatedDayPreview.carbsG}g · G{' '}
              {simulatedDayPreview.fatG}g
            </span>
          </div>
          <button
            type="button"
            onClick={onResetSimulation}
            className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
          >
            Voltar p/ principal
          </button>
        </div>
      )}
    </div>
  );
}
