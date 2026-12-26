import type { PlanVolumeSummary, WorkoutVolumeLayer } from '@meu-espaco/shared';
import type { WorkoutPlanWithVolume } from '../../lib/api';
import {
  WORKOUT_REGION_LABELS,
  WORKOUT_VOLUME_STATUS_META,
  type WorkoutVolumeMode,
} from '../../lib/workoutVolumeMeta';

export interface WorkoutVolumePanelProps {
  plan: WorkoutPlanWithVolume;
  viewedLayer: WorkoutVolumeLayer | null;
  viewedVolume: PlanVolumeSummary;
  volumeMode: WorkoutVolumeMode;
}

/**
 * Painel lateral de análise de volume semanal por grupamento muscular,
 * comparando séries efetivas da camada visualizada contra as faixas-alvo e a Camada 1 (Base).
 */
export function WorkoutVolumePanel({
  plan,
  viewedLayer,
  viewedVolume,
  volumeMode,
}: WorkoutVolumePanelProps) {
  return (
    <section className="sticky top-4 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">Volume semanal por músculo</h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {volumeMode === 'fractional'
              ? 'Séries diretas (1.0) + sinergistas (0.5 padrão)'
              : 'Apenas séries diretas no músculo primário'}
            {viewedLayer ? ` · ${viewedLayer.name}` : ' · Camada 1 (Base)'}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-bold text-[var(--primary)]">
          {viewedVolume.totalDirectSets} séries/sem
        </span>
      </div>

      {(['upper', 'lower', 'core'] as const).map((region) => {
        const entries = viewedVolume.byMuscle.filter((m) => m.region === region);
        return (
          <div key={region} className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {WORKOUT_REGION_LABELS[region]}
            </div>
            <div className="space-y-3">
              {entries.map((entry) => {
                const baseEntry = plan.baseVolume.byMuscle.find(
                  (b) => b.muscleGroupId === entry.muscleGroupId
                );
                const val = volumeMode === 'fractional' ? entry.totalSets : entry.directSets;
                const baseVal =
                  volumeMode === 'fractional'
                    ? (baseEntry?.totalSets ?? val)
                    : (baseEntry?.directSets ?? val);
                const deltaFromBase = Math.round((val - baseVal) * 100) / 100;
                const statusKey =
                  volumeMode === 'fractional' ? entry.statusTotal : entry.statusDirect;
                const st = WORKOUT_VOLUME_STATUS_META[statusKey];
                const pct = Math.min(100, entry.maxSets > 0 ? (val / entry.maxSets) * 100 : 0);
                return (
                  <div key={entry.muscleGroupId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-[var(--text)]">{entry.muscleName}</span>
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <strong style={{ color: st.bar }}>{val}</strong>
                        {deltaFromBase !== 0 && (
                          <span className="rounded bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--primary)]">
                            {deltaFromBase > 0 ? `+${deltaFromBase}` : deltaFromBase}
                          </span>
                        )}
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
  );
}
