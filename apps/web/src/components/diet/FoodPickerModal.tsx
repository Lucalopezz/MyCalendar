import type { Food, Recipe } from '@meu-espaco/shared';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { dietApi } from '../../lib/api';
import { Modal } from '../ui/Modal';

export type PickedDietItem =
  | { itemType: 'food'; food: Food; grams: number }
  | { itemType: 'recipe'; recipe: Recipe; servings: number; grams: number };

/**
 * Retorna o selo curto da fonte nutricional de um alimento (TACO, TBCA, Growth ou Personalizado)
 * para exibição consistente em listas, buscas e badges da dieta.
 */
export function getFoodSourceLabel(food: Food): string {
  if (food.source === 'taco') return 'TACO (UNICAMP)';
  const notes = food.notes || '';
  if (notes.includes('TBCA')) return 'TBCA (USP)';
  if (notes.includes('Growth')) return 'Growth';
  return 'Personalizado';
}

interface FoodPickerModalProps {
  open: boolean;
  allowRecipes?: boolean;
  recipes?: Recipe[];
  title?: string;
  onClose: () => void;
  onPick: (item: PickedDietItem) => void;
}

export function FoodPickerModal({
  open,
  allowRecipes = true,
  recipes = [],
  title = 'Adicionar alimento (TACO / TBCA / Meus)',
  onClose,
  onPick,
}: FoodPickerModalProps) {
  const [tab, setTab] = useState<'foods' | 'recipes'>('foods');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [gramsByFood, setGramsByFood] = useState<Record<string, number>>({});
  const [servingsByRecipe, setServingsByRecipe] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    setTab('foods');
    setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open || tab !== 'foods') return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      dietApi
        .searchFoods({ q: query.trim() || undefined, limit: 40 })
        .then((rows) => {
          if (!cancelled) setResults(rows);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, tab, query]);

  const filteredRecipes = recipes.filter((r) =>
    !query.trim() ? true : r.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()} title={title} maxWidth="sm:max-w-2xl">
      <div className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {allowRecipes && (
            <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-sm">
              <button
                type="button"
                onClick={() => setTab('foods')}
                className={`min-h-[36px] rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  tab === 'foods'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Alimentos
              </button>
              <button
                type="button"
                onClick={() => setTab('recipes')}
                className={`min-h-[36px] rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  tab === 'recipes'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Receitas ({recipes.length})
              </button>
            </div>
          )}

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'foods'
                  ? 'Buscar sem acento (ex.: frango, arroz, feijao, tapioca, whey)...'
                  : 'Buscar receita / marmita...'
              }
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
        </div>

        <div className="max-h-[55dvh] space-y-2 overflow-y-auto pr-1">
          {tab === 'foods' ? (
            loading ? (
              <div className="py-10 text-center text-sm text-[var(--text-muted)]">Buscando...</div>
            ) : results.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--text-muted)]">
                Nenhum alimento encontrado para "{query}".
              </div>
            ) : (
              results.map((food) => {
                const grams = gramsByFood[food.id] ?? food.servingSizeG ?? 100;
                const factor = grams / 100;
                const srcLabel = getFoodSourceLabel(food);
                return (
                  <div
                    key={food.id}
                    className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-light)] bg-[var(--bg)] p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--text)]">{food.name}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            food.source === 'taco'
                              ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                          }`}
                        >
                          {srcLabel}
                        </span>
                      </div>
                      <div className="mt-1 text-xs tabular-nums text-[var(--text-secondary)]">
                        <strong>{Math.round(food.kcal * factor)} kcal</strong> · P{' '}
                        {(food.proteinG * factor).toFixed(1)}g · C{' '}
                        {(food.carbsG * factor).toFixed(1)}g · G {(food.fatG * factor).toFixed(1)}g
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        min={1}
                        step={5}
                        value={grams}
                        onChange={(e) =>
                          setGramsByFood((prev) => ({
                            ...prev,
                            [food.id]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="min-h-[40px] w-20 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1 text-center text-sm font-semibold text-[var(--text)]"
                      />
                      <span className="text-xs text-[var(--text-muted)]">g</span>
                      <button
                        type="button"
                        onClick={() => onPick({ itemType: 'food', food, grams })}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        Adicionar
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : filteredRecipes.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              Nenhuma receita cadastrada ainda.
            </div>
          ) : (
            filteredRecipes.map((rec) => {
              const servings = servingsByRecipe[rec.id] ?? 1;
              const grams = Math.round((rec.totalGrams / rec.servings) * servings);
              return (
                <div
                  key={rec.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-light)] bg-[var(--bg)] p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[var(--text)]">{rec.name}</div>
                    <div className="mt-1 text-xs tabular-nums text-[var(--text-secondary)]">
                      {Math.round(rec.perServing.kcal * servings)} kcal · P{' '}
                      {(rec.perServing.proteinG * servings).toFixed(1)}g · C{' '}
                      {(rec.perServing.carbsG * servings).toFixed(1)}g · G{' '}
                      {(rec.perServing.fatG * servings).toFixed(1)}g · ~{grams}g
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <input
                      type="number"
                      min={0.25}
                      step={0.25}
                      value={servings}
                      onChange={(e) =>
                        setServingsByRecipe((prev) => ({
                          ...prev,
                          [rec.id]: Math.max(0.25, Number(e.target.value) || 1),
                        }))
                      }
                      className="min-h-[40px] w-20 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-1 text-center text-sm font-semibold text-[var(--text)]"
                    />
                    <span className="text-xs text-[var(--text-muted)]">porção</span>
                    <button
                      type="button"
                      onClick={() => onPick({ itemType: 'recipe', recipe: rec, servings, grams })}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
