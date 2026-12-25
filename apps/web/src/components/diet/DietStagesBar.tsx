import type { DietTemplate } from '@meu-espaco/shared';
import { History, Layers, Plus } from 'lucide-react';

export interface DietStagesBarProps {
  template: DietTemplate;
  onSelectRevision: (revisionId: string) => void;
  onCreateProgression: () => void;
  onOpenTimeline: () => void;
}

/**
 * Barra de seleção das etapas/camadas cumulativas dentro da mesma dieta
 * (mesmo padrão das camadas de volume em Treinos), mostrando calorias e delta
 * em relação à etapa imediatamente anterior.
 */
export function DietStagesBar({
  template,
  onSelectRevision,
  onCreateProgression,
  onOpenTimeline,
}: DietStagesBarProps) {
  const revisions = template.revisions;
  const activeRev =
    (template.activeRevisionId
      ? revisions.find((r) => r.id === template.activeRevisionId)
      : null) ??
    revisions[revisions.length - 1] ??
    null;

  const baseRev = revisions[0] ?? null;
  const deltaVsBase =
    activeRev && baseRev && activeRev.id !== baseRev.id
      ? Math.round(activeRev.totals.kcal - baseRev.totals.kcal)
      : null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--primary)]" />
          <span className="text-sm font-bold text-[var(--text)]">
            Etapas / progressões desta dieta
          </span>
          {activeRev?.deltaFromPrevious && (
            <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)] tabular-nums">
              {activeRev.deltaFromPrevious.kcal >= 0
                ? `+${activeRev.deltaFromPrevious.kcal}`
                : activeRev.deltaFromPrevious.kcal}{' '}
              kcal vs etapa anterior
            </span>
          )}
          {deltaVsBase !== null && (
            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
              {deltaVsBase >= 0 ? `+${deltaVsBase}` : deltaVsBase} kcal vs base
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {revisions.length === 0 ? (
            <span className="rounded-xl border border-[var(--primary)] bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white">
              Etapa 1 — Base ({template.totals.kcal} kcal)
            </span>
          ) : (
            revisions.map((rev, idx) => {
              const isSelected = activeRev?.id === rev.id;
              const delta = rev.deltaFromPrevious?.kcal ?? null;
              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => onSelectRevision(rev.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-2xs'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span>
                    {idx + 1}. {rev.label}
                  </span>
                  <span className={`tabular-nums ${isSelected ? 'opacity-90' : 'text-[var(--text-secondary)]'}`}>
                    ({rev.totals.kcal} kcal
                    {delta !== null ? ` · ${delta >= 0 ? `+${delta}` : delta}` : ''})
                  </span>
                </button>
              );
            })
          )}

          <button
            type="button"
            onClick={onCreateProgression}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-dashed border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova progressão
          </button>

          {revisions.length > 0 && (
            <button
              type="button"
              onClick={onOpenTimeline}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
              title="Ver detalhes completos da timeline"
            >
              <History className="h-3.5 w-3.5" />
              <span>Detalhes</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
