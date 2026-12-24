import {
  WEEK_DAYS,
  type Exercise,
  type MuscleGroup,
  type WorkoutSession,
} from '@meu-espaco/shared';
import {
  CalendarCheck,
  CheckCircle2,
  Copy,
  Dumbbell,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { integrationApi, workoutsApi, type WorkoutPlanWithVolume } from '../../lib/api';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { ExerciseModal } from './ExerciseModal';
import { ExercisesCatalog } from './ExercisesCatalog';
import { MuscleTargetsModal } from './MuscleTargetsModal';
import { SessionModal } from './SessionModal';

interface WorkoutsModuleProps {
  syncTick: number;
}

type WorkoutsTab = 'plans' | 'compare' | 'exercises';

const REGION_LABELS: Record<'upper' | 'lower' | 'core', string> = {
  upper: 'Superiores',
  lower: 'Inferiores',
  core: 'Core & Lombar',
};

export function WorkoutsModule({ syncTick }: WorkoutsModuleProps) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<WorkoutsTab>('plans');
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [plans, setPlans] = useState<WorkoutPlanWithVolume[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [volumeMode, setVolumeMode] = useState<'fractional' | 'direct'>('fractional');
  const [loading, setLoading] = useState(true);

  // Modals
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [exerciseModal, setExerciseModal] = useState<{ open: boolean; exercise: Exercise | null }>({
    open: false,
    exercise: null,
  });
  const [sessionModal, setSessionModal] = useState<{
    open: boolean;
    session: WorkoutSession | null;
  }>({ open: false, session: null });
  const [newPlanModal, setNewPlanModal] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanSub, setNewPlanSub] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [m, e, p] = await Promise.all([
        workoutsApi.listMuscles(),
        workoutsApi.listExercises(),
        workoutsApi.listPlans(),
      ]);
      setMuscles(m);
      setExercises(e);
      setPlans(p);
      setSelectedPlanId((prev) =>
        prev && p.some((x) => x.id === prev) ? prev : (p.find((x) => x.active)?.id ?? p[0]?.id ?? '')
      );
    } catch (err) {
      toast(`Erro ao carregar treinos: ${(err as Error).message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (syncTick > 0) void loadAll();
  }, [syncTick, loadAll]);

  const activePlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;

  const handleScheduleChange = async (dayKey: string, sessionId: string) => {
    if (!activePlan) return;
    try {
      await workoutsApi.updatePlan(activePlan.id, {
        weekSchedule: { ...activePlan.weekSchedule, [dayKey]: sessionId || null },
      });
      await loadAll();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleSetActivePlan = async (planId: string) => {
    try {
      await workoutsApi.updatePlan(planId, { active: true });
      await loadAll();
      toast('Plano definido como ativo');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleSyncToCalendar = async (planId: string) => {
    try {
      await integrationApi.syncFromWorkoutPlan(planId);
      toast('Sessões da semana sincronizadas com a aba Semana do Calendário!');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDuplicatePlan = async (planId: string) => {
    try {
      const copy = await workoutsApi.duplicatePlan(planId);
      await loadAll();
      setSelectedPlanId(copy.id);
      toast(`Divisão "${copy.name}" duplicada`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDeletePlan = async (planId: string) => {
    if (plans.length <= 1) {
      toast('Mantenha pelo menos um plano de treino.');
      return;
    }
    try {
      await workoutsApi.deletePlan(planId);
      await loadAll();
      toast('Plano excluído');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim()) return;
    try {
      const created = await workoutsApi.createPlan({
        name: newPlanName.trim(),
        subtitle: newPlanSub.trim(),
      });
      setNewPlanModal(false);
      setNewPlanName('');
      setNewPlanSub('');
      await loadAll();
      setSelectedPlanId(created.id);
      toast(`Plano "${created.name}" criado`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[var(--text-secondary)]">
        Carregando módulo de treinos...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Sub-header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg)] px-4 py-2">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
          {(
            [
              ['plans', 'Planos & Volume'],
              ['compare', 'Comparar Divisões'],
              ['exercises', `Catálogo (${exercises.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSubTab(k)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition cursor-pointer ${
                subTab === k
                  ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab !== 'exercises' && (
            <div className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setVolumeMode('fractional')}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  volumeMode === 'fractional'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Total Fracionado (1.0 + 0.5)
              </button>
              <button
                type="button"
                onClick={() => setVolumeMode('direct')}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  volumeMode === 'direct'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Só Direto (1.0)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setTargetsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Metas de Volume
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-7xl">
          {subTab === 'exercises' && (
            <ExercisesCatalog
              exercises={exercises}
              muscles={muscles}
              onCreate={() => setExerciseModal({ open: true, exercise: null })}
              onEdit={(ex) => setExerciseModal({ open: true, exercise: ex })}
            />
          )}

          {subTab === 'compare' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text)]">
                    Comparação de Divisões — Volume Semanal por Grupamento
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Modo atual:{' '}
                    <strong>
                      {volumeMode === 'fractional'
                        ? 'Total Fracionado (Primário 1.0 + Secundário 0.5)'
                        : 'Apenas Séries Diretas (Primário 1.0)'}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      <th className="px-4 py-3 font-semibold">Grupamento Muscular</th>
                      <th className="px-3 py-3 font-semibold">Meta Semanal</th>
                      {plans.map((p) => (
                        <th key={p.id} className="px-4 py-3 font-semibold">
                          <div className="flex items-center gap-1.5">
                            <span>{p.name}</span>
                            {p.active && (
                              <span className="rounded-full bg-[var(--success-soft)] px-1.5 py-0.5 text-[10px] text-[var(--success)]">
                                Ativo
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] font-normal text-[var(--text-muted)]">
                            {p.volume.sessionsPerWeek}x/sem · {p.volume.totalDirectSets} séries totais
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-light)]">
                    {muscles.map((m) => (
                      <tr key={m.id} className="hover:bg-[var(--bg-subtle)]">
                        <td className="px-4 py-2.5 font-medium text-[var(--text)]">{m.name}</td>
                        <td className="px-3 py-2.5 tabular-nums text-[var(--text-secondary)]">
                          {m.minSets}–{m.maxSets}
                        </td>
                        {plans.map((p) => {
                          const entry = p.volume.byMuscle.find((x) => x.muscleGroupId === m.id);
                          const val =
                            volumeMode === 'fractional'
                              ? (entry?.totalSets ?? 0)
                              : (entry?.directSets ?? 0);
                          const status =
                            volumeMode === 'fractional'
                              ? (entry?.statusTotal ?? 'below')
                              : (entry?.statusDirect ?? 'below');
                          const badgeClass =
                            status === 'optimal'
                              ? 'bg-[var(--success-soft)] text-[var(--success)]'
                              : status === 'above'
                                ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                                : val === 0
                                  ? 'text-[var(--text-muted)]'
                                  : 'bg-[var(--warn-soft)] text-[var(--warn)]';
                          return (
                            <td key={p.id} className="px-4 py-2.5 tabular-nums">
                              <span className={`inline-block rounded-md px-2 py-0.5 font-semibold ${badgeClass}`}>
                                {val}
                              </span>
                              {volumeMode === 'fractional' && entry && entry.secondarySets > 0 && (
                                <span className="ml-1.5 text-[10px] text-[var(--text-muted)]">
                                  ({entry.directSets}+{entry.secondarySets})
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'plans' && (
            <div className="space-y-5">
              {/* Plan Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {plans.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlanId(p.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        activePlan?.id === p.id
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <Dumbbell className="h-3.5 w-3.5" />
                      <span>{p.name}</span>
                      {p.active && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setNewPlanModal(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nova Divisão
                  </button>
                </div>

                {activePlan && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!activePlan.active && (
                      <button
                        type="button"
                        onClick={() => void handleSetActivePlan(activePlan.id)}
                        className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Definir como Ativo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSyncToCalendar(activePlan.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--success)] hover:opacity-90 cursor-pointer"
                    >
                      <CalendarCheck className="h-3.5 w-3.5" />
                      Sincronizar c/ Calendário
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicatePlan(activePlan.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicar
                    </button>
                    {plans.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(activePlan.id)}
                        className="rounded-lg p-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                        title="Excluir divisão"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {activePlan && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Left: Weekly Allocation + Sessions */}
                  <div className="space-y-5 lg:col-span-7">
                    {/* Week Schedule */}
                    <section className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-[var(--text)]">
                            Distribuição Semanal ({activePlan.volume.sessionsPerWeek} treinos/sem)
                          </h3>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Escolha qual sessão cai em cada dia para calcular o volume semanal automático.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                        {WEEK_DAYS.map((d) => {
                          const sid = activePlan.weekSchedule[d.key] || '';
                          return (
                            <label
                              key={d.key}
                              className="flex flex-col gap-1 rounded-lg border border-[var(--border-light)] bg-[var(--bg-subtle)] p-2 text-center"
                            >
                              <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                                {d.short}
                              </span>
                              <select
                                value={sid}
                                onChange={(e) => void handleScheduleChange(d.key, e.target.value)}
                                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-1 py-1 text-[11px] text-[var(--text)]"
                              >
                                <option value="">Off</option>
                                {activePlan.sessions.map((s) => (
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

                    {/* Sessions List */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-[var(--text)]">
                          Sessões da Divisão ({activePlan.sessions.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setSessionModal({ open: true, session: null })}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Nova Sessão
                        </button>
                      </div>

                      {activePlan.sessions.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
                          Nenhuma sessão nesta divisão ainda. Clique em "+ Nova Sessão".
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {activePlan.sessions.map((s) => {
                            const sessionVol = activePlan.volume.bySession.find(
                              (x) => x.sessionId === s.id
                            );
                            return (
                              <div
                                key={s.id}
                                className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xs"
                                style={{ borderTopWidth: 4, borderTopColor: s.color || '#0b8043' }}
                              >
                                <div className="flex items-start justify-between gap-2 border-b border-[var(--border-light)] px-3.5 py-3">
                                  <div>
                                    <h4 className="text-sm font-semibold text-[var(--text)]">
                                      {s.name}
                                    </h4>
                                    <p className="text-[11px] text-[var(--text-secondary)]">
                                      {s.subtitle || `${s.exercises.length} exercícios`} ·{' '}
                                      <strong>{sessionVol?.totalSets ?? 0} séries</strong>
                                      {sessionVol && sessionVol.frequencyPerWeek > 0
                                        ? ` · ${sessionVol.frequencyPerWeek}x/sem`
                                        : ' · não alocado'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setSessionModal({ open: true, session: s })}
                                    className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                                    title="Editar sessão"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <ul className="divide-y divide-[var(--border-light)] px-3.5 py-1 text-xs">
                                  {s.exercises.map((item) => (
                                    <li
                                      key={item.id}
                                      className="flex items-center justify-between gap-2 py-2"
                                    >
                                      <span className="truncate font-medium text-[var(--text)]">
                                        {item.exercise?.name ?? item.exerciseId}
                                      </span>
                                      <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">
                                        <strong>{item.sets}</strong>×{item.repRange}
                                        {item.baseLoadKg !== null ? ` · ${item.baseLoadKg}kg` : ''}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Right: Weekly Volume Analysis */}
                  <div className="lg:col-span-5">
                    <section className="sticky top-4 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-[var(--text)]">
                            Volume Semanal por Músculo
                          </h3>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {volumeMode === 'fractional'
                              ? 'Séries diretas (1.0) + sinergistas (0.5 padrão)'
                              : 'Apenas séries diretas no músculo primário'}
                          </p>
                        </div>
                        <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--primary)]">
                          {activePlan.volume.totalDirectSets} séries/sem
                        </span>
                      </div>

                      {(['upper', 'lower', 'core'] as const).map((region) => {
                        const entries = activePlan.volume.byMuscle.filter(
                          (m) => m.region === region
                        );
                        return (
                          <div key={region} className="space-y-2">
                            <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                              {REGION_LABELS[region]}
                            </div>
                            <div className="space-y-2">
                              {entries.map((entry) => {
                                const val =
                                  volumeMode === 'fractional' ? entry.totalSets : entry.directSets;
                                const status =
                                  volumeMode === 'fractional'
                                    ? entry.statusTotal
                                    : entry.statusDirect;
                                const barColor =
                                  status === 'optimal'
                                    ? '#0b8043'
                                    : status === 'above'
                                      ? '#d93025'
                                      : '#e67c00';
                                const pct = Math.min(
                                  100,
                                  entry.maxSets > 0 ? (val / entry.maxSets) * 100 : 0
                                );
                                return (
                                  <div key={entry.muscleGroupId} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="font-medium text-[var(--text)]">
                                        {entry.muscleName}
                                      </span>
                                      <div className="flex items-center gap-1.5 tabular-nums">
                                        <strong style={{ color: barColor }}>{val}</strong>
                                        {volumeMode === 'fractional' && entry.secondarySets > 0 && (
                                          <span className="text-[10px] text-[var(--text-muted)]">
                                            ({entry.directSets}+{entry.secondarySets})
                                          </span>
                                        )}
                                        <span className="text-[10.5px] text-[var(--text-muted)]">
                                          / {entry.minSets}–{entry.maxSets}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                      <div
                                        className="h-full rounded-full transition-all"
                                        style={{ width: `${pct.toFixed(1)}%`, background: barColor }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </section>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <MuscleTargetsModal
        open={targetsOpen}
        muscles={muscles}
        onClose={() => setTargetsOpen(false)}
        onSave={async (items) => {
          await workoutsApi.updateMuscleTargets(items);
          await loadAll();
          toast('Metas de volume atualizadas');
        }}
      />

      <ExerciseModal
        open={exerciseModal.open}
        exercise={exerciseModal.exercise}
        muscles={muscles}
        onClose={() => setExerciseModal({ open: false, exercise: null })}
        onSave={async (payload) => {
          if (payload.id) {
            await workoutsApi.updateExercise(payload.id, payload);
            toast('Exercício atualizado');
          } else {
            await workoutsApi.createExercise(payload);
            toast('Exercício criado');
          }
          await loadAll();
        }}
        onDelete={async (id) => {
          await workoutsApi.deleteExercise(id);
          await loadAll();
          toast('Exercício excluído');
        }}
      />

      <SessionModal
        open={sessionModal.open}
        session={sessionModal.session}
        exercises={exercises}
        muscles={muscles}
        onClose={() => setSessionModal({ open: false, session: null })}
        onSave={async (payload) => {
          if (!activePlan) return;
          if (payload.sessionId) {
            await workoutsApi.updateSession(payload.sessionId, payload);
            toast('Sessão atualizada');
          } else {
            await workoutsApi.createSession(activePlan.id, payload);
            toast('Nova sessão criada');
          }
          await loadAll();
        }}
        onDelete={async (sid) => {
          await workoutsApi.deleteSession(sid);
          await loadAll();
          toast('Sessão excluída');
        }}
      />

      <Modal
        open={newPlanModal}
        onOpenChange={setNewPlanModal}
        title="Nova Divisão / Plano de Treino"
      >
        <form onSubmit={handleCreatePlan} className="space-y-3.5">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Nome do plano</span>
            <input
              type="text"
              required
              autoFocus
              value={newPlanName}
              onChange={(e) => setNewPlanName(e.target.value)}
              placeholder="Ex.: ABCDE, Full Body 3x, Semana de Deload..."
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Descrição curta</span>
            <input
              type="text"
              value={newPlanSub}
              onChange={(e) => setNewPlanSub(e.target.value)}
              placeholder="Ex.: Foco em hipertrofia de superiores"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewPlanModal(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
            >
              Criar plano
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
