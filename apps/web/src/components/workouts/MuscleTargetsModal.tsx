import type { MuscleGroup } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

interface MuscleTargetsModalProps {
  open: boolean;
  muscles: MuscleGroup[];
  onClose: () => void;
  onSave: (items: Array<{ id: string; minSets: number; maxSets: number }>) => Promise<void>;
}

export function MuscleTargetsModal({ open, muscles, onClose, onSave }: MuscleTargetsModalProps) {
  const [draft, setDraft] = useState<Array<{ id: string; name: string; minSets: number; maxSets: number }>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(muscles.map((m) => ({ id: m.id, name: m.name, minSets: m.minSets, maxSets: m.maxSets })));
  }, [open, muscles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(draft.map(({ id, minSets, maxSets }) => ({ id, minSets, maxSets })));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Faixas-Alvo de Volume Semanal"
      subtitle="Defina o mínimo e máximo ideal de séries semanais por grupamento muscular."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="divide-y divide-[var(--border-light)] rounded-xl border border-[var(--border)]">
          {draft.map((m, idx) => (
            <div key={m.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs">
              <span className="font-medium text-[var(--text)]">{m.name}</span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[var(--text-secondary)]">
                  <span>Mín</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    value={m.minSets}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setDraft((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, minSets: val } : x))
                      );
                    }}
                    className="w-16 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-center text-xs text-[var(--text)]"
                  />
                </label>
                <label className="flex items-center gap-1 text-[var(--text-secondary)]">
                  <span>Máx</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    value={m.maxSets}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setDraft((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, maxSets: val } : x))
                      );
                    }}
                    className="w-16 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-center text-xs text-[var(--text)]"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Salvando...' : 'Salvar metas'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
