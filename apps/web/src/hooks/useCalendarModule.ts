import {
  WEEK_DAYS,
  type CalendarState,
  type DietTemplate,
  type Routine,
  type RoutineBlock,
  type TaskBankItem,
  type UnifiedWeekOverview,
  type WeekDayKey,
} from '@meu-espaco/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BlockModalInitial,
  CopyBlockToAllPayload,
  SaveBlockPayload,
} from '../components/calendar/BlockModal';
import type {
  CalendarSubView,
  MoveOrResizeBlockOptions,
} from '../components/calendar/CalendarGrid';
import type { SaveRoutinePayload } from '../components/calendar/RoutineModal';
import type { SaveTaskPayload } from '../components/calendar/TaskModal';
import { useToast } from '../components/ui/Toast';
import {
  calendarApi,
  dietApi,
  integrationApi,
  workoutsApi,
  type WorkoutPlanWithVolume,
} from '../lib/api';
import { fmtDur, fmtTime, getTodayKey, snapMin } from '../lib/time';

export interface UseCalendarModuleOptions {
  syncTick: number;
}

export interface FloatingDragPill {
  x: number;
  y: number;
  label: string;
  color?: string;
}

/**
 * Hook que concentra o estado, pilha de desfazer (`Ctrl+Z`), persistência em API,
 * interações de arrastar templates/tarefas e todas as ações do módulo de Calendário.
 */
export function useCalendarModule({ syncTick }: UseCalendarModuleOptions) {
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

  const [floatingPill, setFloatingPill] = useState<FloatingDragPill | null>(null);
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

  const handleToggleRoutineVisible = useCallback(
    (rtId: string, visible: boolean) => {
      const cur = stateRef.current;
      if (!cur) return;
      const nextRoutines = cur.routines.map((r) => (r.id === rtId ? { ...r, visible } : r));
      if (nextRoutines.every((r) => !r.visible)) {
        toast('Pelo menos um template precisa ficar visível.');
        return;
      }
      void commitState({ ...cur, routines: nextRoutines });
    },
    [commitState, toast]
  );

  const handleDuplicateRoutine = useCallback(
    (rtId: string) => {
      const cur = stateRef.current;
      if (!cur) return;
      const orig = cur.routines.find((r) => r.id === rtId);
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
      const idx = cur.routines.findIndex((r) => r.id === rtId);
      const nextRoutines = [...cur.routines];
      nextRoutines.splice(idx + 1, 0, copy);
      void commitState({ ...cur, routines: nextRoutines }, `Template "${copy.name}" duplicado`);
    },
    [commitState]
  );

  const handleSaveRoutine = useCallback(
    (data: SaveRoutinePayload) => {
      const cur = stateRef.current;
      if (!cur) return;
      let nextRoutines: Routine[];
      if (data.id) {
        nextRoutines = cur.routines.map((r) =>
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
          ? cur.routines.find((r) => r.id === data.cloneFromId)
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
        nextRoutines = [...cur.routines, created];
      }
      setRoutineModal({ open: false, routine: null });
      void commitState(
        { ...cur, routines: nextRoutines },
        data.id ? 'Template atualizado' : 'Novo template criado'
      );
    },
    [commitState]
  );

  const handleDeleteRoutine = useCallback(
    (id: string) => {
      const cur = stateRef.current;
      if (!cur || cur.routines.length <= 1) return;
      const nextRoutines = cur.routines.filter((r) => r.id !== id);
      if (nextRoutines.every((r) => !r.visible)) {
        nextRoutines[0] = { ...nextRoutines[0], visible: true };
      }
      const fallbackId = nextRoutines[0].id;
      const nextWeek = { ...cur.weekPlan };
      for (const day of Object.keys(nextWeek)) {
        if (nextWeek[day] === id) nextWeek[day] = fallbackId;
      }
      setRoutineModal({ open: false, routine: null });
      void commitState(
        { ...cur, routines: nextRoutines, weekPlan: nextWeek },
        'Template excluído'
      );
    },
    [commitState]
  );

  const handleSaveBlock = useCallback(
    (data: SaveBlockPayload) => {
      const cur = stateRef.current;
      if (!cur) return;
      const newBlock: RoutineBlock = {
        id: data.blockId || `blk_${Math.random().toString(36).slice(2, 10)}`,
        title: data.title,
        start: data.start,
        end: data.end,
        categoryId: data.categoryId,
        notes: data.notes,
        optional: data.optional,
      };

      const nextRoutines = cur.routines.map((rt) => {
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
        { ...cur, routines: nextRoutines },
        data.blockId ? 'Bloco atualizado' : 'Bloco adicionado'
      );
    },
    [commitState]
  );

  const handleDeleteBlock = useCallback(
    (routineId: string, blockId: string) => {
      const cur = stateRef.current;
      if (!cur) return;
      const nextRoutines = cur.routines.map((rt) =>
        rt.id === routineId ? { ...rt, blocks: rt.blocks.filter((b) => b.id !== blockId) } : rt
      );
      setBlockModal(null);
      void commitState({ ...cur, routines: nextRoutines }, 'Bloco excluído');
    },
    [commitState]
  );

  const handleCopyBlockToAll = useCallback(
    (data: CopyBlockToAllPayload) => {
      const cur = stateRef.current;
      if (!cur) return;
      let count = 0;
      const nextRoutines = cur.routines.map((rt) => {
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
        { ...cur, routines: nextRoutines },
        count > 0 ? `Copiado para ${count} rotina(s)` : 'Nenhuma outra rotina visível'
      );
    },
    [commitState]
  );

  const handleMoveOrResizeBlock = useCallback(
    (opts: MoveOrResizeBlockOptions) => {
      const cur = stateRef.current;
      if (!cur) return;
      const dst = cur.routines.find((r) => r.id === opts.targetRoutineId);
      const nextRoutines = cur.routines.map((rt) => {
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
      void commitState({ ...cur, routines: nextRoutines }, msg);
    },
    [commitState]
  );

  const handleSelectWeekRoutine = useCallback(
    (dayKey: WeekDayKey, routineId: string) => {
      const cur = stateRef.current;
      if (!cur) return;
      const dayMeta = WEEK_DAYS.find((d) => d.key === dayKey);
      void commitState(
        { ...cur, weekPlan: { ...cur.weekPlan, [dayKey]: routineId } },
        `${dayMeta?.label || dayKey} atualizada`
      );
    },
    [commitState]
  );

  const handleStartTemplateDrag = useCallback(
    (e: React.PointerEvent, routine: Routine, clickAppliesToday: boolean) => {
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
    },
    [commitState]
  );

  const handleStartTaskDrag = useCallback(
    (e: React.PointerEvent, task: TaskBankItem) => {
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
    },
    [commitState, subView]
  );

  const handleAddTask = useCallback(
    (data: SaveTaskPayload) => {
      const cur = stateRef.current;
      if (!cur) return;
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
        { ...cur, taskBank: [...cur.taskBank, nextTask] },
        'Tarefa adicionada ao banco'
      );
    },
    [commitState]
  );

  const handleDeleteTask = useCallback(
    (id: string) => {
      const cur = stateRef.current;
      if (!cur) return;
      void commitState(
        { ...cur, taskBank: cur.taskBank.filter((t) => t.id !== id) },
        'Tarefa removida'
      );
    },
    [commitState]
  );

  const handleSettingChange = useCallback(
    (patch: Partial<CalendarState['settings']>) => {
      const cur = stateRef.current;
      if (!cur) return;
      const nextSettings = { ...cur.settings, ...patch };
      if (nextSettings.endHour <= nextSettings.startHour) return;
      void commitState({ ...cur, settings: nextSettings });
    },
    [commitState]
  );

  return {
    state,
    subView,
    setSubView,
    sidebarOpen,
    setSidebarOpen,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    undoStack,
    blockModal,
    setBlockModal,
    routineModal,
    setRoutineModal,
    taskModalOpen,
    setTaskModalOpen,
    unifiedDayKey,
    setUnifiedDayKey,
    weekIntegration,
    workoutPlans,
    dietTemplates,
    floatingPill,
    dragOverDayKey,
    dragRoutinePreview,
    loadAll,
    handleUndo,
    handleToggleRoutineVisible,
    handleDuplicateRoutine,
    handleSaveRoutine,
    handleDeleteRoutine,
    handleSaveBlock,
    handleDeleteBlock,
    handleCopyBlockToAll,
    handleMoveOrResizeBlock,
    handleSelectWeekRoutine,
    handleStartTemplateDrag,
    handleStartTaskDrag,
    handleAddTask,
    handleDeleteTask,
    handleSettingChange,
  };
}
