import type { Food } from '@meu-espaco/shared';
import { Pencil, Plus, Search } from 'lucide-react';
import { getFoodSourceLabel } from './FoodPickerModal';

export interface DietFoodsCatalogTabProps {
  foods: Food[];
  categories: string[];
  search: string;
  onSearchChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  source: '' | 'taco' | 'custom';
  onSourceChange: (value: '' | 'taco' | 'custom') => void;
  onCreateFood: () => void;
  onEditFood: (food: Food) => void;
}

/**
 * Aba da Tabela TACO e alimentos complementares/personalizados com busca FTS5 e filtros.
 */
export function DietFoodsCatalogTab({
  foods,
  categories,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  source,
  onSourceChange,
  onCreateFood,
  onEditFood,
}: DietFoodsCatalogTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar na TACO / TBCA (sem acento)..."
              className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          >
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={source}
            onChange={(e) => onSourceChange(e.target.value as '' | 'taco' | 'custom')}
            className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          >
            <option value="">Todas as fontes</option>
            <option value="taco">Tabela TACO (597)</option>
            <option value="custom">TBCA / Complementares / Meus</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onCreateFood}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Novo alimento
        </button>
      </div>

      {/* Mobile food cards (< md) */}
      <div className="space-y-2.5 md:hidden">
        {foods.map((f) => {
          const srcLabel = getFoodSourceLabel(f);
          return (
            <div
              key={f.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-base font-semibold text-[var(--text)]">{f.name}</h4>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                        f.source === 'taco'
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                      }`}
                    >
                      {srcLabel}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{f.category}</span>
                  </div>
                </div>
                {f.source === 'custom' && (
                  <button
                    type="button"
                    onClick={() => onEditFood(f)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl bg-[var(--bg)] p-2.5 text-center text-xs tabular-nums">
                <div>
                  <strong className="block text-sm text-[var(--text)]">{f.kcal}</strong>
                  <span className="text-[var(--text-muted)]">kcal</span>
                </div>
                <div>
                  <strong className="block text-sm text-[#1a73e8]">{f.proteinG}g</strong>
                  <span className="text-[var(--text-muted)]">Prot</span>
                </div>
                <div>
                  <strong className="block text-sm text-[#c76b00]">{f.carbsG}g</strong>
                  <span className="text-[var(--text-muted)]">Carb</span>
                </div>
                <div>
                  <strong className="block text-sm text-[#7c3aed]">{f.fatG}g</strong>
                  <span className="text-[var(--text-muted)]">Gord</span>
                </div>
              </div>
              {f.notes && <p className="mt-2 text-xs text-[var(--text-muted)]">{f.notes}</p>}
            </div>
          );
        })}
      </div>

      {/* Desktop food table (md+) */}
      <div className="hidden overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <th className="px-5 py-3.5 font-semibold">Alimento (por 100g)</th>
              <th className="px-4 py-3.5 font-semibold">Fonte</th>
              <th className="px-4 py-3.5 font-semibold">Kcal</th>
              <th className="px-4 py-3.5 font-semibold">Prot</th>
              <th className="px-4 py-3.5 font-semibold">Carb</th>
              <th className="px-4 py-3.5 font-semibold">Gord</th>
              <th className="px-4 py-3.5 font-semibold">Fibra</th>
              <th className="px-4 py-3.5 text-right font-semibold">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-light)]">
            {foods.map((f) => {
              const srcLabel = getFoodSourceLabel(f);
              return (
                <tr key={f.id} className="hover:bg-[var(--bg-subtle)]/70">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-[var(--text)]">{f.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {f.category}
                      {f.source === 'custom' && f.notes ? ` · ${f.notes}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        f.source === 'taco'
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                      }`}
                    >
                      {srcLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums text-[var(--text)]">{f.kcal}</td>
                  <td className="px-4 py-3 tabular-nums text-[#1a73e8]">{f.proteinG}g</td>
                  <td className="px-4 py-3 tabular-nums text-[#c76b00]">{f.carbsG}g</td>
                  <td className="px-4 py-3 tabular-nums text-[#7c3aed]">{f.fatG}g</td>
                  <td className="px-4 py-3 tabular-nums text-[var(--text-secondary)]">
                    {f.fiberG}g
                  </td>
                  <td className="px-4 py-3 text-right">
                    {f.source === 'custom' ? (
                      <button
                        type="button"
                        onClick={() => onEditFood(f)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">Oficial</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
