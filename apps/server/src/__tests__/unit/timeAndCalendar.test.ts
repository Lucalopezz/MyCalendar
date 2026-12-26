import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CalendarSettings, CalendarState, Routine } from '@meu-espaco/shared';
import {
  computeRoutineStats,
  formatCalendarMarkdownSummary,
  normalizeBlock,
} from '../../utils/calendar.js';
import { formatDuration, minutesToTime, parseTimeToMinutes } from '../../utils/time.js';

const DEFAULT_SETTINGS: CalendarSettings = {
  startHour: 5,
  endHour: 23,
  wakeTime: '06:00',
  sleepTime: '22:00',
  snapMinutes: 10,
  hourHeight: 58,
};

describe('Unit — utils/time & utils/calendar', () => {
  it('parses, formats and clamps times and durations', () => {
    assert.equal(parseTimeToMinutes('05:40'), 340);
    assert.equal(parseTimeToMinutes('24:00'), 1440);
    assert.equal(parseTimeToMinutes(90.6), 91);
    assert.equal(parseTimeToMinutes(-15), 0);
    assert.equal(parseTimeToMinutes(2000), 1440);
    assert.equal(parseTimeToMinutes('25:00'), null);
    assert.equal(parseTimeToMinutes('12:60'), null);
    assert.equal(parseTimeToMinutes('invalido'), null);

    assert.equal(minutesToTime(0), '00:00');
    assert.equal(minutesToTime(340), '05:40');
    assert.equal(minutesToTime(1500), '24:00');

    assert.equal(formatDuration(45), '45min');
    assert.equal(formatDuration(120), '2h');
    assert.equal(formatDuration(95), '1h35');
  });

  it('normalizes valid blocks and rejects blocks with end <= start', () => {
    const blk = normalizeBlock({
      title: '  Treino Upper  ',
      start: '7:00',
      end: '08:15',
      notes: '  Foco costas  ',
      optional: true,
    });
    assert.equal(blk.title, 'Treino Upper');
    assert.equal(blk.start, '07:00');
    assert.equal(blk.end, '08:15');
    assert.equal(blk.categoryId, 'pessoal');
    assert.equal(blk.notes, 'Foco costas');
    assert.equal(blk.optional, true);
    assert.ok(blk.id.startsWith('blk_'));

    assert.throws(
      () => normalizeBlock({ title: 'Invertido', start: '10:00', end: '09:00' }),
      /Horário inválido/
    );
    assert.throws(
      () => normalizeBlock({ title: 'Zero', start: '10:00', end: '10:00' }),
      /Horário inválido/
    );
  });

  it('merges overlapping blocks and clips wake window when computing routine stats', () => {
    const routine: Routine = {
      id: 'rt_1',
      name: 'Dia de Treino',
      subtitle: 'Exemplo',
      color: '#1a73e8',
      visible: true,
      dayType: 'training',
      defaultDietTemplateId: null,
      blocks: [
        // 05:00–07:00 (1h fora da janela acordado 06:00–22:00, 1h dentro)
        { id: 'b1', title: 'Manhã', start: '05:00', end: '07:00', categoryId: 'pessoal', notes: '', optional: false },
        // 06:30–08:00 (sobrepõe 30min com b1 -> união dentro do wake é 06:00–08:00 = 120min)
        { id: 'b2', title: 'Treino', start: '06:30', end: '08:00', categoryId: 'treino', notes: '', optional: false },
        // 19:00–20:00 (60min opcional)
        { id: 'b3', title: 'Leitura', start: '19:00', end: '20:00', categoryId: 'estudo', notes: '', optional: true },
      ],
    };

    const stats = computeRoutineStats(routine, DEFAULT_SETTINGS);
    // Wake window = 06:00 -> 22:00 = 960 min
    assert.equal(stats.wakeMinutes, 960);
    // Total scheduled raw = 120 + 90 + 60 = 270 min
    assert.equal(stats.totalMinutes, 270);
    assert.equal(stats.optionalMinutes, 60);
    // Occupied inside wake = 120 (06:00-08:00 merged) + 60 (19:00-20:00) = 180 min -> free = 780 min
    assert.equal(stats.freeMinutes, 780);
    assert.deepEqual(stats.byCategory, { pessoal: 120, treino: 90, estudo: 60 });
  });

  it('formats calendar markdown summary sorting blocks chronologically', () => {
    const state: CalendarState = {
      version: 2,
      updatedAt: '2026-12-26T08:00:00.000Z',
      settings: DEFAULT_SETTINGS,
      categories: [{ id: 'treino', name: 'Treino', color: '#0b8043' }],
      taskBank: [],
      weekPlan: {},
      routines: [
        {
          id: 'rt_1',
          name: 'Dia Base',
          subtitle: 'Sub',
          color: '#1a73e8',
          visible: true,
          dayType: 'training',
          defaultDietTemplateId: null,
          blocks: [
            { id: 'b2', title: 'Tarde', start: '15:00', end: '16:00', categoryId: 'treino', notes: '', optional: true },
            { id: 'b1', title: 'Manhã', start: '07:00', end: '08:00', categoryId: 'treino', notes: 'Foco', optional: false },
          ],
        },
      ],
    };

    const md = formatCalendarMarkdownSummary(state);
    assert.ok(md.includes('# Cronograma de Rotinas — Meu Espaço'));
    assert.ok(md.includes('## Dia Base — Sub'));
    assert.ok(md.indexOf('07:00–08:00') < md.indexOf('15:00–16:00'));
    assert.ok(md.includes('[Opcional]'));
  });
});
