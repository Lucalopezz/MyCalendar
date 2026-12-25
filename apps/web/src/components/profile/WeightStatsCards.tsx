import type { WeightStats } from '@meu-espaco/shared';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { fmtBrDate } from '../../lib/weightChart';

export interface WeightStatsCardsProps {
  stats: WeightStats | null;
}

/**
 * Cartões de KPI do monitoramento de peso: peso atual, média móvel de 7 dias,
 * tendência semanal e amplitude mínima/máxima registrada.
 */
export function WeightStatsCards({ stats }: WeightStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
        <div className="text-[11px] font-medium text-[var(--text-secondary)]">Peso atual</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--text)]">
          {stats?.latestWeightKg !== null && stats?.latestWeightKg !== undefined
            ? `${stats.latestWeightKg} kg`
            : '—'}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          {stats?.latestDate ? fmtBrDate(stats.latestDate, true) : 'Sem pesagens'}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
        <div className="text-[11px] font-medium text-[var(--text-secondary)]">Média 7 dias</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-[var(--primary)]">
          {stats?.rollingAvg7d !== null && stats?.rollingAvg7d !== undefined
            ? `${stats.rollingAvg7d} kg`
            : '—'}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">Base real (sem retenção)</div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
        <div className="text-[11px] font-medium text-[var(--text-secondary)]">Tendência sem.</div>
        <div className="mt-1 flex items-center gap-1 text-xl font-bold tabular-nums text-[var(--text)]">
          {stats?.weeklyDeltaKg !== null && stats?.weeklyDeltaKg !== undefined ? (
            <>
              {stats.weeklyDeltaKg >= 0 ? (
                <TrendingUp className="h-4 w-4 text-[var(--warn)]" />
              ) : (
                <TrendingDown className="h-4 w-4 text-[var(--success)]" />
              )}
              <span>
                {stats.weeklyDeltaKg > 0 ? `+${stats.weeklyDeltaKg}` : stats.weeklyDeltaKg} kg
              </span>
            </>
          ) : (
            '—'
          )}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          {stats?.totalDeltaKg !== null && stats?.totalDeltaKg !== undefined
            ? `Total: ${stats.totalDeltaKg > 0 ? `+${stats.totalDeltaKg}` : stats.totalDeltaKg} kg`
            : 'Precisa ≥ 2 semanas'}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
        <div className="text-[11px] font-medium text-[var(--text-secondary)]">Mín – Máx</div>
        <div className="mt-1 text-lg font-bold tabular-nums text-[var(--text)]">
          {stats?.minWeightKg !== null && stats?.maxWeightKg !== null && stats
            ? `${stats.minWeightKg} – ${stats.maxWeightKg}`
            : '—'}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          {stats?.weighedEntries ?? 0} pesagem(ns) · {stats?.totalEntries ?? 0} registro(s)
        </div>
      </div>
    </div>
  );
}
