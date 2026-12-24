import type { Category } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface SaveTaskPayload {
  title: string;
  duration: number;
  categoryId: string;
  optional: boolean;
}

interface TaskModalProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onSave: (data: SaveTaskPayload) => void;
}

export function TaskModal({ open, categories, onClose, onSave }: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(60);
  const [categoryId, setCategoryId] = useState('estudo');
  const [optional, setOptional] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setDuration(60);
    setCategoryId(categories.find((c) => c.id === 'estudo')?.id || categories[0]?.id || 'estudo');
    setOptional(false);
  }, [open, categories]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({ title: title.trim(), duration: Number(duration) || 60, categoryId, optional });
  };

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()} title="Nova tarefa arrastável">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Nome da tarefa</span>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Estudar Java, Ler livro, Corrida..."
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Duração (minutos)</span>
            <input
              type="number"
              min={10}
              max={480}
              step={5}
              required
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Categoria</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={optional}
            onChange={(e) => setOptional(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--primary)]"
          />
          <span>Marcar como opcional ao soltar na grade</span>
        </label>

        <div className="mt-2 flex justify-end gap-2 border-t border-[var(--border-light)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
          >
            Adicionar
          </button>
        </div>
      </form>
    </Modal>
  );
}
