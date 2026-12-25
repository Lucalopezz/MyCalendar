import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface CreateMealAlternativeModalProps {
  open: boolean;
  mealId: string | null;
  defaultName: string;
  onClose: () => void;
  onCreate: (mealId: string, name: string, notes: string) => Promise<void> | void;
}

/**
 * Modal de criação de uma opção equivalente (substitutiva) vinculada a uma refeição.
 */
export function CreateMealAlternativeModal({
  open,
  mealId,
  defaultName,
  onClose,
  onCreate,
}: CreateMealAlternativeModalProps) {
  const [name, setName] = useState(defaultName);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setName(defaultName);
      setNotes('');
    }
  }, [open, defaultName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealId || !name.trim()) return;
    await onCreate(mealId, name.trim(), notes.trim());
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Nova refeição equivalente (substitutiva)"
      subtitle="Fica vinculada à mesma refeição sem somar em duplicidade nos totais diários."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Nome da opção equivalente</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Opção 2 — Tapioca com frango"
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Observações (opcional)</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: Para dias fora de casa"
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
            Criar equivalente
          </button>
        </div>
      </form>
    </Modal>
  );
}
