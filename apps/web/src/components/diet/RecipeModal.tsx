import type { Recipe, RecipeIngredientInput } from '@meu-espaco/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { FoodPickerModal, type PickedDietItem } from './FoodPickerModal';

interface DraftIngredient {
  foodId: string;
  foodName: string;
  grams: number;
}

export interface SaveRecipePayload {
  id?: string;
  name: string;
  category: string;
  servings: number;
  notes: string;
  ingredients: RecipeIngredientInput[];
}

interface RecipeModalProps {
  open: boolean;
  recipe: Recipe | null;
  onClose: () => void;
  onSave: (payload: SaveRecipePayload) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function RecipeModal({ open, recipe, onClose, onSave, onDelete }: RecipeModalProps) {
  const isEdit = Boolean(recipe);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Marmita / Receita');
  const [servings, setServings] = useState(1);
  const [notes, setNotes] = useState('');
  const [ingredients, setIngredients] = useState<DraftIngredient[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (recipe) {
      setName(recipe.name);
      setCategory(recipe.category);
      setServings(recipe.servings);
      setNotes(recipe.notes || '');
      setIngredients(
        recipe.ingredients.map((i) => ({
          foodId: i.foodId,
          foodName: i.foodName,
          grams: i.grams,
        }))
      );
    } else {
      setName('');
      setCategory('Marmita / Receita');
      setServings(1);
      setNotes('');
      setIngredients([]);
    }
  }, [open, recipe]);

  const handlePick = (picked: PickedDietItem) => {
    if (picked.itemType !== 'food') return;
    setIngredients((prev) => [
      ...prev,
      { foodId: picked.food.id, foodName: picked.food.name, grams: picked.grams },
    ]);
    setPickerOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || ingredients.length === 0) return;
    setSaving(true);
    try {
      await onSave({
        id: recipe?.id,
        name: name.trim(),
        category: category.trim() || 'Marmita / Receita',
        servings: Math.max(0.5, Number(servings) || 1),
        notes: notes.trim(),
        ingredients: ingredients.map((i) => ({ foodId: i.foodId, grams: i.grams })),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onOpenChange={(v) => !v && onClose()}
        title={isEdit ? 'Editar Receita / Marmita' : 'Nova Receita / Marmita Composta'}
        subtitle="Combine alimentos da TACO ou personalizados — os macros por porção e 100g são calculados automaticamente."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Nome da receita / marmita</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Marmita Carne Moída + Arroz + Brócolis"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Rendimento (porções)</span>
              <input
                type="number"
                min={0.5}
                step={0.5}
                required
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
              <span>Categoria</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text)]">
                Ingredientes ({ingredients.length})
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar ingrediente
              </button>
            </div>

            {ingredients.length === 0 ? (
              <p className="py-3 text-center text-xs text-[var(--text-muted)]">
                Adicione pelo menos um ingrediente para calcular os macros.
              </p>
            ) : (
              <div className="space-y-1.5">
                {ingredients.map((ing, idx) => (
                  <div
                    key={`${ing.foodId}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
                  >
                    <span className="flex-1 truncate font-medium text-[var(--text)]">
                      {ing.foodName}
                    </span>
                    <input
                      type="number"
                      min={1}
                      step={5}
                      value={ing.grams}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, grams: Math.max(1, Number(e.target.value) || 1) } : x
                          )
                        )
                      }
                      className="w-16 rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-center text-xs text-[var(--text)]"
                    />
                    <span className="text-[11px] text-[var(--text-muted)]">g</span>
                    <button
                      type="button"
                      onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Observações</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Rende 4 marmitas para a semana"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>

          <div className="flex items-center justify-between border-t border-[var(--border-light)] pt-3">
            <div>
              {isEdit && recipe && onDelete && (
                <button
                  type="button"
                  onClick={() => void onDelete(recipe.id).then(onClose)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                >
                  Excluir receita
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
                disabled={saving || ingredients.length === 0}
                className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar receita'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <FoodPickerModal
        open={pickerOpen}
        allowRecipes={false}
        title="Escolher Ingrediente (Tabela TACO / Personalizados)"
        onClose={() => setPickerOpen(false)}
        onPick={handlePick}
      />
    </>
  );
}
