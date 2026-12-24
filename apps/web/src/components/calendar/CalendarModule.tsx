import {
  WEEK_DAYS,
  type CalendarState,
  type DayType,
  type DietTemplate,
  type Routine,
  type RoutineBlock,
  type TaskBankItem,
  type UnifiedWeekOverview,
  type WeekDayKey,
} from '@meu-espaco/shared';
import {
  Copy,
  GripVertical,
  PanelLeft,
  Pencil,
  Plus,
  Printer,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  calendarApi,
  dietApi,
  integrationApi,
  workoutsApi,
  type WorkoutPlanWithVolume,
} from '../../lib/api';
import { computeLocalStats, fmtDur, fmtTime, getTodayKey, snapMin } from '../../lib/time';
import { useToast } from '../ui/Toast';
import { BlockModal, type BlockModalInitial } from './BlockModal';
import { CalendarGrid, type CalendarSubView } from './CalendarGrid';
import { DayUnifiedDrawer } from './DayUnifiedDrawer';
import { RoutineModal } from './RoutineModal';
import { SummaryView } from './SummaryView';
import { TaskModal } from './TaskModal';

interface CalendarModuleProps {
  isDark: boolean;
  syncTick: number;
}

export function CalendarModule({ isDark, syncTick }: CalendarModuleProps) {
  const { toast } = useToast();
  const [state, setState] = useState<CalendarState | null>(null);
  const [subView, setSubView] = useState<CalendarSubView>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'week' : 'compare'
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);

  const [blockModal, setBlockModal] = useState<BlockModalInitial | null>(null);
  const [routineModal, setRoutineModal] = useState<{ open: boolean; routine: Routine | null }>({
    open: false,
    routine: null,
  });
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [unifiedDayKey, setUnifiedDayKey] = useState<WeekDayKey | null>(null);

  const [weekIntegration, setWeekIntegration] = useState<UnifiedWeekOverview | null>(null);
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlanWithVolume[]>([]);
  const [dietTemplates, setDietTemplates] = useState<DietTemplate[]>([]);

  const [floatingPill, setFloatingPill] = useState<{
    x: number;
    y: number;
    label: string;
    color?: string;
  } | null>(null);
  const [dragOverDayKey, setDragOverDayKey] = useState<WeekDayKey | null>(null);
  const [dragRoutinePreview, setDragRoutinePreview] = useState<Routine | null>(null);

  const lastLocalSaveAtRef = useRef(0);
  const stateRef = useRef<CalendarState | null>(null);
  stateRef.current = state;

  const loadAll = useCallback(async () => {
    try {
      const [cal, weekInt, plans, diets] = await Promise.all([
        calendarApi.getState(),
        integrationApi.getWeekOverview(),
        workoutsApi.listPlans(),
        dietApi.listTemplates(),
      ]);
      setState(cal);
      setWeekIntegration(weekInt);
      setWorkoutPlans(plans);
      setDietTemplates(diets);
      document.documentElement.style.setProperty('--hour-h', `${cal.settings.hourHeight || 62}px`);
    } catch (err) {
      toast(`Erro ao carregar calendário: ${(err as Error).message}`, 'error');
    }
  }, [toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (syncTick === 0) return;
    if (Date.now() - lastLocalSaveAtRef.current < 900) return;
    void loadAll();
  }, [syncTick, loadAll]);

  const commitState = useCallback(
    async (next: CalendarState, toastMsg?: string, pushUndo = true) => {
      if (pushUndo && stateRef.current) {
        const snapshot = JSON.stringify(stateRef.current);
        setUndoStack((prev) => [...prev.slice(-29), snapshot]);
      }
      setState(next);
      document.documentElement.style.setProperty('--hour-h', `${next.settings.hourHeight || 62}px`);
      lastLocalSaveAtRef.current = Date.now();
      try {
        await calendarApi.putState({
          version: next.version || 2,
          settings: next.settings,
          categories: next.categories,
          routines: next.routines.map(({ stats: _stats, ...rest }) => rest),
          taskBank: next.taskBank,
          weekPlan: next.weekPlan,
        });
        const weekInt = await integrationApi.getWeekOverview();
        setWeekIntegration(weekInt);
        if (toastMsg) toast(toastMsg);
      } catch (err) {
        toast(`Erro ao salvar: ${(err as Error).message}`, 'error');
      }
    },
    [toast]
  );

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    const parsed = JSON.parse(prevSnapshot) as CalendarState;
    await commitState(parsed, 'Alteração desfeita', false);
  }, [undoStack, commitState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'z' &&
        !target?.matches('input, textarea, select')
      ) {
        e.preventDefault();
        void handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo]);

  const handleToggleRoutineVisible = (rtId: string, visible: boolean) => {
    if (!state) return;
    const nextRoutines = state.routines.map((r) => (r.id === rtId ? { ...r, visible } : r));
    if (nextRoutines.every((r) => !r.visible)) {
      toast('Pelo menos um template precisa ficar visível.');
      return;
    }
    void commitState({ ...state, routines: nextRoutines });
  };

  const handleDuplicateRoutine = (rtId: string) => {
    if (!state) return;
    const orig = state.routines.find((r) => r.id === rtId);
    if (!orig) return;
    const copy: Routine = {
      ...orig,
      id: `rt_${Math.random().toString(36).slice(2, 10)}`,
      name: `${orig.name} (Cópia)`,
      visible: true,
      blocks: orig.blocks.map((b) => ({
        ...b,
        id: `blk_${Math.random().toString(36).slice(2, 10)}`,
      })),
    };
    const idx = state.routines.findIndex((r) => r.id === rtId);
    const nextRoutines = [...state.routines];
    nextRoutines.splice(idx + 1, 0, copy);
    void commitState({ ...state, routines: nextRoutines }, `Template "${copy.name}" duplicado`);
  };

  const handleSaveRoutine = (data: {
    id?: string;
    name: string;
    subtitle: string;
    color: string;
    dayType: DayType;
    defaultDietTemplateId: string | null;
    cloneFromId?: string;
  }) => {
    if (!state) return;
    let nextRoutines: Routine[];
    if (data.id) {
      nextRoutines = state.routines.map((r) =>
        r.id === data.id
          ? {
              ...r,
              name: data.name,
              subtitle: data.subtitle,
              color: data.color,
              dayType: data.dayType,
              defaultDietTemplateId: data.defaultDietTemplateId,
            }
          : r
      );
    } else {
      const src = data.cloneFromId
        ? state.routines.find((r) => r.id === data.cloneFromId)
        : undefined;
      const created: Routine = {
        id: `rt_${Math.random().toString(36).slice(2, 10)}`,
        name: data.name,
        subtitle: data.subtitle,
        color: data.color,
        visible: true,
        dayType: data.dayType,
        defaultDietTemplateId: data.defaultDietTemplateId,
        blocks: src
          ? src.blocks.map((b) => ({
              ...b,
              id: `blk_${Math.random().toString(36).slice(2, 10)}`,
            }))
          : [],
      };
      nextRoutines = [...state.routines, created];
    }
    setRoutineModal({ open: false, routine: null });
    void commitState(
      { ...state, routines: nextRoutines },
      data.id ? 'Template atualizado' : 'Novo template criado'
    );
  };

  const handleDeleteRoutine = (id: string) => {
    if (!state || state.routines.length <= 1) return;
    const nextRoutines = state.routines.filter((r) => r.id !== id);
    if (nextRoutines.every((r) => !r.visible)) {
      nextRoutines[0] = { ...nextRoutines[0], visible: true };
    }
    const fallbackId = nextRoutines[0].id;
    const nextWeek = { ...state.weekPlan };
    for (const day of Object.keys(nextWeek)) {
      if (nextWeek[day] === id) nextWeek[day] = fallbackId;
    }
    setRoutineModal({ open: false, routine: null });
    void commitState(
      { ...state, routines: nextRoutines, weekPlan: nextWeek },
      'Template excluído'
    );
  };

  const handleSaveBlock = (data: {
    blockId?: string;
    origRoutineId: string;
    targetRoutineId: string;
    title: string;
    start: string;
    end: string;
    categoryId: string;
    notes: string;
    optional: boolean;
  }) => {
    if (!state) return;
    const newBlock: RoutineBlock = {
      id: data.blockId || `blk_${Math.random().toString(36).slice(2, 10)}`,
      title: data.title,
      start: data.start,
      end: data.end,
      categoryId: data.categoryId,
      notes: data.notes,
      optional: data.optional,
    };

    const nextRoutines = state.routines.map((rt) => {
      let blocks = rt.blocks;
      if (data.blockId && rt.id === data.origRoutineId) {
        blocks = blocks.filter((b) => b.id !== data.blockId);
      }
      if (rt.id === data.targetRoutineId) {
        blocks = [...blocks, newBlock];
      }
      return { ...rt, blocks };
    });

    setBlockModal(null);
    void commitState(
      { ...state, routines: nextRoutines },
      data.blockId ? 'Bloco atualizado' : 'Bloco adicionado'
    );
  };

  const handleDeleteBlock = (routineId: string, blockId: string) => {
    if (!state) return;
    const nextRoutines = state.routines.map((rt) =>
      rt.id === routineId ? { ...rt, blocks: rt.blocks.filter((b) => b.id !== blockId) } : rt
    );
    setBlockModal(null);
    void commitState({ ...state, routines: nextRoutines }, 'Bloco excluído');
  };

  const handleCopyBlockToAll = (data: {
    origRoutineId: string;
    title: string;
    start: string;
    end: string;
    categoryId: string;
    notes: string;
    optional: boolean;
  }) => {
    if (!state) return;
    let count = 0;
    const nextRoutines = state.routines.map((rt) => {
      if (!rt.visible || rt.id === data.origRoutineId) return rt;
      count++;
      return {
        ...rt,
        blocks: [
          ...rt.blocks,
          {
            id: `blk_${Math.random().toString(36).slice(2, 10)}`,
            title: data.title,
            start: data.start,
            end: data.end,
            categoryId: data.categoryId,
            notes: data.notes,
            optional: data.optional,
          },
        ],
      };
    });
    setBlockModal(null);
    void commitState(
      { ...state, routines: nextRoutines },
      count > 0 ? `Copiado para ${count} rotina(s)` : 'Nenhuma outra rotina visível'
    );
  };

  const handleMoveOrResizeBlock = (opts: {
    sourceRoutineId: string;
    targetRoutineId: string;
    block: RoutineBlock;
    newStart: string;
    newEnd: string;
    isCopy: boolean;
  }) => {
    if (!state) return;
    const dst = state.routines.find((r) => r.id === opts.targetRoutineId);
    const nextRoutines = state.routines.map((rt) => {
      if (opts.isCopy) {
        if (rt.id !== opts.targetRoutineId) return rt;
        return {
          ...rt,
          blocks: [
            ...rt.blocks,
            {
              ...opts.block,
              id: `blk_${Math.random().toString(36).slice(2, 10)}`,
              start: opts.newStart,
              end: opts.newEnd,
            },
          ],
        };
      }
      if (opts.sourceRoutineId === opts.targetRoutineId) {
        if (rt.id !== opts.sourceRoutineId) return rt;
        return {
          ...rt,
          blocks: rt.blocks.map((b) =>
            b.id === opts.block.id ? { ...b, start: opts.newStart, end: opts.newEnd } : b
          ),
        };
      }
      if (rt.id === opts.sourceRoutineId) {
        return { ...rt, blocks: rt.blocks.filter((b) => b.id !== opts.block.id) };
      }
      if (rt.id === opts.targetRoutineId) {
        return {
          ...rt,
          blocks: [...rt.blocks, { ...opts.block, start: opts.newStart, end: opts.newEnd }],
        };
      }
      return rt;
    });

    const msg = opts.isCopy
      ? `Bloco copiado para ${dst?.name}`
      : opts.targetRoutineId !== opts.sourceRoutineId
        ? `Movido para ${dst?.name}`
        : `${opts.block.title}: ${opts.newStart}–${opts.newEnd}`;
    void commitState({ ...state, routines: nextRoutines }, msg);
  };

  const handleSelectWeekRoutine = (dayKey: WeekDayKey, routineId: string) => {
    if (!state) return;
    const dayMeta = WEEK_DAYS.find((d) => d.key === dayKey);
    void commitState(
      { ...state, weekPlan: { ...state.weekPlan, [dayKey]: routineId } },
      `${dayMeta?.label || dayKey} atualizada`
    );
  };

  const handleStartTemplateDrag = (
    e: React.PointerEvent,
    routine: Routine,
    clickAppliesToday: boolean
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    let started = false;
    let hoveredDay: WeekDayKey | null = null;

    const findWeekDay = (cx: number, cy: number): WeekDayKey | null => {
      const els = document.querySelectorAll<HTMLElement>('.js-week-drop-zone[data-week-day]');
      for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (cx >= rect.left && cx <= rect.right && cy >= rect.top && cy <= rect.bottom) {
          return (el.dataset.weekDay as WeekDayKey) || null;
        }
      }
      return null;
    };

    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      if (!started) {
        started = true;
        setMobileSidebarOpen(false);
        setSubView('week');
        setDragRoutinePreview(routine);
        document.body.style.userSelect = 'none';
      }
      setFloatingPill({
        x: ev.clientX,
        y: ev.clientY,
        label: `Template: ${routine.name}`,
        color: routine.color,
      });
      hoveredDay = findWeekDay(ev.clientX, ev.clientY);
      setDragOverDayKey(hoveredDay);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      setFloatingPill(null);
      setDragOverDayKey(null);
      setDragRoutinePreview(null);

      const cur = stateRef.current;
      if (!cur) return;

      if (!started) {
        if (clickAppliesToday) {
          const todayKey = getTodayKey();
          const dayMeta = WEEK_DAYS.find((d) => d.key === todayKey);
          void commitState(
            { ...cur, weekPlan: { ...cur.weekPlan, [todayKey]: routine.id } },
            `"${routine.name}" aplicado em Hoje (${dayMeta?.label})`
          );
        }
        return;
      }

      if (hoveredDay) {
        const dayMeta = WEEK_DAYS.find((d) => d.key === hoveredDay);
        void commitState(
          { ...cur, weekPlan: { ...cur.weekPlan, [hoveredDay]: routine.id } },
          `Template "${routine.name}" aplicado em ${dayMeta?.label}`
        );
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleStartTaskDrag = (e: React.PointerEvent, task: TaskBankItem) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    let started = false;
    let dropRoutineId: string | null = null;
    let dropStart: number | null = null;
    let dropEnd: number | null = null;

    const onMove = (ev: PointerEvent) => {
      const cur = stateRef.current;
      if (!cur) return;
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      if (!started) {
        started = true;
        setMobileSidebarOpen(false);
        if (subView === 'summary') setSubView('compare');
        document.body.style.userSelect = 'none';
      }

      setFloatingPill({
        x: ev.clientX,
        y: ev.clientY,
        label: `+ ${task.title} (${fmtDur(task.duration)})`,
      });

      const cols = document.querySelectorAll<HTMLElement>('.js-routine-col');
      let found: HTMLElement | null = null;
      for (const el of cols) {
        const rect = el.getBoundingClientRect();
        if (
          ev.clientX >= rect.left &&
          ev.clientX <= rect.right &&
          ev.clientY >= rect.top &&
          ev.clientY <= rect.bottom
        ) {
          found = el;
          break;
        }
      }

      if (found) {
        const rect = found.getBoundingClientRect();
        const startH = cur.settings.startHour ?? 5;
        const endH = cur.settings.endHour ?? 23;
        const hourH = cur.settings.hourHeight || 62;
        const step = cur.settings.snapMinutes || 10;
        const y = ev.clientY - rect.top;
        let s = snapMin(startH * 60 + (y / hourH) * 60 - task.duration / 2, step);
        s = Math.max(startH * 60, Math.min(endH * 60 - task.duration, s));
        dropRoutineId = found.dataset.routineId || null;
        dropStart = s;
        dropEnd = s + task.duration;
      } else {
        dropRoutineId = null;
        dropStart = null;
        dropEnd = null;
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      setFloatingPill(null);

      const cur = stateRef.current;
      if (!cur) return;

      if (!started) {
        const firstRt = cur.routines.find((r) => r.visible) || cur.routines[0];
        if (!firstRt) return;
        setBlockModal({
          routineId: firstRt.id,
          start: '19:30',
          end: fmtTime(19 * 60 + 30 + task.duration),
          title: task.title,
          categoryId: task.categoryId,
          notes: task.notes,
          optional: task.optional,
        });
        return;
      }

      if (dropRoutineId && dropStart !== null && dropEnd !== null) {
        const dst = cur.routines.find((r) => r.id === dropRoutineId);
        const nextRoutines = cur.routines.map((rt) =>
          rt.id === dropRoutineId
            ? {
                ...rt,
                blocks: [
                  ...rt.blocks,
                  {
                    id: `blk_${Math.random().toString(36).slice(2, 10)}`,
                    title: task.title,
                    start: fmtTime(dropStart!),
                    end: fmtTime(dropEnd!),
                    categoryId: task.categoryId,
                    notes: task.notes || '',
                    optional: Boolean(task.optional),
                  },
                ],
              }
            : rt
        );
        void commitState(
          { ...cur, routines: nextRoutines },
          `"${task.title}" adicionado em ${dst?.name}`
        );
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleAddTask = (data: {
    title: string;
    duration: number;
    categoryId: string;
    optional: boolean;
  }) => {
    if (!state) return;
    const nextTask: TaskBankItem = {
      id: `tsk_${Math.random().toString(36).slice(2, 10)}`,
      title: data.title,
      duration: data.duration,
      categoryId: data.categoryId,
      notes: '',
      optional: data.optional,
    };
    setTaskModalOpen(false);
    void commitState(
      { ...state, taskBank: [...state.taskBank, nextTask] },
      'Tarefa adicionada ao banco'
    );
  };

  const handleDeleteTask = (id: string) => {
    if (!state) return;
    void commitState(
      { ...state, taskBank: state.taskBank.filter((t) => t.id !== id) },
      'Tarefa removida'
    );
  };

  const handleSettingChange = (patch: Partial<CalendarState['settings']>) => {
    if (!state) return;
    const nextSettings = { ...state.settings, ...patch };
    if (nextSettings.endHour <= nextSettings.startHour) return;
    void commitState({ ...state, settings: nextSettings });
  };

  if (!state) {
    return (
      <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
        Carregando calendário...
      </div>
    );
  }

  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const visibleRoutines = state.routines.filter((r) => r.visible);
  const dateStr = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Calendar sub-header */}
      <div className="no-print flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2.5 md:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) setMobileSidebarOpen((v) => !v);
              else setSidebarOpen((v) => !v);
            }}
            title="Templates, tarefas e configurações"
            aria-label="Abrir painel lateral"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
          >
            <PanelLeft className="h-4.5 w-4.5" />
          </button>

          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
            {(
              [
                ['week', 'Semana'],
                ['compare', 'Comparar'],
                ['summary', 'Resumo'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubView(key)}
                className={`min-h-[34px] rounded-lg px-3.5 py-1.5 text-sm font-semibold transition cursor-pointer ${
                  subView === key
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={() => void handleUndo()}
            title="Desfazer (Ctrl+Z)"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="h-4 w-4" />
            <span className="hidden sm:inline">Desfazer</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Imprimir ou salvar em PDF (A4 paisagem)"
            className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>PDF / Imprimir</span>
          </button>
        </div>
      </div>

      {/* Print-only Header */}
      <div className="print-only items-end justify-between border-b-2 border-[#1a73e8] pb-1.5 mb-2">
        <div>
          <h1 className="text-base font-bold text-[#1f1f1f]">
            {subView === 'week'
              ? 'Meu Espaço — Cronograma Semanal'
              : 'Meu Espaço — Comparação de Rotinas'}
          </h1>
          <p className="text-[10px] text-[#5f6368]">
            Gerado em {dateStr} · Grade {String(state.settings.startHour).padStart(2, '0')}:00–
            {String(state.settings.endHour).padStart(2, '0')}:00
          </p>
        </div>
        <div className="flex max-w-[60%] flex-wrap justify-end gap-2">
          {state.categories.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 text-[9.5px] text-[#3c4043]">
              <span className="h-2 w-2 rounded-xs" style={{ background: c.color }} />
              {c.name}
            </span>
          ))}
        </div>
      </div>

      {/* Workspace Body */}
      <div className="relative flex flex-1 overflow-hidden">
        {mobileSidebarOpen && (
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`no-print flex w-[300px] max-w-[86vw] shrink-0 flex-col gap-5 overflow-y-auto border-r border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition-all ${
            mobileSidebarOpen
              ? 'fixed inset-y-0 left-0 z-50 shadow-2xl lg:static lg:shadow-none'
              : 'hidden'
          } ${sidebarOpen ? 'lg:flex' : 'lg:hidden'}`}
        >
          <div className="flex items-center justify-between lg:hidden">
            <span className="text-base font-bold text-[var(--text)]">Templates & Grade</span>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const firstRt = visibleRoutines[0] || state.routines[0];
              setMobileSidebarOpen(false);
              if (firstRt) setBlockModal({ routineId: firstRt.id, start: '09:00', end: '10:00' });
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[var(--primary-hover)] cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5" />
            Novo bloco
          </button>

          {/* Templates checklist */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Templates de dia
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  setRoutineModal({ open: true, routine: null });
                }}
                className="text-sm font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                + Novo
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Marque para comparar ou arraste para um dia na aba Semana.
            </p>
            <ul className="space-y-1">
              {state.routines.map((rt) => (
                <li
                  key={rt.id}
                  className="group flex min-h-[44px] items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-[var(--bg-hover)]"
                >
                  <span
                    onPointerDown={(e) => handleStartTemplateDrag(e, rt, false)}
                    title="Arraste para aplicar em um dia da semana"
                    className="hidden sm:inline cursor-grab text-[var(--text-muted)] hover:text-[var(--text)] active:cursor-grabbing"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <input
                    type="checkbox"
                    checked={rt.visible}
                    onChange={(e) => handleToggleRoutineVisible(rt.id, e.target.checked)}
                    style={{ accentColor: rt.color || '#1a73e8' }}
                    className="h-4 w-4 cursor-pointer rounded"
                  />
                  <div
                    onClick={() => handleToggleRoutineVisible(rt.id, !rt.visible)}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="truncate text-sm font-medium text-[var(--text)]">{rt.name}</div>
                    <div className="truncate text-xs text-[var(--text-muted)]">
                      {rt.subtitle || `${rt.blocks.length} blocos`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleDuplicateRoutine(rt.id)}
                      title="Duplicar"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSidebarOpen(false);
                        setRoutineModal({ open: true, routine: rt });
                      }}
                      title="Editar template"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Task Bank */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Banco de tarefas
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  setTaskModalOpen(true);
                }}
                className="text-sm font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                + Tarefa
              </button>
            </div>
            <div className="space-y-1.5">
              {state.taskBank.map((tsk) => {
                const cat = catMap.get(tsk.categoryId) ?? {
                  id: tsk.categoryId,
                  name: 'Geral',
                  color: '#1a73e8',
                };
                return (
                  <div
                    key={tsk.id}
                    onPointerDown={(e) => handleStartTaskDrag(e, tsk)}
                    className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm shadow-2xs hover:border-[var(--primary)] cursor-grab active:cursor-grabbing"
                    style={{ borderLeftWidth: 4, borderLeftColor: cat.color }}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text)]">{tsk.title}</div>
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {fmtDur(tsk.duration)} · {cat.name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(tsk.id)}
                      title="Remover"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Settings */}
          <section className="space-y-2.5 border-t border-[var(--border-light)] pt-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Grade e exibição
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Início</span>
                <select
                  value={state.settings.startHour}
                  onChange={(e) => handleSettingChange({ startHour: Number(e.target.value) })}
                  className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
                >
                  {Array.from({ length: 13 }, (_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Fim</span>
                <select
                  value={state.settings.endHour}
                  onChange={(e) => handleSettingChange({ endHour: Number(e.target.value) })}
                  className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
                >
                  {Array.from({ length: 7 }, (_, idx) => 18 + idx).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Encaixe</span>
                <select
                  value={state.settings.snapMinutes}
                  onChange={(e) => handleSettingChange({ snapMinutes: Number(e.target.value) })}
                  className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
                >
                  <option value={5}>5 min</option>
                  <option value={10}>10 min</option>
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Zoom</span>
                <select
                  value={state.settings.hourHeight}
                  onChange={(e) => handleSettingChange({ hourHeight: Number(e.target.value) })}
                  className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
                >
                  <option value={48}>Compacto</option>
                  <option value={62}>Normal</option>
                  <option value={78}>Amplo</option>
                </select>
              </label>
            </div>
          </section>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-hidden">
          {subView === 'summary' ? (
            <SummaryView state={state} />
          ) : (
            <CalendarGrid
              state={state}
              subView={subView}
              isDark={isDark}
              weekIntegration={weekIntegration}
              dragOverDayKey={dragOverDayKey}
              dragRoutinePreview={dragRoutinePreview}
              onSelectWeekRoutine={handleSelectWeekRoutine}
              onStartTemplateDrag={handleStartTemplateDrag}
              onOpenBlockModal={(opts) => setBlockModal(opts)}
              onMoveOrResizeBlock={handleMoveOrResizeBlock}
              onDuplicateRoutine={handleDuplicateRoutine}
              onOpenUnifiedDay={(dk) => setUnifiedDayKey(dk)}
            />
          )}
        </main>
      </div>

      {/* Print-only Footer */}
      <div className="print-only mt-2 flex-wrap gap-3 border-t border-[#dadce0] pt-1.5 text-[9.5px] text-[#5f6368]">
        {visibleRoutines.map((r) => {
          const st = computeLocalStats(r, state.settings);
          return (
            <span key={r.id}>
              <strong>{r.name}:</strong> {fmtDur(st.totalMinutes)} agendado ·{' '}
              {fmtDur(st.freeMinutes)} livre
            </span>
          );
        })}
      </div>

      {floatingPill && (
        <div
          className="cal-floating-pill"
          style={{
            left: floatingPill.x,
            top: floatingPill.y,
            borderColor: floatingPill.color || 'var(--primary)',
          }}
        >
          {floatingPill.label}
        </div>
      )}

      <BlockModal
        open={Boolean(blockModal)}
        initial={blockModal}
        routines={state.routines}
        categories={state.categories}
        onClose={() => setBlockModal(null)}
        onSave={handleSaveBlock}
        onDelete={handleDeleteBlock}
        onCopyToAll={handleCopyBlockToAll}
      />

      <RoutineModal
        open={routineModal.open}
        routine={routineModal.routine}
        routines={state.routines}
        dietTemplates={dietTemplates}
        onClose={() => setRoutineModal({ open: false, routine: null })}
        onSave={handleSaveRoutine}
        onDelete={handleDeleteRoutine}
      />

      <TaskModal
        open={taskModalOpen}
        categories={state.categories}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleAddTask}
      />

      <DayUnifiedDrawer
        dayKey={unifiedDayKey}
        workoutPlans={workoutPlans}
        dietTemplates={dietTemplates}
        onClose={() => setUnifiedDayKey(null)}
        onChanged={() => void loadAll()}
      />
    </div>
  );
}
