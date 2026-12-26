import type { PlanVolumeSummary, WorkoutSession } from '@meu-espaco/shared';
import { Pencil, Plus } from 'lucide-react';
import type { WorkoutPlanWithVolume } from '../../lib/api';
import type { EffectiveWorkoutSession } from '../../lib/workoutLayers';

export interface WorkoutSessionsGridProps {
  plan: WorkoutPlanWithVolume;
  effectiveSessions: EffectiveWorkoutSession[];
  viewedVolume: PlanVolumeSummary;
  onCreateSession: () => void;
  onEditSession: (session: WorkoutSession | null) => void;
}

/**
 * Grade de sessões do plano de treino com destaque visual dos deltas aplicados pela camada visualizada.
 */
export function WorkoutSessionsGrid({
  plan,
  effectiveSessions,
  viewedVolume,
  onCreateSession,
  onEditSession,
}: WorkoutSessionsGridProps) {
  return (
    <section className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[var(--text)]">
          Sessões da divisão ({plan.sessions.length})
        </h3>
        <button
          type="button"
          onClick={onCreateSession}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova sessão
        </button>
      </div>

      {effectiveSessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">
          Nenhuma sessão nesta divisão ainda. Clique em "+ Nova sessão".
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {effectiveSessions.map((s) => {
            const rawSession = plan.sessions.find((orig) => orig.id === s.id) ?? null;
            const sessionVol = viewedVolume.bySession.find((x) => x.sessionId === s.id);
            const deltaSets = s.effectiveTotalSets - s.baseTotalSets;
            return (
              <div
                key={s.id}
                className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xs"
                style={{ borderTopWidth: 4, borderTopColor: s.color || '#0b8043' }}
              >
                <div className="flex items-start justify-between gap-2 border-b border-[var(--border-light)] px-4 py-3.5">
                  <div>
                    <h4 className="text-base font-bold text-[var(--text)]">{s.name}</h4>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      <strong>{sessionVol?.totalSets ?? s.effectiveTotalSets} séries</strong>
                      {deltaSets !== 0 && (
                        <span className="ml-1 font-semibold text-[var(--primary)]">
                          ({deltaSets > 0 ? `+${deltaSets}` : deltaSets} da camada)
                        </span>
                      )}{' '}
                      · {s.exercises.length} exercícios
                      {sessionVol && sessionVol.frequencyPerWeek > 0
                        ? ` · ${sessionVol.frequencyPerWeek}x/sem`
                        : ' · não alocado'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditSession(rawSession)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                    title="Editar sessão base"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                <ul className="divide-y divide-[var(--border-light)] px-4 py-1 text-sm">
                  {s.exercises.map((item, idx) => (
                    <li key={item.id} className="py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="mr-1.5 font-mono text-xs text-[var(--text-muted)]">
                            {idx + 1}.
                          </span>
                          <span className="font-medium text-[var(--text)]">
                            {item.exercise?.name ?? item.exerciseId}
                          </span>
                          {item.addedByLayerName && (
                            <span className="ml-1.5 rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--primary)]">
                              {item.addedByLayerName}
                            </span>
                          )}
                          {!item.addedByLayerName && item.setsDeltaFromBase !== 0 && (
                            <span className="ml-1.5 rounded-md bg-[var(--success-soft)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--success)]">
                              {item.setsDeltaFromBase > 0
                                ? `+${item.setsDeltaFromBase}s`
                                : `${item.setsDeltaFromBase}s`}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--text)]">
                          {item.sets} × {item.repRange}
                          {item.baseLoadKg !== null ? ` · ${item.baseLoadKg}kg` : ''}
                        </span>
                      </div>
                      {item.notes && (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{item.notes}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
