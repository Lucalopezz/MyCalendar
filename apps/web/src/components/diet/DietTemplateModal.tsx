import type { DietGoalType, DietTemplate } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import type { SaveDietTemplatePayload } from '../../hooks/useDietModule';
import { DIET_GOAL_LABELS } from '../../lib/dietHelpers';
import { Modal } from '../ui/Modal';

export interface DietTemplateModalProps {
  open: boolean;
  editing: DietTemplate | null;
  onClose: () => void;
  onSave: (payload: SaveDietTemplatePayload) => Promise<void> | void;
}

/**
 * Modal de criação e edição dos metadados de um template de dieta.
 */
export function DietTemplateModal({ open, editing, onClose, onSave }: DietTemplateModalProps) {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [goalType, setGoalType] = useState<DietGoalType>('cutting');
  const [color, setColor] = useState('#e67c00');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setSubtitle(editing.subtitle);
      setGoalType(editing.goalType);
      setColor(editing.color);
    } else {
      setName('');
      setSubtitle('');
      setGoalType('cutting');
      setColor('#e67c00');
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSave({
      editingId: editing?.id ?? null,
      name: name.trim(),
      subtitle: subtitle.trim(),
      goalType,
      color,
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={editing ? 'Editar template de dieta' : 'Novo template de dieta'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Nome da dieta</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Cutting 2, Reverse Diet 1, Bulking..."
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Subtítulo / objetivo</span>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ex.: +200 kcal em carboidratos nos dias de treino"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Estratégia</span>
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as DietGoalType)}
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {Object.entries(DIET_GOAL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Cor</span>
            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-xs text-[var(--text-secondary)]">{color}</span>
            </div>
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="min-h-[42px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
          >
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
}
