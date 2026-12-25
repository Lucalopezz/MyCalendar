import { SlidersHorizontal } from 'lucide-react';
import { useDietModule } from '../../hooks/useDietModule';
import { MobileCollapsibleToolbar } from '../ui/MobileCollapsibleToolbar';
import { ConversionsTab } from './ConversionsTab';
import { CreateMealAlternativeModal } from './CreateMealAlternativeModal';
import { CreateMealModal } from './CreateMealModal';
import { DietCompareTab } from './DietCompareTab';
import { DietFoodsCatalogTab } from './DietFoodsCatalogTab';
import { DietMacroSummaryCard } from './DietMacroSummaryCard';
import { DietMealCard } from './DietMealCard';
import { DietProgressionModal } from './DietProgressionModal';
import { DietRecipesTab } from './DietRecipesTab';
import { DietStagesBar } from './DietStagesBar';
import { DietTemplateBar } from './DietTemplateBar';
import { DietTemplateModal } from './DietTemplateModal';
import { DietTimelineModal } from './DietTimelineModal';
import { FoodModal } from './FoodModal';
import { FoodPickerModal } from './FoodPickerModal';
import { GoalsModal } from './GoalsModal';
import { RecipeModal } from './RecipeModal';

export interface DietModuleProps {
  syncTick: number;
}

/**
 * Página principal do módulo de Dieta & Nutrição: compõe a sub-barra, abas
 * (Dietas, Comparar, Conversões, Tabela TACO, Receitas) e modais,
 * delegando estado e regras de negócio ao hook `useDietModule`.
 */
export function DietModule({ syncTick }: DietModuleProps) {
  const vm = useDietModule({ syncTick });

  if (vm.loading) {
    return (
      <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
        Carregando módulo de dieta e Tabela TACO...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <MobileCollapsibleToolbar
        summaryLabel={`${
          vm.subTab === 'templates'
            ? 'Dietas'
            : vm.subTab === 'compare'
              ? 'Comparar'
              : vm.subTab === 'conversions'
                ? 'Conversões'
                : vm.subTab === 'foods'
                  ? 'Tabela TACO'
                  : `Receitas (${vm.recipes.length})`
        } · Meta ${vm.goals?.targetKcal ?? 2200} kcal`}
      >
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
          {(
            [
              ['templates', 'Dietas'],
              ['compare', 'Comparar'],
              ['conversions', 'Conversões'],
              ['foods', 'Tabela TACO'],
              ['recipes', `Receitas (${vm.recipes.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => vm.setSubTab(k)}
              className={`min-h-[36px] shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition cursor-pointer ${
                vm.subTab === k
                  ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => vm.setGoalsOpen(true)}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>
            Meta: {vm.goals?.targetKcal ?? 2200} kcal · {vm.goals?.bodyWeightKg ?? 75} kg
          </span>
        </button>
      </MobileCollapsibleToolbar>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-7xl">
          {vm.subTab === 'templates' && (
            <div className="space-y-5">
              <DietTemplateBar
                templates={vm.templates}
                activeTemplate={vm.activeTpl}
                onSelectTemplate={vm.setSelectedTplId}
                onCreateTemplate={() => vm.setTplModal({ open: true, editing: null })}
                onSetActive={(id) => void vm.handleSetActiveDiet(id)}
                onOpenProgression={() => vm.setProgressionModalOpen(true)}
                onOpenTimeline={() => vm.setTimelineModalOpen(true)}
                onEditTemplate={(tpl) => vm.setTplModal({ open: true, editing: tpl })}
                onDuplicateTemplate={(id) => void vm.handleDuplicateTpl(id)}
                onDeleteTemplate={(id) => void vm.handleDeleteTpl(id)}
              />

              {vm.activeTpl && (
                <DietStagesBar
                  template={vm.activeTpl}
                  onSelectRevision={(revId) => void vm.handleSelectRevision(revId)}
                  onCreateProgression={() => vm.setProgressionModalOpen(true)}
                  onOpenTimeline={() => vm.setTimelineModalOpen(true)}
                />
              )}

              {vm.activeTpl && vm.goals && (
                <>
                  <DietMacroSummaryCard
                    template={vm.activeTpl}
                    goals={vm.goals}
                    simulatedDayPreview={vm.simulatedDayPreview}
                    onAddMeal={() => vm.setMealModalOpen(true)}
                    onResetSimulation={() => vm.setSelectedAltByMeal({})}
                  />

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {vm.activeTpl.meals.map((meal) => (
                      <DietMealCard
                        key={meal.id}
                        meal={meal}
                        selectedAlternativeId={vm.selectedAltByMeal[meal.id] ?? null}
                        onSelectAlternative={(altId) =>
                          vm.setSelectedAltByMeal((prev) => ({ ...prev, [meal.id]: altId }))
                        }
                        onOpenAddAlternative={() =>
                          vm.setAltModal({
                            open: true,
                            mealId: meal.id,
                            defaultName: `Opção ${meal.alternatives.length + 2}`,
                          })
                        }
                        onOpenAddItem={(alternativeId) =>
                          vm.setPickerTarget({ mealId: meal.id, alternativeId })
                        }
                        onDeleteMeal={() => void vm.handleDeleteMeal(meal.id)}
                        onDeleteAlternative={(altId) =>
                          void vm.handleDeleteAlternative(meal.id, altId)
                        }
                        onUpdateItemAmount={(itemId, val, altId) =>
                          void vm.handleUpdateItemAmount(meal.id, itemId, val, altId)
                        }
                        onDeleteItem={(itemId, altId) =>
                          void vm.handleDeleteMealItem(meal.id, itemId, altId)
                        }
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {vm.subTab === 'compare' && vm.goals && (
            <DietCompareTab templates={vm.templates} goals={vm.goals} />
          )}

          {vm.subTab === 'conversions' && <ConversionsTab />}

          {vm.subTab === 'foods' && (
            <DietFoodsCatalogTab
              foods={vm.foodsList}
              categories={vm.foodCategories}
              search={vm.foodSearch}
              onSearchChange={vm.setFoodSearch}
              category={vm.foodCategory}
              onCategoryChange={vm.setFoodCategory}
              source={vm.foodSource}
              onSourceChange={vm.setFoodSource}
              onCreateFood={() => vm.setFoodModal({ open: true, food: null })}
              onEditFood={(food) => vm.setFoodModal({ open: true, food })}
            />
          )}

          {vm.subTab === 'recipes' && (
            <DietRecipesTab
              recipes={vm.recipes}
              onCreateRecipe={() => vm.setRecipeModal({ open: true, recipe: null })}
              onEditRecipe={(recipe) => vm.setRecipeModal({ open: true, recipe })}
            />
          )}
        </div>
      </div>

      <GoalsModal
        open={vm.goalsOpen}
        goals={vm.goals}
        onClose={() => vm.setGoalsOpen(false)}
        onSave={vm.handleSaveGoals}
      />

      <FoodModal
        open={vm.foodModal.open}
        food={vm.foodModal.food}
        onClose={() => vm.setFoodModal({ open: false, food: null })}
        onSave={vm.handleSaveFood}
        onDelete={vm.handleDeleteFood}
      />

      <RecipeModal
        open={vm.recipeModal.open}
        recipe={vm.recipeModal.recipe}
        onClose={() => vm.setRecipeModal({ open: false, recipe: null })}
        onSave={vm.handleSaveRecipe}
        onDelete={vm.handleDeleteRecipe}
      />

      <FoodPickerModal
        open={Boolean(vm.pickerTarget)}
        allowRecipes
        recipes={vm.recipes}
        onClose={() => vm.setPickerTarget(null)}
        onPick={(item) => void vm.handlePickItemForMeal(item)}
      />

      <DietProgressionModal
        open={vm.progressionModalOpen}
        template={vm.activeTpl}
        onClose={() => vm.setProgressionModalOpen(false)}
        onSave={vm.handleCreateProgression}
      />

      <DietTimelineModal
        open={vm.timelineModalOpen}
        template={vm.activeTpl}
        onClose={() => vm.setTimelineModalOpen(false)}
        onRestore={vm.handleRestoreRevision}
        onDeleteRevision={vm.handleDeleteRevision}
      />

      <CreateMealAlternativeModal
        open={vm.altModal.open}
        mealId={vm.altModal.mealId}
        defaultName={vm.altModal.defaultName}
        onClose={() => vm.setAltModal({ open: false, mealId: null, defaultName: '' })}
        onCreate={vm.handleAddAlternative}
      />

      <DietTemplateModal
        open={vm.tplModal.open}
        editing={vm.tplModal.editing}
        onClose={() => vm.setTplModal({ open: false, editing: null })}
        onSave={vm.handleSaveTemplate}
      />

      <CreateMealModal
        open={vm.mealModalOpen}
        onClose={() => vm.setMealModalOpen(false)}
        onCreate={vm.handleAddMeal}
      />
    </div>
  );
}
