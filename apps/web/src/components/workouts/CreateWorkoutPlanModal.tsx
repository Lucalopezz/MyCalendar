import { useState } from 'react';
import { Modal } from '../ui/Modal';

export interface CreateWorkoutPlanModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, subtitle: string) => Promise<void> | void;
}

/**
 * Modal simples para criação de uma nova divisão / plano de treino.
 */
export function CreateWorkoutPlanModal({ open, onClose, onCreate }: CreateWorkoutPlanModalProps) {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim(), subtitle.trim());
    setName('');
    setSubtitle('');
  };

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()} title="Nova divisão / plano de treino">
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Nome do plano</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: ABCDE, Full Body 3x, Semana de Deload..."
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Descrição curta</span>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ex.: Foco em hipertrofia de costas"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>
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
            Criar plano
          </button>
        </div>
      </form>
    </Modal>
  );
}
