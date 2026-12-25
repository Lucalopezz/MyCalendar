import type { WorkoutVolumeLayer } from '@meu-espaco/shared';
import { Layers, Pencil, Plus } from 'lucide-react';
import type { WorkoutPlanWithVolume } from '../../lib/api';

export interface WorkoutVolumeLayersBarProps {
  plan: WorkoutPlanWithVolume;
  activeLayer: WorkoutVolumeLayer | null;
  onSelectLayer: (layerId: string | null) => void;
  onEditLayer: (layer: WorkoutVolumeLayer) => void;
  onCreateLayer: () => void;
}

/**
 * Barra de seleção e edição das camadas de escalabilidade de volume dentro de um mesmo plano.
 */
export function WorkoutVolumeLayersBar({
  plan,
  activeLayer,
  onSelectLayer,
  onEditLayer,
  onCreateLayer,
}: WorkoutVolumeLayersBarProps) {
  const deltaVsBase =
    Math.round((plan.volume.totalDirectSets - plan.baseVolume.totalDirectSets) * 100) / 100;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--primary)]" />
          <span className="text-sm font-bold text-[var(--text)]">
            Camadas de volume desta rotina
          </span>
          {activeLayer && (
            <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
              +{deltaVsBase} séries/sem vs base
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectLayer(null)}
            className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
              plan.activeLayerId === null
                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            Camada 1 — Base ({plan.baseVolume.totalDirectSets}s)
          </button>

          {plan.layers.map((layer) => {
            const isSelected = plan.activeLayerId === layer.id;
            return (
              <div key={layer.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {layer.name}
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
