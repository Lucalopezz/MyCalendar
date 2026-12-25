import type { DietTemplate, NutritionGoals } from '@meu-espaco/shared';
import { DIET_GOAL_LABELS } from '../../lib/dietHelpers';

export interface DietCompareTabProps {
  templates: DietTemplate[];
  goals: NutritionGoals;
}

/**
 * Aba comparativa das estratégias alimentares cadastradas (cards no mobile e tabela no desktop).
 */
export function DietCompareTab({ templates, goals }: DietCompareTabProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[var(--text)]">
          Comparação de estratégias alimentares
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Referência corporal: <strong>{goals.bodyWeightKg} kg</strong> · Meta:{' '}
          <strong>{goals.targetKcal} kcal</strong>
        </p>
      </div>

      {/* Mobile comparison cards (< md) */}
      <div className="space-y-3 md:hidden">
        {templates.map((tpl) => {
          const diff = tpl.totals.kcal - goals.targetKcal;
          return (
            <div
              key={tpl.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
              style={{ borderTopWidth: 4, borderTopColor: tpl.color }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[var(--text)]">{tpl.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{tpl.subtitle}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                  {DIET_GOAL_LABELS[tpl.goalType]}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-center tabular-nums">
                <div className="rounded-xl bg-[var(--bg)] p-2.5">
                  <div className="text-lg font-bold text-[var(--text)]">{tpl.totals.kcal} kcal</div>
                  <div
                    className={`text-xs font-semibold ${
                      Math.abs(diff) <= 100
                        ? 'text-[var(--success)]'
                        : diff > 0
                          ? 'text-[var(--danger)]'
                          : 'text-[var(--warn)]'
                    }`}
                  >
                    {diff > 0 ? `+${diff}` : diff} kcal vs meta
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-2.5">
                  <div className="text-lg font-bold text-[#1a73e8]">{tpl.totals.proteinG}g P</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {tpl.perKg.proteinG} g/kg
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-2.5">
                  <div className="text-lg font-bold text-[#c76b00]">{tpl.totals.carbsG}g C</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {tpl.perKg.carbsG} g/kg
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-2.5">
                  <div className="text-lg font-bold text-[#7c3aed]">{tpl.totals.fatG}g G</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {tpl.perKg.fatG} g/kg · Fibras {tpl.totals.fiberG}g
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop comparison table (md+) */}
      <div className="hidden overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <th className="px-5 py-3.5 font-semibold">Template de dieta</th>
              <th className="px-4 py-3.5 font-semibold">Estratégia</th>
              <th className="px-4 py-3.5 font-semibold">Calorias (Δ Meta)</th>
              <th className="px-4 py-3.5 font-semibold">Proteína</th>
              <th className="px-4 py-3.5 font-semibold">Carboidratos</th>
              <th className="px-4 py-3.5 font-semibold">Gorduras</th>
              <th className="px-4 py-3.5 font-semibold">Fibras</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-light)]">
            {templates.map((tpl) => {
              const diff = tpl.totals.kcal - goals.targetKcal;
              return (
                <tr key={tpl.id} className="hover:bg-[var(--bg-subtle)]/70">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ background: tpl.color }}
                      />
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-[var(--text)]">
                          <span>{tpl.name}</span>
                          {tpl.active && (
                            <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                              Vigente
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">{tpl.subtitle}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                      {DIET_GOAL_LABELS[tpl.goalType]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="text-[var(--text)]">{tpl.totals.kcal} kcal</strong>
                    <span
                      className={`ml-1.5 text-xs font-semibold ${
                        Math.abs(diff) <= 100
                          ? 'text-[var(--success)]'
                          : diff > 0
                            ? 'text-[var(--danger)]'
                            : 'text-[var(--warn)]'
                      }`}
                    >
                      ({diff > 0 ? `+${diff}` : diff})
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="text-[#1a73e8]">{tpl.totals.proteinG}g</strong>
                    <span className="ml-1 text-xs text-[var(--text-muted)]">
                      ({tpl.perKg.proteinG}g/kg)
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="text-[#c76b00]">{tpl.totals.carbsG}g</strong>
                    <span className="ml-1 text-xs text-[var(--text-muted)]">
                      ({tpl.perKg.carbsG}g/kg)
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="text-[#7c3aed]">{tpl.totals.fatG}g</strong>
                    <span className="ml-1 text-xs text-[var(--text-muted)]">
                      ({tpl.perKg.fatG}g/kg)
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-[var(--text)]">
                    {tpl.totals.fiberG}g
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Comparação cronológica das etapas internas das dietas com progressões */}
      {templates
        .filter((t) => t.revisions.length > 1)
        .map((tpl) => (
          <div key={`stages-${tpl.id}`} className="space-y-3 pt-2">
            <div>
              <h3 className="text-lg font-bold text-[var(--text)]">
                Progressões graduais — {tpl.name}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Cada etapa construída em cima da etapa anterior ({tpl.revisions.length} etapas).
              </p>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <th className="px-5 py-3 font-semibold">Etapa</th>
                    <th className="px-4 py-3 font-semibold">Calorias (Δ etapa ant.)</th>
                    <th className="px-4 py-3 font-semibold">Proteína</th>
                    <th className="px-4 py-3 font-semibold">Carboidratos</th>
                    <th className="px-4 py-3 font-semibold">Gorduras</th>
                    <th className="px-4 py-3 font-semibold">Fibras</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-light)]">
                  {tpl.revisions.map((rev, idx) => {
                    const isActive = tpl.activeRevisionId === rev.id;
                    const delta = rev.deltaFromPrevious?.kcal ?? null;
                    return (
                      <tr key={rev.id} className="hover:bg-[var(--bg-subtle)]/70">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2 font-semibold text-[var(--text)]">
                            <span>
                              {idx + 1}. {rev.label}
                            </span>
                            {isActive && (
                              <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                                Ativa
                              </span>
                            )}
                          </div>
                          {rev.notes && (
                            <div className="text-xs text-[var(--text-muted)]">{rev.notes}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <strong className="text-[var(--text)]">{rev.totals.kcal} kcal</strong>
                          {delta !== null && (
                            <span
                              className={`ml-1.5 text-xs font-semibold ${
                                delta >= 0 ? 'text-[var(--primary)]' : 'text-[var(--warn)]'
                              }`}
                            >
                              ({delta >= 0 ? `+${delta}` : delta})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <strong className="text-[#1a73e8]">{rev.totals.proteinG}g</strong>
                          <span className="ml-1 text-xs text-[var(--text-muted)]">
                            ({rev.perKg.proteinG}g/kg)
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <strong className="text-[#c76b00]">{rev.totals.carbsG}g</strong>
                          <span className="ml-1 text-xs text-[var(--text-muted)]">
                            ({rev.perKg.carbsG}g/kg)
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <strong className="text-[#7c3aed]">{rev.totals.fatG}g</strong>
                          <span className="ml-1 text-xs text-[var(--text-muted)]">
                            ({rev.perKg.fatG}g/kg)
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[var(--text)]">
                          {rev.totals.fiberG}g
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
    </div>
  );
}
