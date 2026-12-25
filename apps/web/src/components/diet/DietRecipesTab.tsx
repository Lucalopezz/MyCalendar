import type { Recipe } from '@meu-espaco/shared';
import { ChefHat, Pencil, Plus } from 'lucide-react';

export interface DietRecipesTabProps {
  recipes: Recipe[];
  onCreateRecipe: () => void;
  onEditRecipe: (recipe: Recipe) => void;
}

/**
 * Aba de gerenciamento de receitas e marmitas compostas reutilizáveis nas dietas.
 */
export function DietRecipesTab({ recipes, onCreateRecipe, onEditRecipe }: DietRecipesTabProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--text)]">Receitas e marmitas compostas</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Monte marmitas recorrentes uma vez e insira nas dietas com 1 toque.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateRecipe}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova receita / marmita
        </button>
      </div>

      {recipes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] p-10 text-center">
          <ChefHat className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
            Nenhuma receita cadastrada
          </h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Crie uma marmita ou preparação composta para reutilizar rapidamente nas suas refeições.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recipes.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ChefHat className="h-5 w-5 text-[var(--success)]" />
                  <div>
                    <h3 className="text-base font-bold text-[var(--text)]">{rec.name}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {rec.servings} porção(ões) · {rec.totalGrams}g total
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEditRecipe(rec)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>

              <div className="my-4 grid grid-cols-4 gap-2 rounded-xl bg-[var(--bg)] p-3 text-center text-xs tabular-nums">
                <div>
                  <strong className="block text-sm text-[var(--text)]">
                    {rec.perServing.kcal}
                  </strong>
                  <span className="text-[var(--text-muted)]">kcal</span>
                </div>
                <div>
                  <strong className="block text-sm text-[#1a73e8]">
                    {rec.perServing.proteinG}g
                  </strong>
                  <span className="text-[var(--text-muted)]">Prot</span>
                </div>
                <div>
                  <strong className="block text-sm text-[#c76b00]">
                    {rec.perServing.carbsG}g
                  </strong>
                  <span className="text-[var(--text-muted)]">Carb</span>
                </div>
                <div>
                  <strong className="block text-sm text-[#7c3aed]">{rec.perServing.fatG}g</strong>
                  <span className="text-[var(--text-muted)]">Gord</span>
                </div>
              </div>

              <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                {rec.ingredients.map((ing) => (
                  <li key={ing.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{ing.foodName}</span>
                    <span className="shrink-0 tabular-nums text-xs text-[var(--text-muted)]">
                      {ing.grams}g
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
