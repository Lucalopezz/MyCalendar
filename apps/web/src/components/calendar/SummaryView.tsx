import type { CalendarState } from '@meu-espaco/shared';
import { Copy } from 'lucide-react';
import { calendarApi } from '../../lib/api';
import { computeLocalStats, fmtDur } from '../../lib/time';
import { useToast } from '../ui/Toast';

interface SummaryViewProps {
  state: CalendarState;
}

export function SummaryView({ state }: SummaryViewProps) {
  const { toast } = useToast();
  const visible = state.routines.filter((r) => r.visible);
  const list = visible.length ? visible : state.routines;
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  const handleCopyMarkdown = async () => {
    try {
      const md = await calendarApi.exportSummary();
      await navigator.clipboard.writeText(md);
      toast('Resumo copiado em Markdown!');
    } catch {
      toast('Não foi possível copiar para a área de transferência.', 'error');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-5 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text)]">Resumo & Comparação de Rotinas</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Comparando {list.length} template(s) marcado(s) · Janela acordado:{' '}
              {state.settings.wakeTime}–{state.settings.sleepTime}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar texto (Markdown)
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((rt) => {
            const stats = computeLocalStats(rt, state.settings);
            const sortedCats = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);

            return (
              <div
                key={rt.id}
                className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 shadow-xs"
                style={{ borderTopWidth: 4, borderTopColor: rt.color || '#1a73e8' }}
              >
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">{rt.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {rt.subtitle || 'Sem subtítulo'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-center">
                    <div className="text-sm font-bold text-[var(--text)]">{fmtDur(stats.totalMinutes)}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Agendado</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-center">
                    <div className="text-sm font-bold text-[var(--success)]">{fmtDur(stats.freeMinutes)}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Livre</div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-center">
                    <div className="text-sm font-bold text-[var(--text-secondary)]">
                      {fmtDur(stats.optionalMinutes)}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Opcional</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {sortedCats.length === 0 && (
                    <span className="text-xs text-[var(--text-muted)]">Sem blocos</span>
                  )}
                  {sortedCats.map(([catId, mins]) => {
                    const cat = catMap.get(catId) ?? { id: catId, name: catId, color: '#1a73e8' };
                    const pct =
                      stats.wakeMinutes > 0 ? Math.min(100, (mins / stats.wakeMinutes) * 100) : 0;
                    return (
                      <div key={catId} className="flex items-center gap-2 text-xs">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: cat.color }}
                        />
                        <span className="w-32 truncate text-[var(--text-secondary)]">{cat.name}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct.toFixed(1)}%`, background: cat.color }}
                          />
                        </div>
                        <strong className="w-12 text-right font-semibold tabular-nums text-[var(--text)]">
                          {fmtDur(mins)}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <th className="px-4 py-3 font-semibold">Categoria</th>
                {list.map((r) => (
                  <th key={r.id} className="px-4 py-3 font-semibold">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-light)]">
              {state.categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-[var(--bg-subtle)]">
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 font-medium text-[var(--text)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: cat.color }}
                      />
                      {cat.name}
                    </span>
                  </td>
                  {list.map((rt) => {
                    const mins = computeLocalStats(rt, state.settings).byCategory[cat.id] || 0;
                    return (
                      <td key={rt.id} className="px-4 py-2.5 tabular-nums">
                        {mins > 0 ? (
                          <strong className="text-[var(--text)]">{fmtDur(mins)}</strong>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="bg-[var(--bg-subtle)] font-semibold">
                <td className="px-4 py-3 text-[var(--text)]">Total Agendado</td>
                {list.map((rt) => (
                  <td key={rt.id} className="px-4 py-3 tabular-nums text-[var(--text)]">
                    {fmtDur(computeLocalStats(rt, state.settings).totalMinutes)}
                  </td>
                ))}
              </tr>
              <tr className="bg-[var(--bg-subtle)] font-semibold">
                <td className="px-4 py-3 text-[var(--success)]">Tempo Livre (janela acordado)</td>
                {list.map((rt) => (
                  <td key={rt.id} className="px-4 py-3 tabular-nums text-[var(--success)]">
                    {fmtDur(computeLocalStats(rt, state.settings).freeMinutes)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
