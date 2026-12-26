import type { DietMeal } from '@meu-espaco/shared';
import { ArrowLeftRight, Clock, Plus, Trash2 } from 'lucide-react';

export interface DietMealCardProps {
  meal: DietMeal;
  selectedAlternativeId: string | null;
  readOnly?: boolean;
  onSelectAlternative: (alternativeId: string | null) => void;
  onOpenAddAlternative: () => void;
  onOpenAddItem: (alternativeId: string | null) => void;
  onDeleteMeal: () => void;
  onDeleteAlternative: (alternativeId: string) => void;
  onUpdateItemAmount: (itemId: string, val: number, alternativeId: string | null) => void;
  onDeleteItem: (itemId: string, alternativeId: string | null) => void;
}

/**
 * Cartão de uma refeição da dieta, com alternância entre opção Principal e
 * opções equivalentes/substitutivas, edição inline de gramas/porções e delta calórico.
 */
export function DietMealCard({
  meal,
  selectedAlternativeId,
  readOnly = false,
  onSelectAlternative,
  onOpenAddAlternative,
  onOpenAddItem,
  onDeleteMeal,
  onDeleteAlternative,
  onUpdateItemAmount,
  onDeleteItem,
}: DietMealCardProps) {
  const activeAlt = selectedAlternativeId
    ? (meal.alternatives.find((a) => a.id === selectedAlternativeId) ?? null)
    : null;
  const shownItems = activeAlt ? activeAlt.items : meal.items;
  const shownTotals = activeAlt ? activeAlt.totals : meal.totals;

  return (
    <div className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xs">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border-light)] p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {meal.suggestedTime && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-soft)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--primary)]">
                <Clock className="h-3.5 w-3.5" />
                {meal.suggestedTime}
              </span>
            )}
            <h3 className="text-base font-bold text-[var(--text)]">{meal.name}</h3>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--text-secondary)]">
            <strong className="text-[var(--text)]">{shownTotals.kcal} kcal</strong> · P{' '}
            {shownTotals.proteinG}g · C {shownTotals.carbsG}g · G {shownTotals.fatG}g
            {activeAlt && (
              <span className="ml-1.5 rounded bg-[var(--warn-soft)] px-1.5 py-0.5 font-semibold text-[var(--warn)]">
                Δ{' '}
                {activeAlt.deltaFromPrimary.kcal >= 0
                  ? `+${activeAlt.deltaFromPrimary.kcal}`
                  : activeAlt.deltaFromPrimary.kcal}{' '}
                kcal vs principal
              </span>
            )}
          </p>
          {(activeAlt ? activeAlt.notes : meal.notes) && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {activeAlt ? activeAlt.notes : meal.notes}
            </p>
          )}
        </div>
        {!readOnly && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenAddItem(activeAlt?.id ?? null)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Item
            </button>
            <button
              type="button"
              onClick={() => (activeAlt ? onDeleteAlternative(activeAlt.id) : onDeleteMeal())}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
              title={activeAlt ? 'Remover opção equivalente' : 'Remover refeição'}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Barra de opções: Principal + Equivalentes/Substitutivas */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-light)] bg-[var(--bg-subtle)]/70 px-4 py-2 text-xs">
        <button
          type="button"
          onClick={() => onSelectAlternative(null)}
          className={`min-h-[30px] rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
            !activeAlt
              ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
          }`}
        >
          Principal
        </button>
        {meal.alternatives.map((alt) => {
          const isSel = activeAlt?.id === alt.id;
          return (
            <button
              key={alt.id}
              type="button"
              onClick={() => onSelectAlternative(alt.id)}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                isSel
                  ? 'bg-[var(--primary)] text-white shadow-2xs'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <ArrowLeftRight className="h-3 w-3" />
              <span>{alt.name}</span>
            </button>
          );
        })}
        {!readOnly && (
          <button
            type="button"
            onClick={onOpenAddAlternative}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-dashed border-[var(--border)] px-2 py-1 font-medium text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            <span>Equivalente</span>
          </button>
        )}
      </div>

      <div className="divide-y divide-[var(--border-light)] px-4 py-1">
        {shownItems.length === 0 ? (
          <div className="py-6 text-center text-sm text-[var(--text-muted)]">
            {activeAlt
              ? 'Opção equivalente vazia — toque em "+ Item" para montar a substituição.'
              : 'Refeição vazia — toque em "+ Item" para buscar na TACO ou TBCA.'}
          </div>
        ) : (
          shownItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <div className="min-w-[160px] flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-[var(--text)]">{item.label}</span>
                  {item.itemType === 'recipe' && (
                    <span className="rounded-md bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                      Receita
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                  {item.nutrients.kcal} kcal · P {item.nutrients.proteinG}g · C{' '}
                  {item.nutrients.carbsG}g · G {item.nutrients.fatG}g
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {readOnly ? (
                  <span className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--text)]">
                    {item.itemType === 'recipe'
                      ? `${item.servings ?? 1} porç`
                      : `${item.grams} g`}
                  </span>
                ) : (
                  <>
                    <input
                      type="number"
                      min={item.itemType === 'recipe' ? 0.25 : 1}
                      step={item.itemType === 'recipe' ? 0.25 : 5}
                      defaultValue={item.itemType === 'recipe' ? (item.servings ?? 1) : item.grams}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        const cur = item.itemType === 'recipe' ? (item.servings ?? 1) : item.grams;
                        if (v > 0 && v !== cur) {
                          onUpdateItemAmount(item.id, v, activeAlt?.id ?? null);
                        }
                      }}
                      className="min-h-[38px] w-18 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-center text-sm font-semibold tabular-nums text-[var(--text)]"
                    />
                    <span className="w-8 text-xs text-[var(--text-muted)]">
                      {item.itemType === 'recipe' ? 'porç' : 'g'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id, activeAlt?.id ?? null)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
