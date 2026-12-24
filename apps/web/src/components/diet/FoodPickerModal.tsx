import type { Food, Recipe } from '@meu-espaco/shared';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { dietApi } from '../../lib/api';
import { Modal } from '../ui/Modal';

export type PickedDietItem =
  | { itemType: 'food'; food: Food; grams: number }
  | { itemType: 'recipe'; recipe: Recipe; servings: number; grams: number };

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
  title = 'Adicionar Alimento (Tabela TACO / Personalizados)',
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
    <Modal open={open} onOpenChange={(v) => !v && onClose()} title={title} maxWidth="max-w-2xl">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {allowRecipes && (
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('foods')}
                className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                  tab === 'foods'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Alimentos (TACO + Meus)
              </button>
              <button
                type="button"
                onClick={() => setTab('recipes')}
                className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                  tab === 'recipes'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Receitas / Marmitas ({recipes.length})
              </button>
            </div>
          )}

          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'foods'
                  ? 'Buscar na TACO sem acento (ex.: frango peito, arroz, feijao, whey)...'
                  : 'Buscar receita / marmita...'
              }
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-2 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
        </div>

        <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
          {tab === 'foods' ? (
            loading ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">Buscando...</div>
            ) : results.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                Nenhum alimento encontrado para "{query}".
              </div>
            ) : (
              results.map((food) => {
                const grams = gramsByFood[food.id] ?? food.servingSizeG ?? 100;
                const factor = grams / 100;
                return (
                  <div
                    key={food.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--bg)] px-3 py-2 text-xs hover:border-[var(--border)]"
                  >
                    <div className="min-w-[200px] flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[var(--text)]">{food.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.2 text-[9.5px] font-semibold ${
                            food.source === 'custom'
                              ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          {food.source === 'custom' ? 'Personalizado' : 'TACO'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {Math.round(food.kcal * factor)} kcal · P{' '}
                        {(food.proteinG * factor).toFixed(1)}g · C{' '}
                        {(food.carbsG * factor).toFixed(1)}g · G {(food.fatG * factor).toFixed(1)}g
                        <span className="ml-1.5 text-[var(--text-muted)]">({food.category})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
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
                        className="w-16 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-center text-xs text-[var(--text)]"
                      />
                      <span className="text-[11px] text-[var(--text-muted)]">g</span>
                      <button
                        type="button"
                        onClick={() => onPick({ itemType: 'food', food, grams })}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : filteredRecipes.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              Nenhuma receita encontrada.
            </div>
          ) : (
            filteredRecipes.map((rec) => {
              const servings = servingsByRecipe[rec.id] ?? 1;
              const grams = Math.round((rec.totalGrams / rec.servings) * servings);
              return (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-light)] bg-[var(--bg)] px-3 py-2 text-xs hover:border-[var(--border)]"
                >
                  <div className="min-w-[200px] flex-1">
                    <div className="font-semibold text-[var(--text)]">{rec.name}</div>
                    <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                      {Math.round(rec.perServing.kcal * servings)} kcal · P{' '}
                      {(rec.perServing.proteinG * servings).toFixed(1)}g · C{' '}
                      {(rec.perServing.carbsG * servings).toFixed(1)}g · G{' '}
                      {(rec.perServing.fatG * servings).toFixed(1)}g · ~{grams}g
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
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
                      className="w-16 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-center text-xs text-[var(--text)]"
                    />
                    <span className="text-[11px] text-[var(--text-muted)]">porção</span>
                    <button
                      type="button"
                      onClick={() => onPick({ itemType: 'recipe', recipe: rec, servings, grams })}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Add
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
