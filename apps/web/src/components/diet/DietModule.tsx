import {
  CheckCircle2,
  FolderTree,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo } from 'react';
import { useDietModule } from '../../hooks/useDietModule';
import { FolderModal } from '../ui/FolderModal';
import { FolderTreeSidebar, type FolderTreeItem } from '../ui/FolderTreeSidebar';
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
 * Página principal do módulo de Dieta & Nutrição: compõe a sub-barra, a árvore lateral
 * de pastas e dietas, as abas (Dietas, Comparar, Conversões, Tabela TACO, Receitas) e
 * os modais, delegando estado e regras de negócio ao hook `useDietModule`.
 */
export function DietModule({ syncTick }: DietModuleProps) {
  const vm = useDietModule({ syncTick });

  const treeItems: FolderTreeItem[] = useMemo(
    () =>
      vm.templates.map((tpl) => ({
        id: tpl.id,
        name: tpl.name,
        meta: `${tpl.totals.kcal} kcal${tpl.currentStageLabel ? ` · ${tpl.currentStageLabel}` : ''}`,
        folderId: tpl.folderId ?? null,
        active: tpl.active,
        accentColor: tpl.color,
      })),
    [vm.templates]
  );

  const currentFolderName = useMemo(() => {
    if (!vm.activeTpl?.folderId) return null;
    return vm.folders.find((f) => f.id === vm.activeTpl?.folderId)?.name ?? null;
  }, [vm.activeTpl, vm.folders]);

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
        <div className="flex items-center gap-2">
          {vm.subTab === 'templates' && (
            <button
              type="button"
              onClick={() => vm.setSidebarOpen((v) => !v)}
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] lg:flex cursor-pointer"
              title={vm.sidebarOpen ? 'Recolher painel de pastas' : 'Mostrar painel de pastas'}
            >
              {vm.sidebarOpen ? (
                <PanelLeftClose className="h-4.5 w-4.5" />
              ) : (
                <PanelLeftOpen className="h-4.5 w-4.5" />
              )}
            </button>
          )}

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

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {vm.subTab === 'templates' && (
          <FolderTreeSidebar
            title="Dietas"
            itemKind="diet"
            newItemLabel="Nova dieta"
            folders={vm.folders}
            items={treeItems}
            selectedItemId={vm.activeTpl?.id ?? ''}
            sidebarOpen={vm.sidebarOpen}
            mobileOpen={vm.mobileSidebarOpen}
            onCloseMobile={() => vm.setMobileSidebarOpen(false)}
            onSelectItem={vm.selectTemplate}
            onCreateItem={(folderId) =>
              vm.setTplModal({ open: true, editing: null, defaultFolderId: folderId })
            }
            onCreateFolder={() => vm.setFolderModal({ open: true, editing: null })}
            onEditFolder={(folder) => vm.setFolderModal({ open: true, editing: folder })}
            onMoveItemToFolder={(itemId, folderId) =>
              void vm.handleMoveTemplateToFolder(itemId, folderId)
            }
          />
        )}

        <div className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-7xl">
            {vm.subTab === 'templates' && (
              <div className="space-y-5">
                {/* Gatilho rápido do explorador de pastas no celular */}
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 lg:hidden">
                  <div className="min-w-0">
                    {currentFolderName && (
                      <div className="truncate text-[11px] font-semibold text-[var(--text-muted)]">
                        {currentFolderName}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      {vm.activeTpl && (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: vm.activeTpl.color }}
                        />
                      )}
                      <span className="truncate text-sm font-bold text-[var(--text)]">
                        {vm.activeTpl?.name ?? 'Selecionar dieta'}
                      </span>
                      {vm.activeTpl?.active && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => vm.setMobileSidebarOpen(true)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <FolderTree className="h-4 w-4 text-[var(--primary)]" />
                    <span>Pastas e dietas ({vm.templates.length})</span>
                  </button>
                </div>

                {vm.activeTpl && vm.displayedTpl && (
                  <>
                    <DietTemplateBar
                      template={vm.activeTpl}
                      displayedStageLabel={vm.displayedTpl.currentStageLabel || 'Base'}
                      folders={vm.folders}
                      isCurrentSelectionActive={vm.isCurrentSelectionActive}
                      isPreviewingOtherStage={vm.isPreviewingOtherStage}
                      onMarkAsActive={() => void vm.handleMarkAsActive()}
                      onMoveToFolder={(folderId) =>
                        void vm.handleMoveTemplateToFolder(vm.activeTpl!.id, folderId)
                      }
                      onOpenProgression={() => vm.setProgressionModalOpen(true)}
                      onOpenTimeline={() => vm.setTimelineModalOpen(true)}
                      onEditTemplate={(tpl) =>
                        vm.setTplModal({
                          open: true,
                          editing: tpl,
                          defaultFolderId: tpl.folderId ?? null,
                        })
                      }
                      onDuplicateTemplate={(id) => void vm.handleDuplicateTpl(id)}
                      onDeleteTemplate={(id) => void vm.handleDeleteTpl(id)}
                    />

                    <DietStagesBar
                      template={vm.activeTpl}
                      persistedActiveRevisionId={vm.persistedActiveRevisionId}
                      viewedRevisionId={vm.viewedRevisionId}
                      isPreviewingOtherStage={vm.isPreviewingOtherStage}
                      onSelectRevision={vm.selectViewedRevision}
                      onCreateProgression={() => vm.setProgressionModalOpen(true)}
                      onOpenTimeline={() => vm.setTimelineModalOpen(true)}
                    />

                    {vm.goals && (
                      <>
                        <DietMacroSummaryCard
                          template={vm.displayedTpl}
                          goals={vm.goals}
                          simulatedDayPreview={vm.simulatedDayPreview}
                          readOnly={vm.isPreviewingOtherStage}
                          onAddMeal={() => vm.setMealModalOpen(true)}
                          onResetSimulation={() => vm.setSelectedAltByMeal({})}
                        />

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                          {vm.displayedTpl.meals.map((meal) => (
                            <DietMealCard
                              key={meal.id}
                              meal={meal}
                              selectedAlternativeId={vm.selectedAltByMeal[meal.id] ?? null}
                              readOnly={vm.isPreviewingOtherStage}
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
        template={vm.displayedTpl}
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
        folders={vm.folders}
        defaultFolderId={vm.tplModal.defaultFolderId}
        onClose={() => vm.setTplModal({ open: false, editing: null, defaultFolderId: null })}
        onSave={vm.handleSaveTemplate}
      />

      <FolderModal
        open={vm.folderModal.open}
        editing={vm.folderModal.editing}
        placeholder="Ex.: Protocolos de cutting, Bulking, Dietas de viagem..."
        itemNounPlural="dietas"
        onClose={() => vm.setFolderModal({ open: false, editing: null })}
        onSave={vm.handleSaveFolder}
        onDelete={vm.handleDeleteFolder}
      />

      <CreateMealModal
        open={vm.mealModalOpen}
        onClose={() => vm.setMealModalOpen(false)}
        onCreate={vm.handleAddMeal}
      />
    </div>
  );
}
