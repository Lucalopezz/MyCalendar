import type { PlanVolumeSummary, WorkoutVolumeLayer } from '@meu-espaco/shared';
import { CheckCircle2, Layers, Pencil, Plus } from 'lucide-react';
import type { WorkoutPlanWithVolume } from '../../lib/api';

export interface WorkoutVolumeLayersBarProps {
  plan: WorkoutPlanWithVolume;
  viewedLayerId: string | null;
  viewedLayer: WorkoutVolumeLayer | null;
  viewedVolume: PlanVolumeSummary;
  isPreviewingOtherLayer: boolean;
  onSelectLayer: (layerId: string | null) => void;
  onEditLayer: (layer: WorkoutVolumeLayer) => void;
  onCreateLayer: () => void;
}

/**
 * Barra de pré-visualização e edição das camadas de escalabilidade de volume dentro
 * de um mesmo plano. Clicar em uma camada apenas pré-visualiza o volume e as sessões
 * sem alterar o treino ativo até o usuário acionar "Marcar como ativo".
 */
export function WorkoutVolumeLayersBar({
  plan,
  viewedLayerId,
  viewedLayer,
  viewedVolume,
  isPreviewingOtherLayer,
  onSelectLayer,
  onEditLayer,
  onCreateLayer,
}: WorkoutVolumeLayersBarProps) {
  const deltaVsBase =
    Math.round((viewedVolume.totalDirectSets - plan.baseVolume.totalDirectSets) * 100) / 100;
  const isBasePersistedActive = plan.active && plan.activeLayerId === null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-sm font-bold text-[var(--text)]">
              Camadas de volume desta rotina
            </span>
            {viewedLayer && (
              <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)] tabular-nums">
                {deltaVsBase >= 0 ? `+${deltaVsBase}` : deltaVsBase} séries/sem vs base
              </span>
            )}
          </div>

          {isPreviewingOtherLayer && (
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Pré-visualizando — clique em <strong>Marcar como ativo</strong> para aplicar
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectLayer(null)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
              viewedLayerId === null
                ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-2xs'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <span>Camada 1 — Base ({plan.baseVolume.totalDirectSets}s)</span>
            {isBasePersistedActive && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  viewedLayerId === null
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--success-soft)] text-[var(--success)]'
                }`}
              >
                <CheckCircle2 className="h-2.5 w-2.5" />
                Ativa
              </span>
            )}
          </button>

          {plan.layers.map((layer) => {
            const isViewed = viewedLayerId === layer.id;
            const isPersistedActive = plan.active && plan.activeLayerId === layer.id;
            return (
              <div key={layer.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    isViewed
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-2xs'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span>{layer.name}</span>
                  {isPersistedActive && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isViewed
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--success-soft)] text-[var(--success)]'
                      }`}
                    >
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Ativa
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onEditLayer(layer)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  title={`Editar ${layer.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={onCreateLayer}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-dashed border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova camada
          </button>
        </div>
      </div>
    </div>
  );
}
