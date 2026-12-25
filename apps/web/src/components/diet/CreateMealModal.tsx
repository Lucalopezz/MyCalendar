import { Utensils } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../ui/Modal';

export interface CreateMealModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, suggestedTime: string) => Promise<void> | void;
}

/**
 * Modal de adição de uma nova refeição ao template de dieta ativo.
 */
export function CreateMealModal({ open, onClose, onCreate }: CreateMealModalProps) {
  const [name, setName] = useState('');
  const [time, setTime] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim(), time);
    setName('');
    setTime('');
  };

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()} title="Nova refeição">
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Nome da refeição</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Pré-treino, Pós-treino, Ceia..."
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Horário sugerido no calendário (opcional)</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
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
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
          >
            <Utensils className="h-4 w-4" />
            Adicionar
          </button>
        </div>
      </form>
    </Modal>
  );
}
