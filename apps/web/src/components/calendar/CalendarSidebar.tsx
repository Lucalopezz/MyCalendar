import type { CalendarState, Routine, TaskBankItem } from '@meu-espaco/shared';
import { Copy, GripVertical, Pencil, Plus, X } from 'lucide-react';
import { fmtDur } from '../../lib/time';

export interface CalendarSidebarProps {
  state: CalendarState;
  sidebarOpen: boolean;
  mobileSidebarOpen: boolean;
  onCloseMobile: () => void;
  onOpenNewBlock: () => void;
  onOpenNewRoutine: () => void;
  onEditRoutine: (routine: Routine) => void;
  onDuplicateRoutine: (routineId: string) => void;
  onToggleRoutineVisible: (routineId: string, visible: boolean) => void;
  onStartTemplateDrag: (e: React.PointerEvent, routine: Routine, clickAppliesToday: boolean) => void;
  onOpenNewTask: () => void;
  onStartTaskDrag: (e: React.PointerEvent, task: TaskBankItem) => void;
  onDeleteTask: (taskId: string) => void;
  onSettingChange: (patch: Partial<CalendarState['settings']>) => void;
}

/**
 * Barra lateral do Calendário (fixa no desktop, gaveta sobreposta no mobile)
 * contendo templates de dia, banco de tarefas arrastáveis e ajustes da grade.
 */
export function CalendarSidebar({
  state,
  sidebarOpen,
  mobileSidebarOpen,
  onCloseMobile,
  onOpenNewBlock,
  onOpenNewRoutine,
  onEditRoutine,
  onDuplicateRoutine,
  onToggleRoutineVisible,
  onStartTemplateDrag,
  onOpenNewTask,
  onStartTaskDrag,
  onDeleteTask,
  onSettingChange,
}: CalendarSidebarProps) {
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  return (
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
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <button
        type="button"
        onClick={onOpenNewBlock}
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
            onClick={onOpenNewRoutine}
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
                onPointerDown={(e) => onStartTemplateDrag(e, rt, false)}
                title="Arraste para aplicar em um dia da semana"
                className="hidden cursor-grab text-[var(--text-muted)] hover:text-[var(--text)] active:cursor-grabbing sm:inline"
              >
                <GripVertical className="h-4 w-4" />
              </span>
              <input
                type="checkbox"
                checked={rt.visible}
                onChange={(e) => onToggleRoutineVisible(rt.id, e.target.checked)}
                style={{ accentColor: rt.color || '#1a73e8' }}
                className="h-4 w-4 cursor-pointer rounded"
              />
              <div
                onClick={() => onToggleRoutineVisible(rt.id, !rt.visible)}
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
                  onClick={() => onDuplicateRoutine(rt.id)}
                  title="Duplicar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onEditRoutine(rt)}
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
            onClick={onOpenNewTask}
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
                onPointerDown={(e) => onStartTaskDrag(e, tsk)}
                className="flex min-h-[44px] cursor-grab items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm shadow-2xs hover:border-[var(--primary)] active:cursor-grabbing"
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
                  onClick={() => onDeleteTask(tsk.id)}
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
              onChange={(e) => onSettingChange({ startHour: Number(e.target.value) })}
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
              onChange={(e) => onSettingChange({ endHour: Number(e.target.value) })}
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
              onChange={(e) => onSettingChange({ snapMinutes: Number(e.target.value) })}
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
              onChange={(e) => onSettingChange({ hourHeight: Number(e.target.value) })}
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
  );
}
