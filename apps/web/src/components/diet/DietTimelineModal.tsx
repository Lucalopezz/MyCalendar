import type { DietTemplate } from '@meu-espaco/shared';
import { ChevronDown, ChevronUp, History, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../ui/Modal';

interface DietTimelineModalProps {
  open: boolean;
  template: DietTemplate | null;
  onClose: () => void;
  onRestore: (revisionId: string) => Promise<void>;
  onDeleteRevision: (revisionId: string) => Promise<void>;
}

/**
 * Formata um delta numérico com sinal explícito (`+120`, `-15`) para exibição
 * clara na comparação cronológica da timeline de dietas.
 */
function fmtDelta(val: number, unit: string): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val}${unit}`;
}

export function DietTimelineModal({
  open,
  template,
  onClose,
  onRestore,
  onDeleteRevision,
}: DietTimelineModalProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!template) return null;

  const revisionsDesc = [...template.revisions].reverse();

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={`Timeline de progressões — ${template.name}`}
      subtitle="Histórico cronológico de aportes e fases desta dieta, sem perder nenhuma etapa anterior."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-3">
        {revisionsDesc.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center">
            <History className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text)]">
              Nenhuma progressão registrada ainda
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Use o botão <strong>Nova progressão</strong> para congelar a fase atual no histórico
              e registrar novos aportes dentro desta mesma dieta.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {revisionsDesc.map((rev, idx) => {
              const isExpanded = expandedId === rev.id;
              const isLatest = idx === 0;
              const delta = rev.deltaFromPrevious;

              return (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--primary)]">
                          Etapa #{rev.versionNumber}
                        </span>
                        <h4 className="text-sm font-bold text-[var(--text)]">{rev.label}</h4>
                        {isLatest && (
                          <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                            Mais recente
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-[var(--text-muted)]">
                        {new Date(rev.createdAt).toLocaleString('pt-BR')}
                      </div>
                      {rev.notes && (
                        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{rev.notes}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : rev.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        <span>{isExpanded ? 'Ocultar' : 'Detalhes'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === rev.id}
                        onClick={async () => {
                          setBusyId(rev.id);
                          try {
                            await onRestore(rev.id);
                            onClose();
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white disabled:opacity-50 cursor-pointer"
                        title="Restaurar esta etapa como nova versão atual"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restaurar</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === rev.id}
                        onClick={async () => {
                          setBusyId(rev.id);
                          try {
                            await onDeleteRevision(rev.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                        title="Excluir registro da timeline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Resumo de macros + delta em relação à etapa anterior */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 font-bold text-[var(--text)]">
                      {rev.totals.kcal} kcal
                    </span>
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[#1a73e8] font-semibold">
                      P {rev.totals.proteinG}g ({rev.perKg.proteinG} g/kg)
                    </span>
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[#c76b00] font-semibold">
                      C {rev.totals.carbsG}g ({rev.perKg.carbsG} g/kg)
                    </span>
                    <span className="rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[#7c3aed] font-semibold">
                      G {rev.totals.fatG}g ({rev.perKg.fatG} g/kg)
                    </span>

                    {delta && (
                      <span className="ml-auto rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--warn)]">
                        Δ {fmtDelta(delta.kcal, ' kcal')} · P {fmtDelta(delta.proteinG, 'g')} · C{' '}
                        {fmtDelta(delta.carbsG, 'g')} · G {fmtDelta(delta.fatG, 'g')}
                      </span>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-2 border-t border-[var(--border-light)] pt-3 text-xs">
                      {rev.meals.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl bg-[var(--bg-elevated)] p-2.5"
                        >
                          <div className="font-semibold text-[var(--text)]">
                            {m.name} — {m.totals.kcal} kcal (P {m.totals.proteinG}g · C{' '}
                            {m.totals.carbsG}g · G {m.totals.fatG}g)
                          </div>
                          <ul className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
                            {m.items.map((item) => (
                              <li key={item.id}>
                                • {item.grams}g {item.label} ({item.nutrients.kcal} kcal)
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
