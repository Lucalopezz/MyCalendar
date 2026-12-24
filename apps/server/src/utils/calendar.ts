import type {
  CalendarSettings,
  CalendarState,
  CreateBlockInput,
  Routine,
  RoutineBlock,
  RoutineStats,
} from '@meu-espaco/shared';
import { badRequest } from '../http/errors.js';
import { makeId } from '../http/utils.js';
import { formatDuration, minutesToTime, parseTimeToMinutes } from './time.js';

/**
 * Valida e normaliza um bloco de rotina, garantindo horários no formato "HH:MM"
 * com fim posterior ao início e preenchendo valores padrão para campos opcionais.
 */
export function normalizeBlock(raw: CreateBlockInput): RoutineBlock {
  const start = parseTimeToMinutes(raw.start);
  const end = parseTimeToMinutes(raw.end);
  if (start === null || end === null || end <= start) {
    throw badRequest(
      'Horário inválido: informe start e end válidos (ex: "05:40" e "07:00") com end > start.'
    );
  }
  return {
    id: raw.id || makeId('blk'),
    title: raw.title.trim() || 'Sem título',
    start: minutesToTime(start),
    end: minutesToTime(end),
    categoryId: raw.categoryId || 'pessoal',
    notes: (raw.notes ?? '').trim(),
    optional: Boolean(raw.optional),
  };
}

/**
 * Calcula estatísticas de ocupação de uma rotina (minutos totais, opcionais,
 * livres dentro da janela acordado e distribuição por categoria), mesclando
 * intervalos sobrepostos para evitar dupla contagem no cálculo de tempo livre.
 */
export function computeRoutineStats(routine: Routine, settings: CalendarSettings): RoutineStats {
  const dayStart = (settings.startHour ?? 5) * 60;
  const dayEnd = (settings.endHour ?? 23) * 60;
  const wakeStart = parseTimeToMinutes(settings.wakeTime || '05:40') ?? 340;
  const sleepTime = parseTimeToMinutes(settings.sleepTime || '22:00') ?? 1320;

  const byCategory: Record<string, number> = {};
  let totalScheduled = 0;
  let totalOptional = 0;
  const intervals: Array<[number, number]> = [];

  for (const blk of routine.blocks) {
    const s = parseTimeToMinutes(blk.start);
    const e = parseTimeToMinutes(blk.end);
    if (s === null || e === null || e <= s) continue;
    const dur = e - s;
    totalScheduled += dur;
    if (blk.optional) totalOptional += dur;
    byCategory[blk.categoryId] = (byCategory[blk.categoryId] || 0) + dur;

    const cs = Math.max(s, wakeStart);
    const ce = Math.min(e, sleepTime);
    if (ce > cs) intervals.push([cs, ce]);
  }

  // Mescla intervalos sobrepostos dentro da janela acordado para apurar tempo livre real.
  intervals.sort((a, b) => a[0] - b[0]);
  let occupiedWake = 0;
  let curS = -1;
  let curE = -1;
  for (const [s, e] of intervals) {
    if (curS === -1) {
      curS = s;
      curE = e;
    } else if (s <= curE) {
      curE = Math.max(curE, e);
    } else {
      occupiedWake += curE - curS;
      curS = s;
      curE = e;
    }
  }
  if (curS !== -1) occupiedWake += curE - curS;

  const wakeDuration = Math.max(0, sleepTime - wakeStart);
  const freeMinutes = Math.max(0, wakeDuration - occupiedWake);

  return {
    totalMinutes: totalScheduled,
    optionalMinutes: totalOptional,
    freeMinutes,
    wakeMinutes: wakeDuration,
    gridMinutes: Math.max(0, dayEnd - dayStart),
    byCategory,
  };
}

/**
 * Gera um resumo legível em Markdown com todas as rotinas, blocos ordenados
 * cronologicamente e estatísticas de tempo ocupado e livre.
 */
export function formatCalendarMarkdownSummary(state: CalendarState): string {
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));
  const lines: string[] = [
    '# Cronograma de Rotinas — Meu Espaço',
    `Atualizado em: ${state.updatedAt}`,
    '',
  ];

  for (const r of state.routines) {
    const stats = r.stats ?? computeRoutineStats(r, state.settings);
    lines.push(`## ${r.name}${r.subtitle ? ` — ${r.subtitle}` : ''}`);
    lines.push(`- Visível na comparação: ${r.visible ? 'Sim' : 'Não'}`);
    lines.push(
      `- Ocupado: ${formatDuration(stats.totalMinutes)} | Livre (acordado): ${formatDuration(stats.freeMinutes)}`
    );
    const sorted = [...r.blocks].sort(
      (a, b) => (parseTimeToMinutes(a.start) ?? 0) - (parseTimeToMinutes(b.start) ?? 0)
    );
    for (const b of sorted) {
      const cat = catMap[b.categoryId] || b.categoryId;
      const opt = b.optional ? ' [Opcional]' : '';
      const notes = b.notes ? ` — ${b.notes}` : '';
      lines.push(`  - ${b.start}–${b.end} | **${b.title}** (${cat})${opt}${notes}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
