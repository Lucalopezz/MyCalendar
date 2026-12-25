import type { WeightLog } from '@meu-espaco/shared';

export interface ChartPoint {
  logDate: string;
  weightKg: number;
  avg7d: number;
  fasting: boolean;
  notes: string;
  deltaFromPrev: number | null;
}

export type ChartRange = '14d' | '30d' | '90d' | 'all';

/**
 * Retorna a data de hoje no fuso local no formato `YYYY-MM-DD` para preencher o input de data.
 */
export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formata uma data ISO (`YYYY-MM-DD`) no formato brasileiro curto (`DD/MM`) ou completo (`DD/MM/YYYY`).
 */
export function fmtBrDate(iso: string, includeYear = false): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return includeYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/**
 * Consolida a série diária de pesagens (último registro com peso em cada dia),
 * calcula a média móvel de até 7 dias e a variação em relação à pesagem anterior.
 */
export function buildChartSeries(entries: WeightLog[]): ChartPoint[] {
  const byDay = new Map<string, { weightKg: number; fasting: boolean; notes: string }>();
  for (const e of entries) {
    if (e.weightKg === null) continue;
    byDay.set(e.logDate, { weightKg: e.weightKg, fasting: e.fasting, notes: e.notes });
  }

  const sorted = Array.from(byDay.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([logDate, v]) => ({
      logDate,
      weightKg: v.weightKg,
      fasting: v.fasting,
      notes: v.notes,
    }));

  const dayMs = 24 * 60 * 60 * 1000;
  return sorted.map((point, idx) => {
    const ts = Date.parse(`${point.logDate}T00:00:00Z`);
    const win = sorted.filter((other) => {
      const diff = (ts - Date.parse(`${other.logDate}T00:00:00Z`)) / dayMs;
      return diff >= 0 && diff < 7;
    });
    const avg7d =
      Math.round((win.reduce((s, x) => s + x.weightKg, 0) / Math.max(1, win.length)) * 100) / 100;
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const deltaFromPrev = prev
      ? Math.round((point.weightKg - prev.weightKg) * 100) / 100
      : null;
    return { ...point, avg7d, deltaFromPrev };
  });
}

/**
 * Filtra os pontos do gráfico pelo intervalo selecionado (`14d`, `30d`, `90d` ou `all`),
 * garantindo ao menos 2 pontos visíveis quando o histórico completo permitir.
 */
export function filterChartSeriesByRange(series: ChartPoint[], range: ChartRange): ChartPoint[] {
  if (range === 'all' || series.length === 0) return series;
  const days = range === '14d' ? 14 : range === '30d' ? 30 : 90;
  const lastTs = Date.parse(`${series[series.length - 1].logDate}T00:00:00Z`);
  const cutoff = lastTs - (days - 1) * 24 * 60 * 60 * 1000;
  const filtered = series.filter((p) => Date.parse(`${p.logDate}T00:00:00Z`) >= cutoff);
  return filtered.length >= 2 ? filtered : series;
}
