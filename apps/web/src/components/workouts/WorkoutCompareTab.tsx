import type { MuscleGroup } from '@meu-espaco/shared';
import { Check } from 'lucide-react';
import type { WorkoutPlanWithVolume } from '../../lib/api';
import { WORKOUT_VOLUME_STATUS_META, type WorkoutVolumeMode } from '../../lib/workoutVolumeMeta';

export interface WorkoutCompareTabProps {
  plans: WorkoutPlanWithVolume[];
  comparedPlans: WorkoutPlanWithVolume[];
  selectedCompareIds: string[];
  muscles: MuscleGroup[];
  volumeMode: WorkoutVolumeMode;
  onTogglePlan: (planId: string) => void;
  onSelectAll: () => void;
  onSelectTopTwo: () => void;
}

/**
 * Aba de comparação seletiva de divisões de treino por grupamento muscular,
 * com chips de seleção, cards responsivos no mobile e tabela no desktop.
 */
export function WorkoutCompareTab({
  plans,
  comparedPlans,
  selectedCompareIds,
  muscles,
  volumeMode,
  onTogglePlan,
  onSelectAll,
  onSelectTopTwo,
}: WorkoutCompareTabProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[var(--text)]">
              Comparação de divisões por grupamento muscular
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Selecione abaixo quais treinos entram na comparação · Modo:{' '}
              <strong>
                {volumeMode === 'fractional'
                  ? 'Total fracionado (Primário 1.0 + Secundário 0.5)'
                  : 'Apenas séries diretas (Primário 1.0)'}
              </strong>
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onSelectAll}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
            >
              Selecionar todas
            </button>
            {plans.length > 2 && (
              <button
                type="button"
                onClick={onSelectTopTwo}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
              >
                Apenas 2
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plans.map((p) => {
            const selected = selectedCompareIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onTogglePlan(p.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition cursor-pointer ${
                  selected
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    selected
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                      : 'border-[var(--border)]'
                  }`}
                >
                  {selected && <Check className="h-3 w-3" />}
                </span>
                <span>{p.name}</span>
                {p.active && (
                  <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                    Vigente
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {comparedPlans.length < 2 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] p-8 text-center">
          <p className="text-base font-semibold text-[var(--text)]">
            Selecione pelo menos 2 divisões acima para comparar
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Atualmente {comparedPlans.length} de {plans.length} divisão(ões) selecionada(s).
          </p>
        </div>
      ) : (
        <>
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
                  {comparedPlans.map((p) => {
                    const entry = p.volume.byMuscle.find((x) => x.muscleGroupId === m.id);
                    const val =
                      volumeMode === 'fractional'
                        ? (entry?.totalSets ?? 0)
                        : (entry?.directSets ?? 0);
                    const st =
                      WORKOUT_VOLUME_STATUS_META[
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
                          {p.activeLayerName ? ` (${p.activeLayerName})` : ''}
                        </span>
                        <div className="flex shrink-0 items-center gap-2 tabular-nums">
                          <strong className="text-[var(--text)]">{val}</strong>
                          <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${st.badge}`}>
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

          <div className="hidden overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="px-5 py-3.5 font-semibold">Grupamento muscular</th>
                  <th className="px-4 py-3.5 font-semibold">Meta</th>
                  {comparedPlans.map((p) => (
                    <th key={p.id} className="px-4 py-3.5 font-semibold">
                      <div className="flex items-center gap-2">
                        <span>{p.name}</span>
                        {p.active && (
                          <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-xs text-[var(--success)]">
                            Vigente
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">
                        {p.volume.sessionsPerWeek}x/sem · {p.volume.totalDirectSets} séries
                        {p.activeLayerName ? ` · ${p.activeLayerName}` : ''}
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
                    {comparedPlans.map((p) => {
                      const entry = p.volume.byMuscle.find((x) => x.muscleGroupId === m.id);
                      const val =
                        volumeMode === 'fractional'
                          ? (entry?.totalSets ?? 0)
                          : (entry?.directSets ?? 0);
                      const st =
                        WORKOUT_VOLUME_STATUS_META[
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
        </>
      )}
    </div>
  );
}
