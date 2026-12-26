import type { DietFolder, DietTemplate } from '@meu-espaco/shared';
import {
  CheckCircle2,
  Copy,
  Eye,
  Folder,
  History,
  Pencil,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { DIET_GOAL_LABELS } from '../../lib/dietHelpers';

export interface DietTemplateBarProps {
  template: DietTemplate;
  displayedStageLabel: string;
  folders: DietFolder[];
  isCurrentSelectionActive: boolean;
  isPreviewingOtherStage: boolean;
  onMarkAsActive: () => void;
  onMoveToFolder: (folderId: string | null) => void;
  onOpenProgression: () => void;
  onOpenTimeline: () => void;
  onEditTemplate: (tpl: DietTemplate) => void;
  onDuplicateTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
}

/**
 * Cabeçalho da dieta selecionada na árvore de pastas, com seletor rápido de pasta,
 * botão verde "Marcar como ativo" e ações de evolução (Nova progressão, Timeline,
 * Editar, Duplicar e Excluir).
 */
export function DietTemplateBar({
  template,
  displayedStageLabel,
  folders,
  isCurrentSelectionActive,
  isPreviewingOtherStage,
  onMarkAsActive,
  onMoveToFolder,
  onOpenProgression,
  onOpenTimeline,
  onEditTemplate,
  onDuplicateTemplate,
  onDeleteTemplate,
}: DietTemplateBarProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: template.color }}
            />
            <h2 className="text-xl font-bold text-[var(--text)]">{template.name}</h2>

            {isCurrentSelectionActive ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--success)]/30 bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ativo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Eye className="h-3.5 w-3.5" />
                {template.active && isPreviewingOtherStage
                  ? `Visualizando: ${displayedStageLabel}`
                  : 'Visualizando'}
              </span>
            )}

            <span className="rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--warn)]">
              {DIET_GOAL_LABELS[template.goalType]}
            </span>
          </div>

          {template.subtitle && (
            <p className="text-sm text-[var(--text-secondary)]">{template.subtitle}</p>
          )}

          {/* Seletor rápido de pasta */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
              <span className="sr-only">Pasta da dieta</span>
              <select
                value={template.folderId ?? ''}
                onChange={(e) => onMoveToFolder(e.target.value || null)}
                className="bg-transparent text-xs font-semibold text-[var(--text)] focus:outline-none cursor-pointer"
                aria-label="Pasta da dieta"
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

        {/* Botão verde "Marcar como ativo" + ações da dieta */}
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
            onClick={onOpenProgression}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3 py-2 text-sm font-semibold text-[var(--primary)] hover:opacity-90 cursor-pointer"
          >
            <TrendingUp className="h-4 w-4" />
            <span>Nova progressão</span>
          </button>

          <button
            type="button"
            onClick={onOpenTimeline}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <History className="h-4 w-4" />
            <span>Timeline ({template.revisions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onEditTemplate(template)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={() => onDuplicateTemplate(template.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Copy className="h-4 w-4" />
            <span>Duplicar</span>
          </button>

          <button
            type="button"
            onClick={() => onDeleteTemplate(template.id)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
            title="Excluir dieta"
          >
            <Trash2 className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
