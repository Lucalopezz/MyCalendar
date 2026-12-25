import type { WeightHistoryResponse, WeightLog } from '@meu-espaco/shared';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { profileApi } from '../../lib/api';
import { useToast } from './Toast';

interface WeightTrackerPanelProps {
  onWeightSynced?: (latestWeightKg: number) => void;
}

/**
 * Retorna a data de hoje no fuso local no formato `YYYY-MM-DD` para preencher o input de data.
 */
function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formata uma data ISO (`YYYY-MM-DD`) no formato brasileiro curto (`DD/MM`) ou completo (`DD/MM/YYYY`).
 */
function fmtBrDate(iso: string, includeYear = false): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return includeYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

interface ChartPoint {
  logDate: string;
  weightKg: number;
  avg7d: number;
  fasting: boolean;
  notes: string;
  deltaFromPrev: number | null;
}

type ChartRange = '14d' | '30d' | '90d' | 'all';

/**
 * Consolida a série diária de pesagens (último registro com peso em cada dia),
 * calcula a média móvel de até 7 dias e a variação em relação à pesagem anterior.
 */
function buildChartSeries(entries: WeightLog[]): ChartPoint[] {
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

export function WeightTrackerPanel({ onWeightSynced }: WeightTrackerPanelProps) {
  const { toast } = useToast();
  const [history, setHistory] = useState<WeightHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [logDate, setLogDate] = useState(getLocalTodayIso);
  const [weightInput, setWeightInput] = useState('');
  const [fasting, setFasting] = useState(true);
  const [notes, setNotes] = useState('');
  const [syncWeight, setSyncWeight] = useState(true);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFasting, setImportFasting] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadWeights = useCallback(async () => {
    try {
      const data = await profileApi.listWeights();
      setHistory(data);
    } catch (err) {
      toast(`Erro ao carregar histórico de peso: ${(err as Error).message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadWeights();
  }, [loadWeights]);

  const chartSeries = useMemo(
    () => (history ? buildChartSeries(history.entries) : []),
    [history]
  );

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedWeight = weightInput.trim().replace(',', '.');
    const weightKg = cleanedWeight === '' ? null : Number(cleanedWeight);
    if (cleanedWeight !== '' && (!Number.isFinite(weightKg) || (weightKg ?? 0) <= 0)) {
      toast('Informe um peso válido em kg (ex.: 76.2) ou deixe vazio para salvar só a observação.', 'error');
      return;
    }
    if (weightKg === null && !notes.trim()) {
      toast('Informe o peso em kg ou uma descrição do dia anterior.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await profileApi.createWeight({
        logDate,
        weightKg,
        fasting,
        notes: notes.trim(),
        syncCurrentWeight: syncWeight,
      });
      setHistory(updated);
      setWeightInput('');
      setNotes('');
      if (syncWeight && updated.stats.latestWeightKg !== null) {
        onWeightSynced?.(updated.stats.latestWeightKg);
      }
      toast('Registro de peso salvo');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) return;
    setImporting(true);
    try {
      const res = await profileApi.importWeights({
        text: importText,
        defaultFasting: importFasting,
        syncCurrentWeight: syncWeight,
      });
      setHistory(res.history);
      setImportText('');
      setImportOpen(false);
      if (syncWeight && res.history.stats.latestWeightKg !== null) {
        onWeightSynced?.(res.history.stats.latestWeightKg);
      }
      const skipMsg =
        res.skippedLines.length > 0 ? ` (${res.skippedLines.length} ignorada(s))` : '';
      toast(`${res.importedCount} registro(s) importado(s)${skipMsg}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const updated = await profileApi.deleteWeight(id);
      setHistory(updated);
      toast('Registro removido');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
        Carregando monitoramento de peso...
      </div>
    );
  }

  const stats = history?.stats;
  const entriesDesc = [...(history?.entries ?? [])].reverse();

  return (
    <div className="space-y-4">
      {/* KPIs de evolução */}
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

      {/* Gráfico interativo de área + tendência (média móvel 7d) */}
      <WeightEvolutionChart series={chartSeries} />

      {/* Registro rápido diário */}
      <form
        onSubmit={handleAddLog}
        className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text)]">
            <Scale className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>Registrar pesagem / dia</span>
          </h4>
          <button
            type="button"
            onClick={() => setImportOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Importar em texto</span>
            {importOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-3">
            <span>Data</span>
            <input
              type="date"
              required
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-3">
            <span>Peso (kg — opcional)</span>
            <input
              type="text"
              inputMode="decimal"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder="Ex.: 76.25"
              className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-6">
            <span>Descrição do dia anterior / observações</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: rodízio ontem, creatina, não pesei..."
              className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text)]">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fasting}
                onChange={(e) => setFasting(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--primary)]"
              />
              <span>Peso em jejum</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={syncWeight}
                onChange={(e) => setSyncWeight(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--primary)]"
              />
              <span>Atualizar peso do Perfil e Dieta</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{submitting ? 'Salvando...' : 'Registrar'}</span>
          </button>
        </div>
      </form>

      {/* Importador em lote no formato DD/MM - peso - observação */}
      {importOpen && (
        <form
          onSubmit={handleBulkImport}
          className="space-y-3 rounded-2xl border border-[var(--primary)]/35 bg-[var(--primary-soft)]/30 p-4"
        >
          <div>
            <h4 className="text-xs font-bold text-[var(--text)]">
              Importar pesos de dias passados (cole sua lista direto aqui)
            </h4>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Aceita <code>DD/MM - 75.4</code>, <code>DD/MM - 75.9 - rodízio ontem</code> e até
              dias sem pesagem como <code>21/12 - nao pesei mas comi strogonoff</code>.
            </p>
          </div>
          <textarea
            rows={6}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={
              '29/11 - 74.3\n02/12 - 74.7 - creatina\n13/12 - 76.0 - rodízio ontem\n21/12 - nao pesei mas comi strogonoff e chocolate'
            }
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs text-[var(--text)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={importFasting}
                onChange={(e) => setImportFasting(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--primary)]"
              />
              <span>Marcar importados como peso em jejum</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={importing || !importText.trim()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{importing ? 'Importando...' : 'Importar lista'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista do histórico */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Histórico registrado ({entriesDesc.length})
          </h4>
        </div>

        {entriesDesc.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
            Nenhum registro ainda. Registre seu peso acima ou clique em{' '}
            <strong>Importar em texto</strong> para colar seu histórico de dias passados.
          </div>
        ) : (
          <div className="max-h-72 divide-y divide-[var(--border-light)] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5">
            {entriesDesc.map((entry) => (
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
                  onClick={() => void handleDelete(entry.id)}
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
    </div>
  );
}

interface WeightEvolutionChartProps {
  series: ChartPoint[];
}

/**
 * Renderiza um gráfico SVG interativo de Área + Pontos Diários + Linha de Tendência
 * (Média Móvel 7d), ideal para visualizar a curva real do peso filtrando oscilações
 * de retenção hídrica. Permite tocar/clicar em qualquer dia para inspecionar os detalhes.
 */
function WeightEvolutionChart({ series }: WeightEvolutionChartProps) {
  const [range, setRange] = useState<ChartRange>('30d');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const visibleSeries = useMemo(() => {
    if (range === 'all' || series.length === 0) return series;
    const days = range === '14d' ? 14 : range === '30d' ? 30 : 90;
    const lastTs = Date.parse(`${series[series.length - 1].logDate}T00:00:00Z`);
    const cutoff = lastTs - (days - 1) * 24 * 60 * 60 * 1000;
    const filtered = series.filter((p) => Date.parse(`${p.logDate}T00:00:00Z`) >= cutoff);
    return filtered.length >= 2 ? filtered : series;
  }, [series, range]);

  const activePoint = useMemo(() => {
    if (visibleSeries.length === 0) return null;
    if (selectedDate) {
      const found = visibleSeries.find((p) => p.logDate === selectedDate);
      if (found) return found;
    }
    return visibleSeries[visibleSeries.length - 1];
  }, [visibleSeries, selectedDate]);

  if (series.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-5 text-center">
        <div className="text-sm font-semibold text-[var(--text)]">
          Gráfico de evolução e média móvel (7 dias)
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Assim que houver pelo menos 2 dias com peso registrado (ou importar seu histórico em texto
          abaixo), a curva diária e a linha de tendência aparecem aqui.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 210;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 28;

  const values = visibleSeries.flatMap((s) => [s.weightKg, s.avg7d]);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const margin = Math.max(0.4, (rawMax - rawMin) * 0.18);
  const minY = rawMin - margin;
  const maxY = rawMax + margin;
  const spanY = Math.max(0.5, maxY - minY);

  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const bottomY = padT + plotH;

  const toX = (idx: number) =>
    visibleSeries.length === 1
      ? padL + plotW / 2
      : padL + (idx / (visibleSeries.length - 1)) * plotW;
  const toY = (val: number) => padT + ((maxY - val) / spanY) * plotH;

  const weightLinePath = visibleSeries
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.weightKg).toFixed(1)}`)
    .join(' ');
  const avgAreaPath = [
    ...visibleSeries.map(
      (p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.avg7d).toFixed(1)}`
    ),
    `L ${toX(visibleSeries.length - 1).toFixed(1)} ${bottomY.toFixed(1)}`,
    `L ${toX(0).toFixed(1)} ${bottomY.toFixed(1)}`,
    'Z',
  ].join(' ');
  const avgLinePath = visibleSeries
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.avg7d).toFixed(1)}`)
    .join(' ');

  const yTicks = [maxY, (maxY + minY) / 2, minY];
  const xLabelIdxs =
    visibleSeries.length <= 4
      ? visibleSeries.map((_, i) => i)
      : [
          0,
          Math.floor((visibleSeries.length - 1) / 3),
          Math.floor(((visibleSeries.length - 1) * 2) / 3),
          visibleSeries.length - 1,
        ];

  return (
    <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-[var(--text)]">
            Evolução do peso e tendência (média 7d)
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--primary)]" />
              Tendência (média 7d)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full border-2 border-[var(--text-secondary)] bg-[var(--bg-elevated)]" />
              Peso diário
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#e67c00]" />
              Dia c/ nota
            </span>
          </div>
        </div>

        {/* Filtro de período */}
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
          {(
            [
              ['14d', '14d'],
              ['30d', '30d'],
              ['90d', '90d'],
              ['all', 'Tudo'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setRange(k)}
              className={`rounded-md px-2 py-1 font-semibold transition cursor-pointer ${
                range === k
                  ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Resumo interativo do ponto tocado/selecionado */}
      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="font-mono font-semibold text-[var(--text-secondary)]">
              {fmtBrDate(activePoint.logDate, true)}
            </span>
            <strong className="text-sm text-[var(--text)]">{activePoint.weightKg} kg</strong>
            <span className="text-[var(--primary)] font-semibold">
              Média 7d: {activePoint.avg7d} kg
            </span>
            {activePoint.deltaFromPrev !== null && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                  activePoint.deltaFromPrev > 0
                    ? 'bg-[var(--warn-soft)] text-[var(--warn)]'
                    : activePoint.deltaFromPrev < 0
                      ? 'bg-[var(--success-soft)] text-[var(--success)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {activePoint.deltaFromPrev > 0
                  ? `+${activePoint.deltaFromPrev}`
                  : activePoint.deltaFromPrev}{' '}
                kg
              </span>
            )}
          </div>
          {activePoint.notes ? (
            <span className="text-xs italic text-[var(--text-secondary)]">
              “{activePoint.notes}”
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              Toque em qualquer ponto do gráfico para inspecionar
            </span>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full select-none overflow-visible"
        role="img"
        aria-label="Gráfico interativo de evolução de peso e média móvel de 7 dias"
      >
        <defs>
          <linearGradient id="weightTrendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((t, idx) => {
          const y = toY(t);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--border-light)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--text-muted)"
              >
                {t.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Área suave sob a tendência 7d */}
        <path d={avgAreaPath} fill="url(#weightTrendFill)" />

        {/* Linha fina conectando pesagens diárias */}
        <path
          d={weightLinePath}
          fill="none"
          stroke="var(--text-muted)"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />

        {/* Linha principal de tendência (média móvel 7d) */}
        <path
          d={avgLinePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Linha vertical guia no ponto ativo */}
        {activePoint && (() => {
          const idx = visibleSeries.findIndex((p) => p.logDate === activePoint.logDate);
          if (idx < 0) return null;
          const x = toX(idx);
          return (
            <line
              x1={x}
              y1={padT}
              x2={x}
              y2={bottomY}
              stroke="var(--primary)"
              strokeOpacity="0.25"
              strokeWidth="1.5"
            />
          );
        })()}

        {/* Pontos clicáveis/tocáveis de cada pesagem diária */}
        {visibleSeries.map((p, i) => {
          const cx = toX(i);
          const cy = toY(p.weightKg);
          const isSelected = activePoint?.logDate === p.logDate;
          const hasNote = Boolean(p.notes);
          return (
            <g
              key={p.logDate}
              onClick={() => setSelectedDate(p.logDate)}
              onMouseEnter={() => setSelectedDate(p.logDate)}
              className="cursor-pointer"
            >
              {/* Área invisível maior para facilitar toque no celular */}
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 6 : hasNote ? 4.5 : 3.8}
                fill={hasNote ? '#e67c00' : 'var(--bg-elevated)'}
                stroke={isSelected ? 'var(--primary)' : hasNote ? '#e67c00' : 'var(--text-secondary)'}
                strokeWidth={isSelected ? 2.5 : 2}
              />
            </g>
          );
        })}

        {xLabelIdxs.map((idx) => (
          <text
            key={idx}
            x={toX(idx)}
            y={height - 6}
            textAnchor={idx === 0 ? 'start' : idx === visibleSeries.length - 1 ? 'end' : 'middle'}
            fontSize="10.5"
            fill="var(--text-muted)"
          >
            {fmtBrDate(visibleSeries[idx].logDate)}
          </text>
        ))}
      </svg>
    </div>
  );
}
