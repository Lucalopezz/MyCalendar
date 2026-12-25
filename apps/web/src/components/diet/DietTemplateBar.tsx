import type { DietTemplate } from '@meu-espaco/shared';
import { CheckCircle2, Copy, History, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';

export interface DietTemplateBarProps {
  templates: DietTemplate[];
  activeTemplate: DietTemplate | null;
  onSelectTemplate: (id: string) => void;
  onCreateTemplate: () => void;
  onSetActive: (id: string) => void;
  onOpenProgression: () => void;
  onOpenTimeline: () => void;
  onEditTemplate: (tpl: DietTemplate) => void;
  onDuplicateTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
}

/**
 * Barra superior de seleção de templates de dieta e ações de evolução
 * (Vigente, Nova progressão, Timeline, Editar, Duplicar e Excluir).
 */
export function DietTemplateBar({
  templates,
  activeTemplate,
  onSelectTemplate,
  onCreateTemplate,
  onSetActive,
  onOpenProgression,
  onOpenTimeline,
  onEditTemplate,
  onDuplicateTemplate,
  onDeleteTemplate,
}: DietTemplateBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {templates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onSelectTemplate(tpl.id)}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition cursor-pointer ${
              activeTemplate?.id === tpl.id
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tpl.color }} />
            <span>{tpl.name}</span>
            <span className="text-xs font-normal opacity-80">{tpl.totals.kcal} kcal</span>
            {tpl.active && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                <CheckCircle2 className="h-3 w-3" />
                Vigente
              </span>
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={onCreateTemplate}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova dieta
        </button>
      </div>

      {activeTemplate && (
        <div className="flex flex-wrap items-center gap-2">
          {!activeTemplate.active && (
            <button
              type="button"
              onClick={() => onSetActive(activeTemplate.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--success)]/40 bg-[var(--success-soft)] px-3.5 py-2 text-sm font-semibold text-[var(--success)] hover:opacity-90 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Definir como vigente
            </button>
          )}
          <button
            type="button"
            onClick={onOpenProgression}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3 py-2 text-sm font-semibold text-[var(--primary)] hover:opacity-90 cursor-pointer"
          >
            <TrendingUp className="h-4 w-4" />
            Nova progressão
          </button>
          <button
            type="button"
            onClick={onOpenTimeline}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <History className="h-4 w-4" />
            Timeline ({activeTemplate.revisions.length})
          </button>
          <button
            type="button"
            onClick={() => onEditTemplate(activeTemplate)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
            Editar
          </button>
          <button
            type="button"
            onClick={() => onDuplicateTemplate(activeTemplate.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Copy className="h-4 w-4" />
            Duplicar
          </button>
          <button
            type="button"
            onClick={() => onDeleteTemplate(activeTemplate.id)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
            title="Excluir dieta"
          >
            <Trash2 className="h-4.5 w-4.5" />
          </button>
        </div>
      )}
    </div>
  );
}
