import type { WeightLog } from '@meu-espaco/shared';
import { Trash2 } from 'lucide-react';
import { fmtBrDate } from '../../lib/weightChart';

export interface WeightHistoryListProps {
  entries: WeightLog[];
  onDelete: (id: string) => void;
}

/**
 * Lista cronológica inversa dos registros de pesagem e observações diárias,
 * com badge de jejum e ação de exclusão.
 */
export function WeightHistoryList({ entries, onDelete }: WeightHistoryListProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Histórico registrado ({entries.length})
        </h4>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
          Nenhum registro ainda. Registre seu peso acima ou clique em{' '}
          <strong>Importar em texto</strong> para colar seu histórico de dias passados.
        </div>
      ) : (
        <div className="max-h-72 divide-y divide-[var(--border-light)] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-semibold text-[var(--text-secondary)]">
                    {fmtBrDate(entry.logDate, true)}
                  </span>
                  {entry.weightKg !== null ? (
                    <>
                      <strong className="text-sm tabular-nums text-[var(--text)]">
                        {entry.weightKg} kg
                      </strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          entry.fasting
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        }`}
                      >
                        {entry.fasting ? 'Em jejum' : 'Sem jejum'}
                      </span>
                    </>
                  ) : (
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
                      Sem pesagem
                    </span>
                  )}
                </div>
                {entry.notes && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{entry.notes}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                title="Excluir registro"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
