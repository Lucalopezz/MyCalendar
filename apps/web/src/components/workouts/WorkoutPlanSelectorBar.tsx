import type { WorkoutFolder } from '@meu-espaco/shared';
import { CalendarCheck, CheckCircle2, Copy, Eye, Folder, Pencil, Trash2 } from 'lucide-react';
import type { WorkoutPlanWithVolume } from '../../lib/api';

export interface WorkoutPlanSelectorBarProps {
  plan: WorkoutPlanWithVolume;
  folders: WorkoutFolder[];
  totalPlans: number;
  isCurrentSelectionActive: boolean;
  isPreviewingOtherLayer: boolean;
  viewedLayerName: string;
  onMarkAsActive: () => void;
  onMoveToFolder: (folderId: string | null) => void;
  onEditPlan: () => void;
  onSyncCalendar: (planId: string) => void;
  onDuplicate: (planId: string) => void;
  onDelete: (planId: string) => void;
}

/**
 * Cabeçalho do plano de treino selecionado na árvore de pastas, com seletor rápido
 * de pasta, botão verde "Marcar como ativo" e ações da divisão.
 */
export function WorkoutPlanSelectorBar({
  plan,
  folders,
  totalPlans,
  isCurrentSelectionActive,
  isPreviewingOtherLayer,
  viewedLayerName,
  onMarkAsActive,
  onMoveToFolder,
  onEditPlan,
  onSyncCalendar,
  onDuplicate,
  onDelete,
}: WorkoutPlanSelectorBarProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-[var(--text)]">{plan.name}</h2>

            {isCurrentSelectionActive ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--success)]/30 bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ativo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Eye className="h-3.5 w-3.5" />
                {plan.active && isPreviewingOtherLayer
                  ? `Visualizando: ${viewedLayerName}`
                  : 'Visualizando'}
              </span>
            )}
          </div>

          {plan.subtitle && (
            <p className="text-sm text-[var(--text-secondary)]">{plan.subtitle}</p>
          )}

          {/* Seletor rápido de pasta */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
              <span className="sr-only">Pasta do treino</span>
              <select
                value={plan.folderId ?? ''}
                onChange={(e) => onMoveToFolder(e.target.value || null)}
                className="bg-transparent text-xs font-semibold text-[var(--text)] focus:outline-none cursor-pointer"
                aria-label="Pasta do treino"
              >
                <option value="">Sem pasta</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Botão verde "Marcar como ativo" + ações secundárias */}
        <div className="flex flex-wrap items-center gap-2">
          {!isCurrentSelectionActive && (
            <button
              type="button"
              onClick={onMarkAsActive}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--success-solid)] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[var(--success-solid-hover)] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Marcar como ativo</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSyncCalendar(plan.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <CalendarCheck className="h-4 w-4 text-[var(--primary)]" />
            <span>Sincronizar</span>
          </button>

          <button
            type="button"
            onClick={onEditPlan}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={() => onDuplicate(plan.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Copy className="h-4 w-4" />
            <span>Duplicar</span>
          </button>

          {totalPlans > 1 && (
            <button
              type="button"
              onClick={() => onDelete(plan.id)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              title="Excluir divisão"
            >
              <Trash2 className="h-4.5 w-4.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
