import { useMemo, useState } from 'react';
import {
  filterChartSeriesByRange,
  fmtBrDate,
  type ChartPoint,
  type ChartRange,
} from '../../lib/weightChart';

export interface WeightEvolutionChartProps {
  series: ChartPoint[];
}

/**
 * Gráfico SVG interativo de Área + Pontos Diários + Linha de Tendência (Média Móvel 7d),
 * ideal para visualizar a curva real do peso filtrando oscilações de retenção hídrica.
 */
export function WeightEvolutionChart({ series }: WeightEvolutionChartProps) {
  const [range, setRange] = useState<ChartRange>('30d');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const visibleSeries = useMemo(
    () => filterChartSeriesByRange(series, range),
    [series, range]
  );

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

      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="font-mono font-semibold text-[var(--text-secondary)]">
              {fmtBrDate(activePoint.logDate, true)}
            </span>
            <strong className="text-sm text-[var(--text)]">{activePoint.weightKg} kg</strong>
            <span className="font-semibold text-[var(--primary)]">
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

        <path d={avgAreaPath} fill="url(#weightTrendFill)" />

        <path
          d={weightLinePath}
          fill="none"
          stroke="var(--text-muted)"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />

        <path
          d={avgLinePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {activePoint &&
          (() => {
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
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 6 : hasNote ? 4.5 : 3.8}
                fill={hasNote ? '#e67c00' : 'var(--bg-elevated)'}
                stroke={
                  isSelected
                    ? 'var(--primary)'
                    : hasNote
                      ? '#e67c00'
                      : 'var(--text-secondary)'
                }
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
