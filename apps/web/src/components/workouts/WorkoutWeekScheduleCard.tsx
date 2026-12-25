import { WEEK_DAYS } from '@meu-espaco/shared';
import type { WorkoutPlanWithVolume } from '../../lib/api';

export interface WorkoutWeekScheduleCardProps {
  plan: WorkoutPlanWithVolume;
  onScheduleChange: (dayKey: string, sessionId: string) => void;
}

/**
 * Cartão de distribuição semanal de sessões (Seg–Dom) que controla a frequência e o cálculo de volume.
 */
export function WorkoutWeekScheduleCard({
  plan,
  onScheduleChange,
}: WorkoutWeekScheduleCardProps) {
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
      <div className="mb-4">
        <h3 className="text-base font-bold text-[var(--text)]">
          Distribuição semanal ({plan.volume.sessionsPerWeek} treinos/sem)
        </h3>
        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
          Defina qual sessão acontece em cada dia para recalcular o volume semanal.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
        {WEEK_DAYS.map((d) => {
          const sid = plan.weekSchedule[d.key] || '';
          return (
            <label
              key={d.key}
              className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-light)] bg-[var(--bg)] p-2.5 text-center"
            >
              <span className="text-xs font-bold text-[var(--text-secondary)]">{d.short}</span>
              <select
                value={sid}
                onChange={(e) => onScheduleChange(d.key, e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-1.5 py-1 text-xs font-medium text-[var(--text)]"
              >
                <option value="">Off</option>
                {plan.sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
    </section>
  );
}
