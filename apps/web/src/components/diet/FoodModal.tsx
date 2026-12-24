import type { Food } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface SaveFoodPayload {
  id?: string;
  name: string;
  category: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  servingSizeG: number;
  servingLabel: string;
  notes: string;
}

interface FoodModalProps {
  open: boolean;
  food: Food | null;
  onClose: () => void;
  onSave: (payload: SaveFoodPayload) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function FoodModal({ open, food, onClose, onSave, onDelete }: FoodModalProps) {
  const isEdit = Boolean(food);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Personalizado');
  const [kcal, setKcal] = useState(0);
  const [proteinG, setProteinG] = useState(0);
  const [carbsG, setCarbsG] = useState(0);
  const [fatG, setFatG] = useState(0);
  const [fiberG, setFiberG] = useState(0);
  const [servingSizeG, setServingSizeG] = useState(100);
  const [servingLabel, setServingLabel] = useState('100g');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (food) {
      setName(food.name);
      setCategory(food.category);
      setKcal(food.kcal);
      setProteinG(food.proteinG);
      setCarbsG(food.carbsG);
      setFatG(food.fatG);
      setFiberG(food.fiberG);
      setServingSizeG(food.servingSizeG);
      setServingLabel(food.servingLabel);
      setNotes(food.notes || '');
    } else {
      setName('');
      setCategory('Suplementos');
      setKcal(400);
      setProteinG(80);
      setCarbsG(10);
      setFatG(5);
      setFiberG(0);
      setServingSizeG(30);
      setServingLabel('1 scoop (30g)');
      setNotes('');
    }
  }, [open, food]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: food?.id,
        name: name.trim(),
        category: category.trim() || 'Personalizado',
        kcal: Number(kcal) || 0,
        proteinG: Number(proteinG) || 0,
        carbsG: Number(carbsG) || 0,
        fatG: Number(fatG) || 0,
        fiberG: Number(fiberG) || 0,
        servingSizeG: Number(servingSizeG) || 100,
        servingLabel: servingLabel.trim() || '100g',
        notes: notes.trim(),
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
      title={isEdit ? 'Editar Alimento Personalizado' : 'Novo Alimento Personalizado'}
      subtitle="Informe os valores nutricionais referentes a 100g do produto."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Nome</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Whey Growth Chocolate"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Categoria</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Suplementos, Laticínios..."
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(
            [
              ['Kcal / 100g', kcal, setKcal],
              ['Prot (g)', proteinG, setProteinG],
              ['Carb (g)', carbsG, setCarbsG],
              ['Gord (g)', fatG, setFatG],
              ['Fibra (g)', fiberG, setFiberG],
            ] as const
          ).map(([label, val, setter]) => (
            <label
              key={label}
              className="flex flex-col gap-1 text-[11px] font-medium text-[var(--text-secondary)]"
            >
              <span>{label}</span>
              <input
                type="number"
                min={0}
                step={0.1}
                required
                value={val}
                onChange={(e) => setter(Number(e.target.value))}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm text-[var(--text)]"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Porção padrão (g)</span>
            <input
              type="number"
              min={1}
              value={servingSizeG}
              onChange={(e) => setServingSizeG(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Rótulo da porção</span>
            <input
              type="text"
              value={servingLabel}
              onChange={(e) => setServingLabel(e.target.value)}
              placeholder="Ex.: 1 scoop (30g)"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Observações</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        <div className="flex items-center justify-between border-t border-[var(--border-light)] pt-3">
          <div>
            {isEdit && food && onDelete && (
              <button
                type="button"
                onClick={() => void onDelete(food.id).then(onClose)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              >
                Excluir alimento
              </button>
            )}
          </div>
          <div className="flex gap-2">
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
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
