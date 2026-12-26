import type { DietTemplate } from '@meu-espaco/shared';
import { CheckCircle2, Eye, History, Layers, Plus } from 'lucide-react';

export interface DietStagesBarProps {
  template: DietTemplate;
  persistedActiveRevisionId: string | null;
  viewedRevisionId: string | null;
  isPreviewingOtherStage: boolean;
  onSelectRevision: (revisionId: string) => void;
  onCreateProgression: () => void;
  onOpenTimeline: () => void;
}

/**
 * Barra de pré-visualização das etapas/camadas cumulativas dentro da mesma dieta.
 * Clicar em uma etapa apenas pré-visualiza macros e refeições localmente sem alterar
 * a dieta ou etapa ativa até o usuário acionar "Marcar como ativo".
 */
export function DietStagesBar({
  template,
  persistedActiveRevisionId,
  viewedRevisionId,
  isPreviewingOtherStage,
  onSelectRevision,
  onCreateProgression,
  onOpenTimeline,
}: DietStagesBarProps) {
  const revisions = template.revisions;
  const viewedRev =
    (viewedRevisionId ? revisions.find((r) => r.id === viewedRevisionId) : null) ??
    revisions[revisions.length - 1] ??
    null;

  const baseRev = revisions[0] ?? null;
  const deltaVsBase =
    viewedRev && baseRev && viewedRev.id !== baseRev.id
      ? Math.round(viewedRev.totals.kcal - baseRev.totals.kcal)
      : null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-sm font-bold text-[var(--text)]">
              Etapas / progressões desta dieta
            </span>
            {viewedRev?.deltaFromPrevious && (
              <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)] tabular-nums">
                {viewedRev.deltaFromPrevious.kcal >= 0
                  ? `+${viewedRev.deltaFromPrevious.kcal}`
                  : viewedRev.deltaFromPrevious.kcal}{' '}
                kcal vs etapa anterior
              </span>
            )}
            {deltaVsBase !== null && (
              <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                {deltaVsBase >= 0 ? `+${deltaVsBase}` : deltaVsBase} kcal vs base
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {revisions.length === 0 ? (
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--primary)] bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white">
              <span>Etapa 1 — Base ({template.totals.kcal} kcal)</span>
              {template.active && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  Ativa
                </span>
              )}
            </span>
          ) : (
            revisions.map((rev, idx) => {
              const isViewed = viewedRev?.id === rev.id;
              const isPersistedActive = template.active && rev.id === persistedActiveRevisionId;
              const delta = rev.deltaFromPrevious?.kcal ?? null;
              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => onSelectRevision(rev.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    isViewed
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-2xs'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span>
                    {idx + 1}. {rev.label}
                  </span>
                  <span
                    className={`tabular-nums ${isViewed ? 'opacity-90' : 'text-[var(--text-secondary)]'}`}
                  >
                    ({rev.totals.kcal} kcal
                    {delta !== null ? ` · ${delta >= 0 ? `+${delta}` : delta}` : ''})
                  </span>
                  {isPersistedActive && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isViewed
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--success-soft)] text-[var(--success)]'
                      }`}
                    >
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Ativa
                    </span>
                  )}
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

        {isPreviewingOtherStage && viewedRev && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            <Eye className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
            <span>
              Pré-visualizando a etapa <strong>{viewedRev.label}</strong> em modo leitura. Clique em{' '}
              <strong>Marcar como ativo</strong> acima para ativá-la e editar suas refeições.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
