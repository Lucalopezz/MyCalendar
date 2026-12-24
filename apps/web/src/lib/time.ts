import type { CalendarSettings, Routine, RoutineBlock, RoutineStats, WeekDayKey } from '@meu-espaco/shared';

/**
 * Converte uma string "HH:MM" para o total de minutos desde 00:00.
 */
export function parseMin(str: string): number {
  const [h, m] = String(str || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Formata um total de minutos (0–1440) no formato "HH:MM".
 */
export function fmtTime(mins: number): string {
  const c = Math.max(0, Math.min(1440, Math.round(mins)));
  const h = Math.floor(c / 60);
  const m = c % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Formata uma duração em minutos de forma compacta para exibição na UI (ex.: "45m", "2h", "1h30").
 */
export function fmtDur(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

/**
 * Arredonda um horário em minutos para o múltiplo mais próximo do passo da grade (`step`).
 */
export function snapMin(mins: number, step = 10): number {
  return Math.round(mins / step) * step;
}

/**
 * Converte uma cor hexadecimal (#RGB ou #RRGGBB) para `rgba(...)` com a opacidade informada.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#1a73e8').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Retorna a chave do dia da semana atual (`seg`–`dom`) conforme o relógio local do navegador.
 */
export function getTodayKey(): WeekDayKey {
  const map: WeekDayKey[] = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  return map[new Date().getDay()];
}

/**
 * Calcula no cliente as estatísticas de ocupação e tempo livre de uma rotina
 * para feedback instantâneo durante edição, espelhando o cálculo do backend.
 */
export function computeLocalStats(routine: Routine, settings: CalendarSettings): RoutineStats {
  const wakeStart = parseMin(settings.wakeTime || '05:40');
  const sleepTime = parseMin(settings.sleepTime || '22:00');
  const byCategory: Record<string, number> = {};
  let total = 0;
  let optional = 0;
  const intervals: Array<[number, number]> = [];

  for (const blk of routine.blocks) {
    const s = parseMin(blk.start);
    const e = parseMin(blk.end);
    if (e <= s) continue;
    total += e - s;
    if (blk.optional) optional += e - s;
    byCategory[blk.categoryId] = (byCategory[blk.categoryId] || 0) + (e - s);
    const cs = Math.max(s, wakeStart);
    const ce = Math.min(e, sleepTime);
    if (ce > cs) intervals.push([cs, ce]);
  }

  intervals.sort((a, b) => a[0] - b[0]);
  let occ = 0;
  let cs = -1;
  let ce = -1;
  for (const [s, e] of intervals) {
    if (cs === -1) {
      cs = s;
      ce = e;
    } else if (s <= ce) {
      ce = Math.max(ce, e);
    } else {
      occ += ce - cs;
      cs = s;
      ce = e;
    }
  }
  if (cs !== -1) occ += ce - cs;

  const wakeDur = Math.max(0, sleepTime - wakeStart);
  return {
    totalMinutes: total,
    optionalMinutes: optional,
    freeMinutes: Math.max(0, wakeDur - occ),
    wakeMinutes: wakeDur,
    gridMinutes: Math.max(0, (settings.endHour - settings.startHour) * 60),
    byCategory,
  };
}

export interface PositionedBlock {
  block: RoutineBlock;
  start: number;
  end: number;
  col: number;
  colCount: number;
}

/**
 * Organiza blocos sobrepostos em colunas paralelas dentro da grade horária,
 * agrupando-os em clusters conectados para maximizar a largura útil de cada bloco.
 */
export function layoutBlocks(blocks: RoutineBlock[]): PositionedBlock[] {
  const sorted = [...blocks]
    .map((b) => ({ block: b, start: parseMin(b.start), end: parseMin(b.end), col: 0 }))
    .filter((x) => x.end > x.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const clusters: Array<typeof sorted> = [];
  let cluster: typeof sorted = [];
  let clusterEnd = -1;

  for (const item of sorted) {
    if (cluster.length === 0 || item.start < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.end);
    } else {
      clusters.push(cluster);
      cluster = [item];
      clusterEnd = item.end;
    }
  }
  if (cluster.length) clusters.push(cluster);

  const positioned: PositionedBlock[] = [];
  for (const group of clusters) {
    const cols: Array<typeof sorted> = [];
    for (const item of group) {
      let placed = false;
      for (let i = 0; i < cols.length; i++) {
        if (cols[i][cols[i].length - 1].end <= item.start) {
          cols[i].push(item);
          item.col = i;
          placed = true;
          break;
        }
      }
      if (!placed) {
        item.col = cols.length;
        cols.push([item]);
      }
    }
    const totalCols = cols.length;
    for (const item of group) {
      positioned.push({
        block: item.block,
        start: item.start,
        end: item.end,
        col: item.col,
        colCount: totalCols,
      });
    }
  }
  return positioned;
}
