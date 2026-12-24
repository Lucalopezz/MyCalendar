import type { DietTemplate, UnifiedDayView, WeekDayKey } from '@meu-espaco/shared';
import { Calendar, Dumbbell, Utensils, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { integrationApi, type WorkoutPlanWithVolume } from '../../lib/api';
import { parseMin } from '../../lib/time';
import { useToast } from '../ui/Toast';

interface DayUnifiedDrawerProps {
  dayKey: WeekDayKey | null;
  workoutPlans: WorkoutPlanWithVolume[];
  dietTemplates: DietTemplate[];
  onClose: () => void;
  onChanged: () => void;
}

export function DayUnifiedDrawer({
  dayKey,
  workoutPlans,
  dietTemplates,
  onClose,
  onChanged,
}: DayUnifiedDrawerProps) {
  const { toast } = useToast();
  const [data, setData] = useState<UnifiedDayView | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!dayKey) {
      setData(null);
      return;
    }
    setLoading(true);
    integrationApi
      .getDay(dayKey)
      .then((res) => setData(res))
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [dayKey, toast]);

  if (!dayKey) return null;

  const allSessions = workoutPlans.flatMap((p) =>
    p.sessions.map((s) => ({
      id: s.id,
      label: `${s.name} (${p.name})`,
    }))
  );

  const handleWorkoutChange = async (sessionId: string) => {
    try {
      const updated = await integrationApi.updateDay(dayKey, {
        workoutSessionId: sessionId || null,
      });
      setData(updated);
      onChanged();
      toast('Treino do dia atualizado');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDietChange = async (dietId: string) => {
    try {
      const updated = await integrationApi.updateDay(dayKey, {
        dietTemplateId: dietId || null,
      });
      setData(updated);
      onChanged();
      toast(dietId ? 'Dieta sobrescrita para este dia' : 'Usando dieta padrão do template');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  // Build unified chronological timeline combining calendar blocks + meals with suggestedTime
  const sortedBlocks = data
    ? [...data.routine.blocks].sort((a, b) => parseMin(a.start) - parseMin(b.start))
    : [];

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-light)] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text)]">
              Visão Unificada — {data?.dayLabel ?? dayKey.toUpperCase()}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {data ? `Template de dia: ${data.routine.name}` : 'Carregando...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading || !data ? (
            <div className="py-12 text-center text-xs text-[var(--text-secondary)]">
              Carregando visão integrada...
            </div>
          ) : (
            <>
              {/* Quick integration selectors */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-light)] bg-[var(--bg-subtle)] p-3.5 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Dumbbell className="h-3.5 w-3.5 text-[var(--success)]" />
                    Sessão de Treino
                  </span>
                  <select
                    value={data.workoutSession?.id ?? ''}
                    onChange={(e) => void handleWorkoutChange(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  >
                    <option value="">Sem treino / Descanso</option>
                    {allSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Utensils className="h-3.5 w-3.5 text-[var(--warn)]" />
                    Dieta ({data.dietSource === 'override' ? 'Override' : 'Padrão do template'})
                  </span>
                  <select
                    value={data.dietSource === 'override' ? (data.dietTemplate?.id ?? '') : ''}
                    onChange={(e) => void handleDietChange(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  >
                    <option value="">
                      Herdar do template ({data.routine.defaultDietTemplateId ? 'ativo' : 'nenhuma'})
                    </option>
                    {dietTemplates.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.totals.kcal} kcal)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Workout Section */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                    <Dumbbell className="h-4 w-4 text-[var(--success)]" />
                    Treino do Dia
                  </h3>
                  {data.workoutSession && (
                    <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                      {data.workoutSession.name} · {data.workoutPlanName}
                    </span>
                  )}
                </div>

                {!data.workoutSession ? (
                  <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-secondary)]">
                    Nenhuma sessão de musculação vinculada a {data.dayLabel}. Use o seletor acima para escolher.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-light)] rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                    {data.workoutSession.exercises.map((item) => (
                      <div key={item.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="font-medium text-[var(--text)]">
                            {item.exercise?.name ?? item.exerciseId}
                          </div>
                          {item.notes && (
                            <div className="text-[11px] text-[var(--text-muted)]">{item.notes}</div>
                          )}
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <span className="font-semibold text-[var(--text)]">
                            {item.sets} × {item.repRange}
                          </span>
                          {item.baseLoadKg !== null && (
                            <span className="ml-2 text-[var(--text-secondary)]">{item.baseLoadKg} kg</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Diet Section */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                    <Utensils className="h-4 w-4 text-[var(--warn)]" />
                    Alimentação do Dia
                  </h3>
                  {data.dietTemplate && (
                    <span className="rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--warn)]">
                      {data.dietTemplate.name}
                    </span>
                  )}
                </div>

                {!data.dietTemplate ? (
                  <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-secondary)]">
                    Nenhuma dieta vinculada a este dia. Defina uma dieta padrão no template de dia ou escolha um override acima.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-4 gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-2.5 text-center">
                      <div>
                        <div className="text-sm font-bold text-[var(--text)]">
                          {data.dietTemplate.totals.kcal}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          kcal (meta {data.nutritionGoals.targetKcal})
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#1a73e8]">
                          {data.dietTemplate.totals.proteinG}g
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          Prot ({data.dietTemplate.perKg.proteinG}g/kg)
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#e67c00]">
                          {data.dietTemplate.totals.carbsG}g
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          Carb ({data.dietTemplate.perKg.carbsG}g/kg)
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#7c3aed]">
                          {data.dietTemplate.totals.fatG}g
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          Gord ({data.dietTemplate.perKg.fatG}g/kg)
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {data.dietTemplate.meals.map((meal) => (
                        <div
                          key={meal.id}
                          className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {meal.suggestedTime && (
                                <span className="rounded bg-[var(--primary-soft)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--primary)]">
                                  {meal.suggestedTime}
                                </span>
                              )}
                              <span className="text-xs font-semibold text-[var(--text)]">
                                {meal.name}
                              </span>
                            </div>
                            <span className="text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
                              {meal.totals.kcal} kcal · P {meal.totals.proteinG}g · C {meal.totals.carbsG}g · G {meal.totals.fatG}g
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1">
                            {meal.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]"
                              >
                                <span className="truncate pr-2">
                                  {item.label}{' '}
                                  <span className="text-[var(--text-muted)]">
                                    ({item.itemType === 'recipe' && item.servings ? `${item.servings} porção` : `${item.grams}g`})
                                  </span>
                                </span>
                                <span className="shrink-0 tabular-nums">{item.nutrients.kcal} kcal</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Chronological Routine Timeline */}
              <section className="space-y-2">
                <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <Calendar className="h-4 w-4 text-[var(--primary)]" />
                  Horários do Dia ({data.routine.name})
                </h3>
                <div className="divide-y divide-[var(--border-light)] rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                  {sortedBlocks.map((b) => (
                    <div key={b.id} className="flex items-center gap-3 px-3.5 py-2 text-xs">
                      <span className="w-24 shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">
                        {b.start}–{b.end}
                      </span>
                      <span className="flex-1 font-medium text-[var(--text)]">{b.title}</span>
                      {b.optional && (
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          Opcional
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
