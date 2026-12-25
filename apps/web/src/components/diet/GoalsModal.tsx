import type { NutritionGoals } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface SaveGoalsPayload {
  bodyWeightKg: number;
  targetKcal: number;
  proteinPerKg: number;
  carbsPerKg: number;
  fatPerKg: number;
  fiberG: number;
}

interface GoalsModalProps {
  open: boolean;
  goals: NutritionGoals | null;
  onClose: () => void;
  onSave: (patch: SaveGoalsPayload) => Promise<void>;
}

export function GoalsModal({ open, goals, onClose, onSave }: GoalsModalProps) {
  const [bodyWeightKg, setBodyWeightKg] = useState(75);
  const [targetKcal, setTargetKcal] = useState(2200);
  const [proteinPerKg, setProteinPerKg] = useState(2.0);
  const [carbsPerKg, setCarbsPerKg] = useState(3.0);
  const [fatPerKg, setFatPerKg] = useState(0.8);
  const [fiberG, setFiberG] = useState(30);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !goals) return;
    setBodyWeightKg(goals.bodyWeightKg);
    setTargetKcal(goals.targetKcal);
    setProteinPerKg(goals.proteinPerKg);
    setCarbsPerKg(goals.carbsPerKg);
    setFatPerKg(goals.fatPerKg);
    setFiberG(goals.fiberG);
  }, [open, goals]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ bodyWeightKg, targetKcal, proteinPerKg, carbsPerKg, fatPerKg, fiberG });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const estP = Math.round(bodyWeightKg * proteinPerKg);
  const estC = Math.round(bodyWeightKg * carbsPerKg);
  const estF = Math.round(bodyWeightKg * fatPerKg);
  const estKcal = estP * 4 + estC * 4 + estF * 9;

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Perfil Corporal & Metas Nutricionais"
      subtitle="Peso corporal sincronizado com o Perfil (Mifflin-St Jeor) no topo da tela — usado em toda a aplicação."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Peso corporal (kg)</span>
            <input
              type="number"
              min={30}
              max={250}
              step={0.5}
              required
              value={bodyWeightKg}
              onChange={(e) => setBodyWeightKg(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Meta diária (kcal)</span>
            <input
              type="number"
              min={800}
              max={7000}
              step={50}
              required
              value={targetKcal}
              onChange={(e) => setTargetKcal(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Prot (g/kg)</span>
            <input
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={proteinPerKg}
              onChange={(e) => setProteinPerKg(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Carb (g/kg)</span>
            <input
              type="number"
              min={0}
              max={10}
              step={0.1}
              value={carbsPerKg}
              onChange={(e) => setCarbsPerKg(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Gord (g/kg)</span>
            <input
              type="number"
              min={0}
              max={3}
              step={0.1}
              value={fatPerKg}
              onChange={(e) => setFatPerKg(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Fibras (g)</span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={fiberG}
              onChange={(e) => setFiberG(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
          Equivalente diário: <strong className="text-[#1a73e8]">{estP}g Prot</strong> ·{' '}
          <strong className="text-[#e67c00]">{estC}g Carb</strong> ·{' '}
          <strong className="text-[#7c3aed]">{estF}g Gord</strong> (≈{' '}
          <strong className="text-[var(--text)]">{estKcal} kcal</strong>)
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
