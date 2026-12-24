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
  core: 'Core e lombar',
};

const STATUS_META = {
  optimal: {
    label: 'Ideal',
    bar: '#0b8043',
    badge: 'bg-[var(--success-soft)] text-[var(--success)]',
  },
  below: {
    label: 'Abaixo',
    bar: '#c76b00',
    badge: 'bg-[var(--warn-soft)] text-[var(--warn)]',
  },
  above: {
    label: 'Acima',
    bar: '#c92a2a',
    badge: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  },
} as const;

export function WorkoutsModule({ syncTick }: WorkoutsModuleProps) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<WorkoutsTab>('plans');
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [plans, setPlans] = useState<WorkoutPlanWithVolume[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [volumeMode, setVolumeMode] = useState<'fractional' | 'direct'>('fractional');
  const [loading, setLoading] = useState(true);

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
      toast('Divisão definida como ativa');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleSyncToCalendar = async (planId: string) => {
    try {
      await integrationApi.syncFromWorkoutPlan(planId);
      toast('Sessões sincronizadas com a aba Semana do Calendário!');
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
      toast('Divisão excluída');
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
      <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
        Carregando módulo de treinos...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Sub-header */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
          {(
            [
              ['plans', 'Planos e volume'],
              ['compare', 'Comparar divisões'],
              ['exercises', `Catálogo (${exercises.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSubTab(k)}
              className={`min-h-[36px] shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition cursor-pointer ${
                subTab === k
                  ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab !== 'exercises' && (
            <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => setVolumeMode('fractional')}
                className={`min-h-[34px] rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  volumeMode === 'fractional'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Fracionado (1.0 + 0.5)
              </button>
              <button
                type="button"
                onClick={() => setVolumeMode('direct')}
                className={`min-h-[34px] rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  volumeMode === 'direct'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Só direto (1.0)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setTargetsOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Metas</span>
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
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[var(--text)]">
                  Comparação de divisões por grupamento muscular
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Modo ativo:{' '}
                  <strong>
                    {volumeMode === 'fractional'
                      ? 'Total fracionado (Primário 1.0 + Secundário 0.5)'
                      : 'Apenas séries diretas (Primário 1.0)'}
                  </strong>
                </p>
              </div>

              {/* Mobile comparison cards (< md) */}
              <div className="space-y-3 md:hidden">
                {muscles.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-base font-bold text-[var(--text)]">{m.name}</h3>
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        Meta: {m.minSets}–{m.maxSets} séries
                      </span>
                    </div>
                    <div className="space-y-2">
                      {plans.map((p) => {
                        const entry = p.volume.byMuscle.find((x) => x.muscleGroupId === m.id);
                        const val =
                          volumeMode === 'fractional'
                            ? (entry?.totalSets ?? 0)
                            : (entry?.directSets ?? 0);
                        const st =
                          STATUS_META[
                            volumeMode === 'fractional'
                              ? (entry?.statusTotal ?? 'below')
                              : (entry?.statusDirect ?? 'below')
                          ];
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg)] px-3 py-2 text-sm"
                          >
                            <span className="truncate font-medium text-[var(--text-secondary)]">
                              {p.name}
                            </span>
                            <div className="flex shrink-0 items-center gap-2 tabular-nums">
                              <strong className="text-[var(--text)]">{val}</strong>
                              <span
                                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${st.badge}`}
                              >
                                {st.label}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop comparison table (md+) */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      <th className="px-5 py-3.5 font-semibold">Grupamento muscular</th>
                      <th className="px-4 py-3.5 font-semibold">Meta</th>
                      {plans.map((p) => (
                        <th key={p.id} className="px-4 py-3.5 font-semibold">
                          <div className="flex items-center gap-2">
                            <span>{p.name}</span>
                            {p.active && (
                              <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-xs text-[var(--success)]">
                                Ativo
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
                            {p.volume.sessionsPerWeek}x/sem · {p.volume.totalDirectSets} séries
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-light)]">
                    {muscles.map((m) => (
                      <tr key={m.id} className="hover:bg-[var(--bg-subtle)]/70">
                        <td className="px-5 py-3 font-semibold text-[var(--text)]">{m.name}</td>
                        <td className="px-4 py-3 tabular-nums text-[var(--text-secondary)]">
                          {m.minSets}–{m.maxSets}
                        </td>
                        {plans.map((p) => {
                          const entry = p.volume.byMuscle.find((x) => x.muscleGroupId === m.id);
                          const val =
                            volumeMode === 'fractional'
                              ? (entry?.totalSets ?? 0)
                              : (entry?.directSets ?? 0);
                          const st =
                            STATUS_META[
                              volumeMode === 'fractional'
                                ? (entry?.statusTotal ?? 'below')
                                : (entry?.statusDirect ?? 'below')
                            ];
                          return (
                            <td key={p.id} className="px-4 py-3 tabular-nums">
                              <span
                                className={`inline-block rounded-lg px-2.5 py-0.5 font-bold ${
                                  val === 0 ? 'text-[var(--text-muted)]' : st.badge
                                }`}
                              >
                                {val}
                              </span>
                              {volumeMode === 'fractional' && entry && entry.secondarySets > 0 && (
                                <span className="ml-1.5 text-xs text-[var(--text-muted)]">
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
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  {plans.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlanId(p.id)}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition cursor-pointer ${
                        activePlan?.id === p.id
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <Dumbbell className="h-4 w-4 shrink-0" />
                      <span>{p.name}</span>
                      {p.active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setNewPlanModal(true)}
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
                        onClick={() => void handleSetActivePlan(activePlan.id)}
                        className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Definir como ativo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSyncToCalendar(activePlan.id)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--success-soft)] px-3.5 py-2 text-sm font-semibold text-[var(--success)] hover:opacity-90 cursor-pointer"
                    >
                      <CalendarCheck className="h-4 w-4" />
                      Sincronizar calendário
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicatePlan(activePlan.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Copy className="h-4 w-4" />
                      Duplicar
                    </button>
                    {plans.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(activePlan.id)}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                        title="Excluir divisão"
                      >
                        <Trash2 className="h-4.5 w-4.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {activePlan && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  {/* Left: Weekly Allocation + Sessions */}
                  <div className="space-y-6 xl:col-span-7">
                    {/* Week Schedule */}
                    <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
                      <div className="mb-4">
                        <h3 className="text-base font-bold text-[var(--text)]">
                          Distribuição semanal ({activePlan.volume.sessionsPerWeek} treinos/sem)
                        </h3>
                        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                          Defina qual sessão acontece em cada dia para recalcular o volume semanal.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
                        {WEEK_DAYS.map((d) => {
                          const sid = activePlan.weekSchedule[d.key] || '';
                          return (
                            <label
                              key={d.key}
                              className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-light)] bg-[var(--bg)] p-2.5 text-center"
                            >
                              <span className="text-xs font-bold text-[var(--text-secondary)]">
                                {d.short}
                              </span>
                              <select
                                value={sid}
                                onChange={(e) => void handleScheduleChange(d.key, e.target.value)}
                                className="min-h-[38px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-1.5 py-1 text-xs font-medium text-[var(--text)]"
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
                    <section className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[var(--text)]">
                          Sessões da divisão ({activePlan.sessions.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setSessionModal({ open: true, session: null })}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          Nova sessão
                        </button>
                      </div>

                      {activePlan.sessions.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">
                          Nenhuma sessão nesta divisão ainda. Clique em "+ Nova sessão".
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {activePlan.sessions.map((s) => {
                            const sessionVol = activePlan.volume.bySession.find(
                              (x) => x.sessionId === s.id
                            );
                            return (
                              <div
                                key={s.id}
                                className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xs"
                                style={{ borderTopWidth: 4, borderTopColor: s.color || '#0b8043' }}
                              >
                                <div className="flex items-start justify-between gap-2 border-b border-[var(--border-light)] px-4 py-3.5">
                                  <div>
                                    <h4 className="text-base font-bold text-[var(--text)]">
                                      {s.name}
                                    </h4>
                                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                      <strong>{sessionVol?.totalSets ?? 0} séries</strong> ·{' '}
                                      {s.exercises.length} exercícios
                                      {sessionVol && sessionVol.frequencyPerWeek > 0
                                        ? ` · ${sessionVol.frequencyPerWeek}x/sem`
                                        : ' · não alocado'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setSessionModal({ open: true, session: s })}
                                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                                    title="Editar sessão"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                </div>

                                <ul className="divide-y divide-[var(--border-light)] px-4 py-1 text-sm">
                                  {s.exercises.map((item) => (
                                    <li key={item.id} className="py-3">
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="font-medium text-[var(--text)]">
                                          {item.exercise?.name ?? item.exerciseId}
                                        </span>
                                        <span className="shrink-0 rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--text)]">
                                          {item.sets} × {item.repRange}
                                          {item.baseLoadKg !== null ? ` · ${item.baseLoadKg}kg` : ''}
                                        </span>
                                      </div>
                                      {item.notes && (
                                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                                          {item.notes}
                                        </p>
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
                  </div>

                  {/* Right: Weekly Volume Analysis */}
                  <div className="xl:col-span-5">
                    <section className="sticky top-4 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-[var(--text)]">
                            Volume semanal por músculo
                          </h3>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {volumeMode === 'fractional'
                              ? 'Séries diretas (1.0) + sinergistas (0.5 padrão)'
                              : 'Apenas séries diretas no músculo primário'}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-bold text-[var(--primary)]">
                          {activePlan.volume.totalDirectSets} séries/sem
                        </span>
                      </div>

                      {(['upper', 'lower', 'core'] as const).map((region) => {
                        const entries = activePlan.volume.byMuscle.filter(
                          (m) => m.region === region
                        );
                        return (
                          <div key={region} className="space-y-3">
                            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                              {REGION_LABELS[region]}
                            </div>
                            <div className="space-y-3">
                              {entries.map((entry) => {
                                const val =
                                  volumeMode === 'fractional' ? entry.totalSets : entry.directSets;
                                const statusKey =
                                  volumeMode === 'fractional'
                                    ? entry.statusTotal
                                    : entry.statusDirect;
                                const st = STATUS_META[statusKey];
                                const pct = Math.min(
                                  100,
                                  entry.maxSets > 0 ? (val / entry.maxSets) * 100 : 0
                                );
                                return (
                                  <div key={entry.muscleGroupId} className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 text-sm">
                                      <span className="font-medium text-[var(--text)]">
                                        {entry.muscleName}
                                      </span>
                                      <div className="flex items-center gap-2 tabular-nums">
                                        <strong style={{ color: st.bar }}>{val}</strong>
                                        {volumeMode === 'fractional' && entry.secondarySets > 0 && (
                                          <span className="text-xs text-[var(--text-muted)]">
                                            ({entry.directSets}+{entry.secondarySets})
                                          </span>
                                        )}
                                        <span className="text-xs text-[var(--text-muted)]">
                                          / {entry.minSets}–{entry.maxSets}
                                        </span>
                                        <span
                                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${st.badge}`}
                                        >
                                          {st.label}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                      <div
                                        className="h-full rounded-full transition-all"
                                        style={{ width: `${pct.toFixed(1)}%`, background: st.bar }}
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
        title="Nova divisão / plano de treino"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Nome do plano</span>
            <input
              type="text"
              required
              autoFocus
              value={newPlanName}
              onChange={(e) => setNewPlanName(e.target.value)}
              placeholder="Ex.: ABCDE, Full Body 3x, Semana de Deload..."
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Descrição curta</span>
            <input
              type="text"
              value={newPlanSub}
              onChange={(e) => setNewPlanSub(e.target.value)}
              placeholder="Ex.: Foco em hipertrofia de costas"
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewPlanModal(false)}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
            >
              Criar plano
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
