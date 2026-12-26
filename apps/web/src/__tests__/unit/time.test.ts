import type { CalendarSettings, Routine, RoutineBlock } from '@meu-espaco/shared';
import { describe, expect, it } from 'vitest';
import {
  computeLocalStats,
  fmtDur,
  fmtTime,
  hexToRgba,
  layoutBlocks,
  parseMin,
  snapMin,
} from '../../lib/time';

describe('Unit (web) — lib/time', () => {
  it('parses, formats, snaps time values and converts hex to rgba', () => {
    expect(parseMin('07:30')).toBe(450);
    expect(parseMin('')).toBe(0);
    expect(fmtTime(450)).toBe('07:30');
    expect(fmtTime(-20)).toBe('00:00');
    expect(fmtTime(2000)).toBe('24:00');
    expect(fmtDur(45)).toBe('45m');
    expect(fmtDur(120)).toBe('2h');
    expect(fmtDur(135)).toBe('2h15');
    expect(snapMin(47, 10)).toBe(50);
    expect(snapMin(44, 15)).toBe(45);
    expect(hexToRgba('#1a73e8', 0.2)).toBe('rgba(26, 115, 232, 0.2)');
    expect(hexToRgba('#0f8', 0.5)).toBe('rgba(0, 255, 136, 0.5)');
  });

  it('computes local routine stats merging overlapping intervals inside wake window', () => {
    const settings: CalendarSettings = {
      startHour: 5,
      endHour: 23,
      wakeTime: '06:00',
      sleepTime: '22:00',
      snapMinutes: 10,
      hourHeight: 62,
    };
    const routine: Routine = {
      id: 'rt_1',
      name: 'Dia de Treino',
      subtitle: '',
      color: '#1a73e8',
      visible: true,
      dayType: 'training',
      defaultDietTemplateId: null,
      blocks: [
        { id: '1', title: 'A', start: '06:00', end: '08:00', categoryId: 'treino', notes: '', optional: false },
        { id: '2', title: 'B', start: '07:00', end: '09:00', categoryId: 'estudo', notes: '', optional: true },
      ],
    };

    const stats = computeLocalStats(routine, settings);
    expect(stats.totalMinutes).toBe(240);
    expect(stats.optionalMinutes).toBe(120);
    // Merged interval 06:00-09:00 = 180min occupied out of 960min awake -> 780min free
    expect(stats.freeMinutes).toBe(780);
    expect(stats.byCategory).toEqual({ treino: 120, estudo: 120 });
  });

  it('lays out overlapping blocks into parallel columns per connected cluster', () => {
    const blocks: RoutineBlock[] = [
      { id: 'b1', title: 'A', start: '08:00', end: '10:00', categoryId: 'c', notes: '', optional: false },
      { id: 'b2', title: 'B', start: '09:00', end: '11:00', categoryId: 'c', notes: '', optional: false },
      { id: 'b3', title: 'C', start: '10:00', end: '11:00', categoryId: 'c', notes: '', optional: false },
      // Independent afternoon block should span full width (colCount = 1)
      { id: 'b4', title: 'D', start: '14:00', end: '15:00', categoryId: 'c', notes: '', optional: false },
    ];

    const positioned = layoutBlocks(blocks);
    const byId = Object.fromEntries(positioned.map((p) => [p.block.id, p]));

    expect(byId.b1.colCount).toBe(2);
    expect(byId.b2.colCount).toBe(2);
    expect(byId.b3.colCount).toBe(2);
    // b3 starts at 10:00 right when b1 ends, so it reuses column 0
    expect(byId.b1.col).toBe(0);
    expect(byId.b2.col).toBe(1);
    expect(byId.b3.col).toBe(0);

    expect(byId.b4.col).toBe(0);
    expect(byId.b4.colCount).toBe(1);
  });
});
