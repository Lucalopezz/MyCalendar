import type { WorkoutFolder } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import type { WorkoutPlanWithVolume } from '../../lib/api';
import { Modal } from '../ui/Modal';

export interface SaveWorkoutPlanPayload {
  editingId: string | null;
  name: string;
  subtitle: string;
  folderId: string | null;
}

export interface CreateWorkoutPlanModalProps {
  open: boolean;
  editing: WorkoutPlanWithVolume | null;
  folders: WorkoutFolder[];
  defaultFolderId?: string | null;
  onClose: () => void;
  onSave: (payload: SaveWorkoutPlanPayload) => Promise<void> | void;
}

/**
 * Modal para criação e edição dos metadados de uma divisão / plano de treino,
 * incluindo a escolha da pasta onde ele fica organizado.
 */
export function CreateWorkoutPlanModal({
  open,
  editing,
  folders,
  defaultFolderId = null,
  onClose,
  onSave,
}: CreateWorkoutPlanModalProps) {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [folderId, setFolderId] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setSubtitle(editing.subtitle);
      setFolderId(editing.folderId ?? '');
    } else {
      setName('');
      setSubtitle('');
      setFolderId(defaultFolderId ?? '');
    }
  }, [open, editing, defaultFolderId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSave({
      editingId: editing?.id ?? null,
      name: name.trim(),
      subtitle: subtitle.trim(),
      folderId: folderId || null,
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={editing ? 'Editar divisão / plano de treino' : 'Nova divisão / plano de treino'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Nome do plano</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Upper / Lower, Full Body 3x, Semana de deload..."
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
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Pasta</span>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          >
            <option value="">Sem pasta (raiz)</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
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
            {editing ? 'Salvar alterações' : 'Criar plano'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
