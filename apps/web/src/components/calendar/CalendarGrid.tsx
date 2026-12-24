import {
  WEEK_DAYS,
  type CalendarState,
  type Routine,
  type RoutineBlock,
  type UnifiedWeekOverview,
  type WeekDayKey,
} from '@meu-espaco/shared';
import { Columns2, Copy, Dumbbell, Layers, Plus, Utensils } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  computeLocalStats,
  fmtDur,
  fmtTime,
  getTodayKey,
  hexToRgba,
  layoutBlocks,
  parseMin,
  snapMin,
} from '../../lib/time';

export type CalendarSubView = 'compare' | 'week' | 'summary';

export interface ActiveColumn {
  colKey: string;
  weekDay: (typeof WEEK_DAYS)[number] | null;
  routine: Routine;
}

export interface OpenBlockModalOptions {
  routineId: string;
  block?: RoutineBlock | null;
  start?: string;
  end?: string;
}

export interface MoveOrResizeBlockOptions {
  sourceRoutineId: string;
  targetRoutineId: string;
  block: RoutineBlock;
  newStart: string;
  newEnd: string;
  isCopy: boolean;
}

interface CalendarGridProps {
  state: CalendarState;
  subView: 'compare' | 'week';
  isDark: boolean;
  weekIntegration: UnifiedWeekOverview | null;
  dragOverDayKey: WeekDayKey | null;
  dragRoutinePreview: Routine | null;
  onSelectWeekRoutine: (dayKey: WeekDayKey, routineId: string) => void;
  onStartTemplateDrag: (e: React.PointerEvent, routine: Routine, clickAppliesToday: boolean) => void;
  onOpenBlockModal: (opts: OpenBlockModalOptions) => void;
  onMoveOrResizeBlock: (opts: MoveOrResizeBlockOptions) => void;
  onDuplicateRoutine: (routineId: string) => void;
  onOpenUnifiedDay: (dayKey: WeekDayKey) => void;
}

export function CalendarGrid({
  state,
  subView,
  isDark,
  weekIntegration,
  dragOverDayKey,
  dragRoutinePreview,
  onSelectWeekRoutine,
  onStartTemplateDrag,
  onOpenBlockModal,
  onMoveOrResizeBlock,
  onDuplicateRoutine,
  onOpenUnifiedDay,
}: CalendarGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasScrolledRef = useRef(false);
  const todayKey = getTodayKey();

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [mobileMultiCol, setMobileMultiCol] = useState(false);
  const [mobileDayKey, setMobileDayKey] = useState<WeekDayKey>(todayKey);
  const [mobileRoutineId, setMobileRoutineId] = useState<string>('');

  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  const [dragGhost, setDragGhost] = useState<{
    colKey: string;
    startMin: number;
    endMin: number;
    title: string;
    isCopy: boolean;
    draggingBlockId: string;
  } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const startH = state.settings.startHour ?? 5;
  const endH = state.settings.endHour ?? 23;
  const totalHours = Math.max(1, endH - startH);
  const hourH = state.settings.hourHeight || 62;
  const step = state.settings.snapMinutes || 10;
  const wakeMin = parseMin(state.settings.wakeTime || '05:40');
  const sleepMin = parseMin(state.settings.sleepTime || '22:00');
  const todayMeta = WEEK_DAYS.find((d) => d.key === todayKey);
  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const routineMap = new Map(state.routines.map((r) => [r.id, r]));
  const integrationMap = new Map((weekIntegration?.days ?? []).map((d) => [d.dayKey, d]));

  const visibleRoutines = state.routines.filter((r) => r.visible);
  const compareList = visibleRoutines.length ? visibleRoutines : state.routines.slice(0, 1);

  useEffect(() => {
    if (!compareList.some((r) => r.id === mobileRoutineId) && compareList[0]) {
      setMobileRoutineId(compareList[0].id);
    }
  }, [compareList, mobileRoutineId]);

  useEffect(() => {
    if (hasScrolledRef.current || !scrollRef.current) return;
    hasScrolledRef.current = true;
    const wakePx = Math.max(0, ((wakeMin - 30 - startH * 60) / 60) * hourH);
    scrollRef.current.scrollTop = wakePx;
  }, [wakeMin, startH, hourH]);

  const allCols: ActiveColumn[] =
    subView === 'week'
      ? WEEK_DAYS.flatMap((d) => {
          const rtId = state.weekPlan?.[d.key] || state.routines[0]?.id;
          const rt = routineMap.get(rtId) || state.routines[0];
          return rt ? [{ colKey: `week_${d.key}`, weekDay: d, routine: rt }] : [];
        })
      : compareList.map((rt) => ({ colKey: rt.id, weekDay: null, routine: rt }));

  const singleColMobile = isMobile && !mobileMultiCol;
  const cols: ActiveColumn[] = singleColMobile
    ? subView === 'week'
      ? allCols.filter((c) => c.weekDay?.key === mobileDayKey).slice(0, 1)
      : allCols.filter((c) => c.routine.id === mobileRoutineId).slice(0, 1)
    : allCols;

  const findColumnElAtPoint = (clientX: number, clientY: number): HTMLElement | null => {
    const els = document.querySelectorAll<HTMLElement>('.js-routine-col');
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top - 40 &&
        clientY <= rect.bottom + 40
      ) {
        return el;
      }
    }
    return null;
  };

  const handleBlockPointerDown = (
    e: React.PointerEvent,
    col: ActiveColumn,
    block: RoutineBlock,
    resizeEdge: 'top' | 'bottom' | null
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();

    if (e.pointerType === 'touch' && !resizeEdge) {
      let moved = false;
      const sx = e.clientX;
      const sy = e.clientY;
      const onMove = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) moved = true;
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!moved) onOpenBlockModal({ routineId: col.routine.id, block });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origStart = parseMin(block.start);
    const origEnd = parseMin(block.end);
    const duration = origEnd - origStart;
    const minGrid = startH * 60;
    const maxGrid = endH * 60;

    let started = false;
    let targetColKey = col.colKey;
    let targetRoutineId = col.routine.id;
    let previewStart = origStart;
    let previewEnd = origEnd;
    let isCopy = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!started && Math.hypot(dx, dy) < 5) return;
      if (!started) {
        started = true;
        document.body.style.userSelect = 'none';
      }

      isCopy = ev.altKey && !resizeEdge;
      const deltaMin = (dy / hourH) * 60;

      if (resizeEdge === 'bottom') {
        previewStart = origStart;
        previewEnd = Math.min(maxGrid, Math.max(origStart + step, snapMin(origEnd + deltaMin, step)));
      } else if (resizeEdge === 'top') {
        previewEnd = origEnd;
        previewStart = Math.max(minGrid, Math.min(origEnd - step, snapMin(origStart + deltaMin, step)));
      } else {
        const hoverCol = findColumnElAtPoint(ev.clientX, ev.clientY);
        if (hoverCol) {
          targetColKey = hoverCol.dataset.colKey || col.colKey;
          targetRoutineId = hoverCol.dataset.routineId || col.routine.id;
        }
        let ns = snapMin(origStart + deltaMin, step);
        ns = Math.max(minGrid, Math.min(maxGrid - duration, ns));
        previewStart = ns;
        previewEnd = ns + duration;
      }

      setDragGhost({
        colKey: targetColKey,
        startMin: previewStart,
        endMin: previewEnd,
        title: block.title,
        isCopy,
        draggingBlockId: block.id,
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      setDragGhost(null);

      if (!started) {
        onOpenBlockModal({ routineId: col.routine.id, block });
        return;
      }

      const changed =
        previewStart !== origStart ||
        previewEnd !== origEnd ||
        targetRoutineId !== col.routine.id ||
        isCopy;

      if (changed) {
        onMoveOrResizeBlock({
          sourceRoutineId: col.routine.id,
          targetRoutineId,
          block,
          newStart: fmtTime(previewStart),
          newEnd: fmtTime(previewEnd),
          isCopy,
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleEmptyColClick = (e: React.MouseEvent<HTMLDivElement>, routineId: string) => {
    if ((e.target as HTMLElement).closest('.cal-event-block')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const clickedMin = snapMin(startH * 60 + (y / hourH) * 60, step);
    const endMin = Math.min(endH * 60, clickedMin + 60);
    if (endMin > clickedMin) {
      onOpenBlockModal({
        routineId,
        start: fmtTime(clickedMin),
        end: fmtTime(endMin),
      });
    }
  };

  const hours = Array.from({ length: totalHours }, (_, i) => startH + i);
  const minColWidth = singleColMobile ? 0 : subView === 'week' ? 205 : 260;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Mobile Day / Template Focus Selector */}
      {isMobile && (
        <div className="no-print flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2.5">
          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto">
            {subView === 'week'
              ? WEEK_DAYS.map((d) => {
                  const selected = !mobileMultiCol && mobileDayKey === d.key;
                  const isToday = d.key === todayKey;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => {
                        setMobileMultiCol(false);
                        setMobileDayKey(d.key);
                      }}
                      className={`relative flex h-10 min-w-[52px] flex-col items-center justify-center rounded-xl border px-2 text-xs font-semibold transition cursor-pointer ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-xs'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]'
                      }`}
                    >
                      <span>{d.short}</span>
                      {isToday && (
                        <span
                          className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                            selected ? 'bg-white' : 'bg-[var(--primary)]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })
              : compareList.map((rt) => {
                  const selected = !mobileMultiCol && mobileRoutineId === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => {
                        setMobileMultiCol(false);
                        setMobileRoutineId(rt.id);
                      }}
                      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition cursor-pointer ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-xs'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: selected ? '#fff' : rt.color || '#1a73e8' }}
                      />
                      <span>{rt.name}</span>
                    </button>
                  );
                })}
          </div>

          <button
            type="button"
            onClick={() => setMobileMultiCol((v) => !v)}
            title="Alternar entre 1 coluna e comparação lado a lado"
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
              mobileMultiCol
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]'
            }`}
          >
            <Columns2 className="h-4 w-4" />
            <span>{mobileMultiCol ? '1 dia' : 'Comparar'}</span>
          </button>
        </div>
      )}

      {/* Desktop Week draggable template tray */}
      {subView === 'week' && !isMobile && (
        <div className="no-print flex flex-wrap items-center gap-2.5 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Templates (arraste para um dia ou clique para aplicar em {todayMeta?.label || 'Hoje'}):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {state.routines.map((rt) => (
              <button
                key={rt.id}
                type="button"
                onPointerDown={(e) => onStartTemplateDrag(e, rt, true)}
                title={`Arraste para qualquer dia ou clique para aplicar em ${todayMeta?.label || 'Hoje'}`}
                className="inline-flex min-h-[34px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text)] shadow-2xs transition hover:border-[var(--primary)] hover:bg-[var(--bg-hover)] cursor-grab active:cursor-grabbing"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: rt.color || '#1a73e8' }}
                />
                <span>{rt.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable grid container */}
      <div ref={scrollRef} className="print-cal-scroll flex-1 overflow-auto bg-[var(--bg-elevated)]">
        {/* Sticky columns header */}
        <div
          className="sticky top-0 z-20 flex border-b border-[var(--border)] bg-[var(--bg-subtle)]"
          style={
            singleColMobile
              ? undefined
              : { minWidth: `calc(var(--gutter-w) + ${cols.length * minColWidth}px)` }
          }
        >
          <div
            className="flex shrink-0 items-end justify-center border-r border-[var(--border)] pb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]"
            style={{ width: 'var(--gutter-w)' }}
          >
            Hora
          </div>

          {cols.map((col) => {
            const rt = col.routine;
            const stats = computeLocalStats(rt, state.settings);
            const isToday = col.weekDay?.key === todayKey;
            const isHoverTpl = col.weekDay && dragOverDayKey === col.weekDay.key;
            const dayInt = col.weekDay ? integrationMap.get(col.weekDay.key) : null;
            const segs = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);

            return (
              <div
                key={col.colKey}
                data-week-day={col.weekDay?.key}
                className={`js-week-drop-zone flex flex-1 flex-col gap-2 border-r border-[var(--border)] px-3 py-3 transition ${
                  isToday ? 'bg-[var(--primary-soft)]/45' : ''
                } ${isHoverTpl ? 'ring-2 ring-inset ring-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}
                style={{
                  minWidth: singleColMobile ? 0 : minColWidth,
                  borderTop: `4px solid ${rt.color || '#1a73e8'}`,
                }}
              >
                {col.weekDay ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[var(--text)]">
                          {col.weekDay.label}
                        </span>
                        {isToday && (
                          <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                            HOJE
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenUnifiedDay(col.weekDay!.key)}
                        title="Abrir visão unificada do dia (Rotina + Treino + Dieta)"
                        className="no-print inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Resumo do dia</span>
                      </button>
                    </div>

                    <select
                      value={rt.id}
                      onChange={(e) => onSelectWeekRoutine(col.weekDay!.key, e.target.value)}
                      className="no-print min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-sm font-medium text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                    >
                      {state.routines.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <div className="print-only text-[10px] font-semibold">{rt.name}</div>

                    {/* Integrated Workout & Diet quick pills */}
                    {dayInt && (
                      <div className="no-print flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenUnifiedDay(col.weekDay!.key)}
                          className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                            dayInt.workoutSessionName
                              ? 'bg-[var(--success-soft)] text-[var(--success)]'
                              : 'bg-[var(--bg-hover)] text-[var(--text-muted)]'
                          }`}
                          title={dayInt.workoutSessionName || 'Sem treino vinculado'}
                        >
                          <Dumbbell className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{dayInt.workoutSessionName || 'Descanso'}</span>
                        </button>
                        {dayInt.dietTemplateName && (
                          <button
                            type="button"
                            onClick={() => onOpenUnifiedDay(col.weekDay!.key)}
                            className="inline-flex max-w-full items-center gap-1.5 truncate rounded-lg bg-[var(--warn-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--warn)] cursor-pointer"
                            title={`${dayInt.dietTemplateName} (${dayInt.dietKcal} kcal)`}
                          >
                            <Utensils className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{dayInt.dietKcal} kcal</span>
                          </button>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[var(--text)]" title={rt.name}>
                        {rt.name}
                      </h3>
                      <p
                        className="truncate text-xs text-[var(--text-secondary)]"
                        title={rt.subtitle}
                      >
                        {rt.subtitle || '\u00A0'}
                      </p>
                    </div>
                    <div className="no-print flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenBlockModal({ routineId: rt.id, start: '08:00', end: '09:00' })
                        }
                        title="Adicionar bloco"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateRoutine(rt.id)}
                        title="Duplicar rotina para comparar"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Stacked mini bar */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--border-light)]">
                  {segs.map(([catId, mins]) => {
                    const cat = catMap.get(catId) ?? { id: catId, name: catId, color: '#1a73e8' };
                    const pct =
                      stats.wakeMinutes > 0 ? Math.min(100, (mins / stats.wakeMinutes) * 100) : 0;
                    return (
                      <div
                        key={catId}
                        style={{ width: `${pct.toFixed(1)}%`, background: cat.color }}
                        title={`${cat.name}: ${fmtDur(mins)}`}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                  <span>
                    Ocupado: <strong className="text-[var(--text)]">{fmtDur(stats.totalMinutes)}</strong>
                  </span>
                  <span>
                    Livre: <strong className="text-[var(--success)]">{fmtDur(stats.freeMinutes)}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Grid Body */}
        <div
          className="relative flex"
          style={
            singleColMobile
              ? undefined
              : { minWidth: `calc(var(--gutter-w) + ${cols.length * minColWidth}px)` }
          }
        >
          {/* Time Gutter */}
          <div
            className="shrink-0 border-r border-[var(--border)] bg-[var(--bg-subtle)]/50"
            style={{ width: 'var(--gutter-w)', height: `calc(${totalHours} * var(--hour-h))` }}
          >
            {hours.map((h) => (
              <div key={h} className="cal-time-label">
                <span>{String(h).padStart(2, '0')}:00</span>
              </div>
            ))}
          </div>

          {/* Columns */}
          {cols.map((col) => {
            const rt = col.routine;
            const laidOut = layoutBlocks(rt.blocks);
            const isHoverTpl = col.weekDay && dragOverDayKey === col.weekDay.key;

            return (
              <div
                key={col.colKey}
                data-routine-id={rt.id}
                data-col-key={col.colKey}
                data-week-day={col.weekDay?.key}
                onClick={(e) => handleEmptyColClick(e, rt.id)}
                className={`js-routine-col js-week-drop-zone relative flex-1 border-r border-[var(--border)] ${
                  isHoverTpl ? 'bg-[var(--primary-soft)]/50' : ''
                }`}
                style={{
                  minWidth: singleColMobile ? 0 : minColWidth,
                  height: `calc(${totalHours} * var(--hour-h))`,
                }}
              >
                {hours.map((h) => (
                  <div key={h} className="cal-hour-slot" />
                ))}

                {/* Wake / Sleep boundary markers */}
                {wakeMin >= startH * 60 && wakeMin <= endH * 60 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-[2] border-t border-dashed border-[var(--text-muted)]/50"
                    style={{ top: `calc(${(wakeMin - startH * 60) / 60} * var(--hour-h))` }}
                  >
                    <span className="ml-1.5 rounded bg-[var(--bg-elevated)]/90 px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                      Acordar {fmtTime(wakeMin)}
                    </span>
                  </div>
                )}
                {sleepMin >= startH * 60 && sleepMin <= endH * 60 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-[2] border-t border-dashed border-[var(--text-muted)]/50"
                    style={{ top: `calc(${(sleepMin - startH * 60) / 60} * var(--hour-h))` }}
                  >
                    <span className="ml-1.5 rounded bg-[var(--bg-elevated)]/90 px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                      Dormir {fmtTime(sleepMin)}
                    </span>
                  </div>
                )}

                {/* Current time red line */}
                {nowMin >= startH * 60 && nowMin <= endH * 60 && (
                  <div
                    className="cal-now-line pointer-events-none absolute inset-x-0 z-20 flex items-center"
                    style={{ top: `calc(${(nowMin - startH * 60) / 60} * var(--hour-h))` }}
                  >
                    <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-[var(--danger)]" />
                    <div className="h-[2px] flex-1 bg-[var(--danger)]" />
                  </div>
                )}

                {/* Event blocks */}
                {laidOut.map((item) => {
                  const blk = item.block;
                  const cat = catMap.get(blk.categoryId) ?? {
                    id: blk.categoryId,
                    name: 'Pessoal',
                    color: '#1a73e8',
                  };
                  const clampedStart = Math.max(item.start, startH * 60);
                  const clampedEnd = Math.min(item.end, endH * 60);
                  if (clampedEnd <= clampedStart) return null;

                  const startHrs = (clampedStart - startH * 60) / 60;
                  const durHrs = (clampedEnd - clampedStart) / 60;
                  const heightPx = Math.max(22, durHrs * hourH - 2);
                  const dur = item.end - item.start;
                  const widthPct = 100 / item.colCount;
                  const leftPct = item.col * widthPct;
                  const isDragging = dragGhost?.draggingBlockId === blk.id;

                  return (
                    <div
                      key={blk.id}
                      onPointerDown={(e) => handleBlockPointerDown(e, col, blk, null)}
                      className={`cal-event-block ${blk.optional ? 'is-optional' : ''} ${
                        isDragging ? 'is-dragging' : ''
                      }`}
                      style={
                        {
                          top: `calc(${startHrs} * var(--hour-h) + 1px)`,
                          height: `max(22px, calc(${durHrs} * var(--hour-h) - 2px))`,
                          left: `calc(${leftPct}% + 4px)`,
                          width: `calc(${widthPct}% - 8px)`,
                          '--blk-accent': cat.color,
                          '--blk-bg': hexToRgba(cat.color, isDark ? 0.26 : 0.14),
                          '--blk-border': hexToRgba(cat.color, isDark ? 0.48 : 0.32),
                          '--blk-text': isDark ? '#f1f4f9' : '#161d26',
                        } as React.CSSProperties
                      }
                    >
                      <div
                        className="cal-resize-handle top"
                        onPointerDown={(e) => handleBlockPointerDown(e, col, blk, 'top')}
                      />
                      <div className="truncate text-[13px] font-semibold leading-snug">
                        {blk.title}
                      </div>
                      {heightPx >= 32 && (
                        <div className="truncate text-[11.5px] opacity-80 tabular-nums">
                          {blk.start}–{blk.end}
                          {heightPx >= 42 ? ` (${fmtDur(dur)})` : ''}
                        </div>
                      )}
                      {heightPx >= 58 && blk.optional && (
                        <span className="mt-0.5 inline-block rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                          Opcional
                        </span>
                      )}
                      {heightPx >= 76 && blk.notes && (
                        <div className="mt-1 line-clamp-2 text-[11.5px] opacity-75">{blk.notes}</div>
                      )}
                      <div
                        className="cal-resize-handle bottom"
                        onPointerDown={(e) => handleBlockPointerDown(e, col, blk, 'bottom')}
                      />
                    </div>
                  );
                })}

                {/* Drag Ghost */}
                {dragGhost && dragGhost.colKey === col.colKey && (
                  <div
                    className="cal-drag-ghost"
                    style={{
                      top: `calc(${(dragGhost.startMin - startH * 60) / 60} * var(--hour-h) + 1px)`,
                      height: `max(24px, calc(${(dragGhost.endMin - dragGhost.startMin) / 60} * var(--hour-h) - 2px))`,
                    }}
                  >
                    <span className="truncate text-xs font-bold">
                      {dragGhost.isCopy ? '+ Copiar: ' : ''}
                      {dragGhost.title}
                    </span>
                    <span className="text-[11px] tabular-nums">
                      {fmtTime(dragGhost.startMin)} – {fmtTime(dragGhost.endMin)} (
                      {fmtDur(dragGhost.endMin - dragGhost.startMin)})
                    </span>
                  </div>
                )}

                {/* Template drop banner */}
                {isHoverTpl && dragRoutinePreview && col.weekDay && (
                  <div className="pointer-events-none sticky top-16 z-30 mx-2 rounded-xl border-2 border-[var(--primary)] bg-[var(--bg-elevated)]/95 p-3 text-center text-sm font-semibold text-[var(--primary)] shadow-lg">
                    Soltar para aplicar "{dragRoutinePreview.name}" em {col.weekDay.label}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
