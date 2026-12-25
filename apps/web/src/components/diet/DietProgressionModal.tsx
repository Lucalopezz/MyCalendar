import type { CreateDietProgressionInput, DietTemplate } from '@meu-espaco/shared';
import { TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

interface DietProgressionModalProps {
  open: boolean;
  template: DietTemplate | null;
  onClose: () => void;
  onSave: (payload: CreateDietProgressionInput) => Promise<void>;
}

export function DietProgressionModal({
  open,
  template,
  onClose,
  onSave,
}: DietProgressionModalProps) {
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [baselineLabel, setBaselineLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const isFirstProgression = (template?.revisions.length ?? 0) === 0;

  useEffect(() => {
    if (!open || !template) return;
    const nextNum = template.revisions.length === 0 ? 2 : template.revisions.length + 1;
    setLabel(`Aporte ${nextNum - 1}`);
    setNotes('');
    setBaselineLabel(template.currentStageLabel || 'Fase inicial (base)');
  }, [open, template]);

  if (!template) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setSaving(true);
    try {
      await onSave({
        label: label.trim(),
        notes: notes.trim(),
        ...(isFirstProgression && baselineLabel.trim()
          ? { initialBaselineLabel: baselineLabel.trim() }
          : {}),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Nova progressão / aporte na dieta"
      subtitle="Salva a etapa atual na timeline histórica e inicia a nova fase dentro da mesma dieta."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
            <TrendingUp className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>Estado atual salvo na timeline</span>
          </div>
          <p className="mt-1 tabular-nums">
            <strong>{template.totals.kcal} kcal</strong> · P {template.totals.proteinG}g · C{' '}
            {template.totals.carbsG}g · G {template.totals.fatG}g ({template.perKg.kcal} kcal/kg).
            Depois de confirmar, edite os alimentos/gramas normalmente — a versão anterior já estará
            protegida no histórico!
          </p>
        </div>

        {isFirstProgression && (
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Nome da etapa anterior (salva automaticamente como Etapa #1)</span>
            <input
              type="text"
              value={baselineLabel}
              onChange={(e) => setBaselineLabel(e.target.value)}
              placeholder="Ex.: Fase inicial — Cutting 1"
              className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        )}

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Nome desta nova progressão / aporte</span>
          <input
            type="text"
            required
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Ex.: Incremento 1 (+100g arroz + banana)"
            className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Observações da mudança (opcional)</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: Subindo carboidrato após 4 semanas de platô..."
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        <div className="flex justify-end gap-2 border-t border-[var(--border-light)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Registrando...' : 'Registrar na timeline'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
