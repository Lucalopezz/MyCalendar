import { PanelLeft, Printer, Undo2 } from 'lucide-react';
import { useCalendarModule } from '../../hooks/useCalendarModule';
import { computeLocalStats, fmtDur } from '../../lib/time';
import { MobileCollapsibleToolbar } from '../ui/MobileCollapsibleToolbar';
import { BlockModal } from './BlockModal';
import { CalendarGrid } from './CalendarGrid';
import { CalendarSidebar } from './CalendarSidebar';
import { DayUnifiedDrawer } from './DayUnifiedDrawer';
import { RoutineModal } from './RoutineModal';
import { SummaryView } from './SummaryView';
import { TaskModal } from './TaskModal';

export interface CalendarModuleProps {
  isDark: boolean;
  syncTick: number;
}

/**
 * Página principal do módulo de Calendário & Rotinas: compõe a sub-barra, barra lateral,
 * grade/resumo e modais, delegando estado, drag-and-drop e persistência a `useCalendarModule`.
 */
export function CalendarModule({ isDark, syncTick }: CalendarModuleProps) {
  const vm = useCalendarModule({ syncTick });

  if (!vm.state) {
    return (
      <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
        Carregando calendário...
      </div>
    );
  }

  const state = vm.state;
  const visibleRoutines = state.routines.filter((r) => r.visible);
  const dateStr = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <MobileCollapsibleToolbar
        summaryLabel={
          vm.subView === 'week'
            ? 'Calendário · Semana'
            : vm.subView === 'compare'
              ? 'Calendário · Comparar'
              : 'Calendário · Resumo'
        }
        className="!flex-row items-center justify-between !px-3 !py-2.5 md:!px-5"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) vm.setMobileSidebarOpen((v) => !v);
              else vm.setSidebarOpen((v) => !v);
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
                onClick={() => vm.setSubView(key)}
                className={`min-h-[34px] rounded-lg px-3.5 py-1.5 text-sm font-semibold transition cursor-pointer ${
                  vm.subView === key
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
            disabled={vm.undoStack.length === 0}
            onClick={() => void vm.handleUndo()}
            title="Desfazer (Ctrl+Z)"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
            <span className="hidden sm:inline">Desfazer</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Imprimir ou salvar em PDF (A4 paisagem)"
            className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer sm:inline-flex"
          >
            <Printer className="h-4 w-4" />
            <span>PDF / Imprimir</span>
          </button>
        </div>
      </MobileCollapsibleToolbar>

      {/* Print-only Header */}
      <div className="print-only mb-2 items-end justify-between border-b-2 border-[#1a73e8] pb-1.5">
        <div>
          <h1 className="text-base font-bold text-[#1f1f1f]">
            {vm.subView === 'week'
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
        {vm.mobileSidebarOpen && (
          <div
            onClick={() => vm.setMobileSidebarOpen(false)}
            className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden"
          />
        )}

        <CalendarSidebar
          state={state}
          sidebarOpen={vm.sidebarOpen}
          mobileSidebarOpen={vm.mobileSidebarOpen}
          onCloseMobile={() => vm.setMobileSidebarOpen(false)}
          onOpenNewBlock={() => {
            const firstRt = visibleRoutines[0] || state.routines[0];
            vm.setMobileSidebarOpen(false);
            if (firstRt) vm.setBlockModal({ routineId: firstRt.id, start: '09:00', end: '10:00' });
          }}
          onOpenNewRoutine={() => {
            vm.setMobileSidebarOpen(false);
            vm.setRoutineModal({ open: true, routine: null });
          }}
          onEditRoutine={(rt) => {
            vm.setMobileSidebarOpen(false);
            vm.setRoutineModal({ open: true, routine: rt });
          }}
          onDuplicateRoutine={vm.handleDuplicateRoutine}
          onToggleRoutineVisible={vm.handleToggleRoutineVisible}
          onStartTemplateDrag={vm.handleStartTemplateDrag}
          onOpenNewTask={() => {
            vm.setMobileSidebarOpen(false);
            vm.setTaskModalOpen(true);
          }}
          onStartTaskDrag={vm.handleStartTaskDrag}
          onDeleteTask={vm.handleDeleteTask}
          onSettingChange={vm.handleSettingChange}
        />

        <main className="flex-1 overflow-hidden">
          {vm.subView === 'summary' ? (
            <SummaryView state={state} />
          ) : (
            <CalendarGrid
              state={state}
              subView={vm.subView}
              isDark={isDark}
              weekIntegration={vm.weekIntegration}
              dragOverDayKey={vm.dragOverDayKey}
              dragRoutinePreview={vm.dragRoutinePreview}
              onSelectWeekRoutine={vm.handleSelectWeekRoutine}
              onStartTemplateDrag={vm.handleStartTemplateDrag}
              onOpenBlockModal={vm.setBlockModal}
              onMoveOrResizeBlock={vm.handleMoveOrResizeBlock}
              onDuplicateRoutine={vm.handleDuplicateRoutine}
              onOpenUnifiedDay={vm.setUnifiedDayKey}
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

      {vm.floatingPill && (
        <div
          className="cal-floating-pill"
          style={{
            left: vm.floatingPill.x,
            top: vm.floatingPill.y,
            borderColor: vm.floatingPill.color || 'var(--primary)',
          }}
        >
          {vm.floatingPill.label}
        </div>
      )}

      <BlockModal
        open={Boolean(vm.blockModal)}
        initial={vm.blockModal}
        routines={state.routines}
        categories={state.categories}
        onClose={() => vm.setBlockModal(null)}
        onSave={vm.handleSaveBlock}
        onDelete={vm.handleDeleteBlock}
        onCopyToAll={vm.handleCopyBlockToAll}
      />

      <RoutineModal
        open={vm.routineModal.open}
        routine={vm.routineModal.routine}
        routines={state.routines}
        dietTemplates={vm.dietTemplates}
        onClose={() => vm.setRoutineModal({ open: false, routine: null })}
        onSave={vm.handleSaveRoutine}
        onDelete={vm.handleDeleteRoutine}
      />

      <TaskModal
        open={vm.taskModalOpen}
        categories={state.categories}
        onClose={() => vm.setTaskModalOpen(false)}
        onSave={vm.handleAddTask}
      />

      <DayUnifiedDrawer
        dayKey={vm.unifiedDayKey}
        workoutPlans={vm.workoutPlans}
        dietTemplates={vm.dietTemplates}
        onClose={() => vm.setUnifiedDayKey(null)}
        onChanged={() => void vm.loadAll()}
      />
    </div>
  );
}
