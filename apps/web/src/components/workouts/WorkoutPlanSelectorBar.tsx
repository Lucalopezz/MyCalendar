import { CalendarCheck, CheckCircle2, Copy, Dumbbell, Plus, Trash2 } from 'lucide-react';
import type { WorkoutPlanWithVolume } from '../../lib/api';

export interface WorkoutPlanSelectorBarProps {
  plans: WorkoutPlanWithVolume[];
  activePlan: WorkoutPlanWithVolume | null;
  onSelectPlan: (planId: string) => void;
  onOpenNewPlan: () => void;
  onSetActive: (planId: string) => void;
  onSyncCalendar: (planId: string) => void;
  onDuplicate: (planId: string) => void;
  onDelete: (planId: string) => void;
}

/**
 * Barra superior de seleção de divisões de treino e ações principais (Vigente,
 * Sincronizar calendário, Duplicar e Excluir).
 */
export function WorkoutPlanSelectorBar({
  plans,
  activePlan,
  onSelectPlan,
  onOpenNewPlan,
  onSetActive,
  onSyncCalendar,
  onDuplicate,
  onDelete,
}: WorkoutPlanSelectorBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {plans.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPlan(p.id)}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition cursor-pointer ${
              activePlan?.id === p.id
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Dumbbell className="h-4 w-4 shrink-0" />
            <span>{p.name}</span>
            {p.active && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                <CheckCircle2 className="h-3 w-3" />
                Vigente
              </span>
            )}
          </button>
        ))}

        <button
          type="button"
          onClick={onOpenNewPlan}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova divisão
        </button>
      </div>

      {activePlan && (
        <div className="flex flex-wrap items-center gap-2">
          {!activePlan.active && (
            <button
              type="button"
              onClick={() => onSetActive(activePlan.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--success)]/40 bg-[var(--success-soft)] px-3.5 py-2 text-sm font-semibold text-[var(--success)] hover:opacity-90 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Definir como vigente
            </button>
          )}
          <button
            type="button"
            onClick={() => onSyncCalendar(activePlan.id)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <CalendarCheck className="h-4 w-4 text-[var(--primary)]" />
            Sincronizar calendário
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(activePlan.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Copy className="h-4 w-4" />
            Duplicar
          </button>
          {plans.length > 1 && (
            <button
              type="button"
              onClick={() => onDelete(activePlan.id)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              title="Excluir divisão"
            >
              <Trash2 className="h-4.5 w-4.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
