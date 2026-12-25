import type { WeightLog, WeightStats } from '@meu-espaco/shared';
import { round2 } from '../http/utils.js';

export interface ParsedWeightLogLine {
  logDate: string;
  weightKg: number | null;
  fasting: boolean;
  notes: string;
}

export interface BulkWeightParseResult {
  parsed: ParsedWeightLogLine[];
  skippedLines: string[];
}

/**
 * Resolve uma data no formato `DD/MM`, `DD/MM/YYYY` ou `YYYY-MM-DD` para ISO
 * (`YYYY-MM-DD`). Quando o ano não é informado (`DD/MM`), assume o ano corrente
 * ou o ano anterior caso a data fique mais de 1 dia no futuro em relação a `referenceDate`.
 */
export function resolveWeightLogDate(rawDate: string, referenceDate = new Date()): string | null {
  const trimmed = rawDate.trim();

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) return trimmed;
    return null;
  }

  const brMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (!brMatch) return null;

  const day = Number(brMatch[1]);
  const month = Number(brMatch[2]);
  let year = brMatch[3] ? Number(brMatch[3]) : referenceDate.getFullYear();
  if (year < 100) year += 2000;

  if (!brMatch[3]) {
    // Se DD/MM sem ano cair no futuro (ex.: colando 29/11 em janeiro), recua 1 ano.
    const candidate = new Date(year, month - 1, day);
    const tomorrow = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() + 1
    );
    if (candidate > tomorrow) {
      year -= 1;
    }
  }

  if (!isValidCalendarDate(year, month, day)) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Valida se a tripla `(year, month, day)` corresponde a uma data real no calendário gregoriano.
 */
function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Faz o parse de uma única linha no formato livre do usuário:
 * - `29/11 - 74.3`
 * - `02/12 - 74.7 - creatina`
 * - `18/12 - 75.3 - rodízio ontem, peso desceu??`
 * - `21/12 - nao pesei mas comi strogonoff e chocolate`
 * Aceita separadores `-`, `–`, `—`, `;`, `|` e vírgula ou ponto decimal no peso.
 */
export function parseWeightLogLine(
  line: string,
  referenceDate = new Date(),
  defaultFasting = true
): ParsedWeightLogLine | null {
  const clean = line.trim();
  if (!clean) return null;

  const headMatch = clean.match(/^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{4}-\d{2}-\d{2})\s*[-–—|;:]\s*(.+)$/);
  if (!headMatch) return null;

  const logDate = resolveWeightLogDate(headMatch[1], referenceDate);
  if (!logDate) return null;

  const rest = headMatch[2].trim();
  if (!rest) return null;

  // Tenta extrair um número de peso no início do restante (ex.: "76.05", "74,3 kg", "75.9 - nota").
  const weightMatch = rest.match(
    /^(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kg)?(?:\s*[-–—|;:]\s*(.*)|\s+(.*)|$)/i
  );

  let weightKg: number | null = null;
  let notes = '';

  if (weightMatch) {
    const parsedNum = Number(weightMatch[1].replace(',', '.'));
    if (Number.isFinite(parsedNum) && parsedNum >= 25 && parsedNum <= 350) {
      weightKg = round2(parsedNum);
      notes = (weightMatch[2] ?? weightMatch[3] ?? '').trim();
    } else {
      notes = rest;
    }
  } else {
    notes = rest;
  }

  const lowerNotes = notes.toLowerCase();
  let fasting = defaultFasting;
  if (lowerNotes.includes('sem jejum') || lowerNotes.includes('nao jejum') || lowerNotes.includes('não jejum')) {
    fasting = false;
  } else if (lowerNotes.includes('em jejum')) {
    fasting = true;
  }

  return {
    logDate,
    weightKg,
    fasting,
    notes,
  };
}

/**
 * Faz o parse de um bloco de texto multilinha com registros de peso/observações,
 * separando linhas válidas e eventuais linhas ignoradas para feedback claro ao usuário.
 */
export function parseWeightLogsBulkText(
  text: string,
  referenceDate = new Date(),
  defaultFasting = true
): BulkWeightParseResult {
  const parsed: ParsedWeightLogLine[] = [];
  const skippedLines: string[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const item = parseWeightLogLine(trimmed, referenceDate, defaultFasting);
    if (item) parsed.push(item);
    else skippedLines.push(trimmed);
  }

  return { parsed, skippedLines };
}

/**
 * Calcula estatísticas de evolução corporal a partir do histórico ordenado de pesagens:
 * peso mais recente, média móvel dos últimos 7 dias (com pesagem), média dos 7 dias
 * anteriores, variação semanal, variação total e extremos do período.
 */
export function computeWeightStats(entries: WeightLog[]): WeightStats {
  const weighed = entries.filter(
    (e): e is WeightLog & { weightKg: number } => e.weightKg !== null && Number.isFinite(e.weightKg)
  );

  if (weighed.length === 0) {
    return {
      latestWeightKg: null,
      latestDate: entries.length > 0 ? entries[entries.length - 1].logDate : null,
      rollingAvg7d: null,
      prevAvg7d: null,
      weeklyDeltaKg: null,
      totalDeltaKg: null,
      minWeightKg: null,
      maxWeightKg: null,
      totalEntries: entries.length,
      weighedEntries: 0,
    };
  }

  // Consolida para 1 peso por dia (último registro daquele dia) ao calcular médias móveis.
  const latestByDay = new Map<string, number>();
  for (const e of weighed) {
    latestByDay.set(e.logDate, e.weightKg);
  }
  const dailySeries = Array.from(latestByDay.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([logDate, weightKg]) => ({ logDate, weightKg }));

  const first = dailySeries[0];
  const latest = dailySeries[dailySeries.length - 1];

  const latestTs = Date.parse(`${latest.logDate}T00:00:00Z`);
  const dayMs = 24 * 60 * 60 * 1000;

  const last7 = dailySeries.filter((d) => {
    const diffDays = (latestTs - Date.parse(`${d.logDate}T00:00:00Z`)) / dayMs;
    return diffDays >= 0 && diffDays < 7;
  });
  const prev7 = dailySeries.filter((d) => {
    const diffDays = (latestTs - Date.parse(`${d.logDate}T00:00:00Z`)) / dayMs;
    return diffDays >= 7 && diffDays < 14;
  });

  const avg = (arr: Array<{ weightKg: number }>): number | null =>
    arr.length > 0
      ? round2(arr.reduce((sum, item) => sum + item.weightKg, 0) / arr.length)
      : null;

  const rollingAvg7d = avg(last7);
  const prevAvg7d = avg(prev7);
  const weeklyDeltaKg =
    rollingAvg7d !== null && prevAvg7d !== null ? round2(rollingAvg7d - prevAvg7d) : null;
  const totalDeltaKg = dailySeries.length >= 2 ? round2(latest.weightKg - first.weightKg) : null;

  let minWeightKg = weighed[0].weightKg;
  let maxWeightKg = weighed[0].weightKg;
  for (const e of weighed) {
    if (e.weightKg < minWeightKg) minWeightKg = e.weightKg;
    if (e.weightKg > maxWeightKg) maxWeightKg = e.weightKg;
  }

  return {
    latestWeightKg: latest.weightKg,
    latestDate: latest.logDate,
    rollingAvg7d,
    prevAvg7d,
    weeklyDeltaKg,
    totalDeltaKg,
    minWeightKg: round2(minWeightKg),
    maxWeightKg: round2(maxWeightKg),
    totalEntries: entries.length,
    weighedEntries: weighed.length,
  };
}
