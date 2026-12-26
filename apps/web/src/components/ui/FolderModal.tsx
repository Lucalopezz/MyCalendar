import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from './Modal';

export interface FolderModalEditingFolder {
  id: string;
  name: string;
}

export interface SaveFolderPayload {
  editingId: string | null;
  name: string;
}

export interface FolderModalProps {
  open: boolean;
  editing: FolderModalEditingFolder | null;
  placeholder?: string;
  itemNounPlural: string;
  onClose: () => void;
  onSave: (payload: SaveFolderPayload) => Promise<void> | void;
  onDelete?: (folderId: string) => Promise<void> | void;
}

/**
 * Modal reutilizável para criar, renomear ou excluir uma pasta de organização
 * (1 nível de profundidade) em Treinos ou Dieta.
 */
export function FolderModal({
  open,
  editing,
  placeholder = 'Ex.: Planilhas principais, Bloco atual...',
  itemNounPlural,
  onClose,
  onSave,
  onDelete,
}: FolderModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setSubmitting(false);
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onSave({ editingId: editing?.id ?? null, name: trimmed });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editing || !onDelete || submitting) return;
    setSubmitting(true);
    try {
      await onDelete(editing.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={editing ? 'Editar pasta' : 'Nova pasta'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-[var(--text-secondary)]">
          Organize seus {itemNounPlural} em pastas na barra lateral.
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <span>Nome da pasta</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={placeholder}
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
          />
        </label>

        {editing && onDelete && (
          <div className="rounded-xl border border-[var(--border-light)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
            Ao excluir a pasta, os {itemNounPlural} dentro dela não são apagados — eles voltam para
            fora de pastas.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div>
            {editing && onDelete && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDelete()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Excluir pasta
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="min-h-[42px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {editing ? 'Salvar pasta' : 'Criar pasta'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
