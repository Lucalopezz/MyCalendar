import {
  CheckCircle2,
  FolderTree,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo } from 'react';
import { useWorkoutsModule } from '../../hooks/useWorkoutsModule';
import { FolderModal } from '../ui/FolderModal';
import { FolderTreeSidebar, type FolderTreeItem } from '../ui/FolderTreeSidebar';
import { MobileCollapsibleToolbar } from '../ui/MobileCollapsibleToolbar';
import { CreateWorkoutPlanModal } from './CreateWorkoutPlanModal';
import { ExerciseModal } from './ExerciseModal';
import { ExercisesCatalog } from './ExercisesCatalog';
import { MuscleTargetsModal } from './MuscleTargetsModal';
import { SessionModal } from './SessionModal';
import { VolumeLayersModal } from './VolumeLayersModal';
import { WorkoutCompareTab } from './WorkoutCompareTab';
import { WorkoutPlanSelectorBar } from './WorkoutPlanSelectorBar';
import { WorkoutSessionsGrid } from './WorkoutSessionsGrid';
import { WorkoutVolumeLayersBar } from './WorkoutVolumeLayersBar';
import { WorkoutVolumePanel } from './WorkoutVolumePanel';
import { WorkoutWeekScheduleCard } from './WorkoutWeekScheduleCard';

export interface WorkoutsModuleProps {
  syncTick: number;
}

/**
 * Página principal do módulo de Treinos: compõe a sub-barra, a árvore lateral de pastas
 * e planos, as abas (Planos/Comparação/Catálogo) e os modais, delegando estado ao hook
 * `useWorkoutsModule`.
 */
export function WorkoutsModule({ syncTick }: WorkoutsModuleProps) {
  const vm = useWorkoutsModule({ syncTick });

  const treeItems: FolderTreeItem[] = useMemo(
    () =>
      vm.plans.map((p) => ({
        id: p.id,
        name: p.name,
        meta: `${p.volume.sessionsPerWeek}x/sem · ${p.volume.totalDirectSets}s${
          p.activeLayerName ? ` · ${p.activeLayerName}` : ''
        }`,
        folderId: p.folderId ?? null,
        active: p.active,
      })),
    [vm.plans]
  );

  const currentFolderName = useMemo(() => {
    if (!vm.activePlan?.folderId) return null;
    return vm.folders.find((f) => f.id === vm.activePlan?.folderId)?.name ?? null;
  }, [vm.activePlan, vm.folders]);

  if (vm.loading) {
    return (
      <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
        Carregando módulo de treinos...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <MobileCollapsibleToolbar
        summaryLabel={
          vm.subTab === 'plans'
            ? `Planos e volume · ${vm.volumeMode === 'fractional' ? 'Fracionado' : 'Só direto'}`
            : vm.subTab === 'compare'
              ? `Comparar divisões · ${vm.volumeMode === 'fractional' ? 'Fracionado' : 'Só direto'}`
              : `Catálogo (${vm.exercises.length})`
        }
      >
        <div className="flex items-center gap-2">
          {vm.subTab === 'plans' && (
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
                ['plans', 'Planos e volume'],
                ['compare', 'Comparar divisões'],
                ['exercises', `Catálogo (${vm.exercises.length})`],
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

        <div className="flex flex-wrap items-center gap-2">
          {vm.subTab !== 'exercises' && (
            <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => vm.setVolumeMode('fractional')}
                className={`min-h-[34px] rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  vm.volumeMode === 'fractional'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Fracionado (1.0 + 0.5)
              </button>
              <button
                type="button"
                onClick={() => vm.setVolumeMode('direct')}
                className={`min-h-[34px] rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  vm.volumeMode === 'direct'
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Só direto (1.0)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => vm.setTargetsOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Metas</span>
          </button>
        </div>
      </MobileCollapsibleToolbar>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {vm.subTab === 'plans' && (
          <FolderTreeSidebar
            title="Treinos"
            itemKind="workout"
            newItemLabel="Nova divisão de treino"
            folders={vm.folders}
            items={treeItems}
            selectedItemId={vm.activePlan?.id ?? ''}
            sidebarOpen={vm.sidebarOpen}
            mobileOpen={vm.mobileSidebarOpen}
            onCloseMobile={() => vm.setMobileSidebarOpen(false)}
            onSelectItem={vm.selectPlan}
            onCreateItem={(folderId) =>
              vm.setPlanModal({ open: true, editing: null, defaultFolderId: folderId })
            }
            onCreateFolder={() => vm.setFolderModal({ open: true, editing: null })}
            onEditFolder={(folder) => vm.setFolderModal({ open: true, editing: folder })}
            onMoveItemToFolder={(itemId, folderId) =>
              void vm.handleMovePlanToFolder(itemId, folderId)
            }
          />
        )}

        <div className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-7xl">
            {vm.subTab === 'exercises' && (
              <ExercisesCatalog
                exercises={vm.exercises}
                muscles={vm.muscles}
                onCreate={() => vm.setExerciseModal({ open: true, exercise: null })}
                onEdit={(ex) => vm.setExerciseModal({ open: true, exercise: ex })}
              />
            )}

            {vm.subTab === 'compare' && (
              <WorkoutCompareTab
                plans={vm.plans}
                comparedPlans={vm.comparedPlans}
                selectedCompareIds={vm.selectedCompareIds}
                muscles={vm.muscles}
                volumeMode={vm.volumeMode}
                onTogglePlan={vm.toggleComparePlan}
                onSelectAll={() => vm.setSelectedCompareIds(vm.plans.map((p) => p.id))}
                onSelectTopTwo={() =>
                  vm.setSelectedCompareIds(vm.plans.slice(0, 2).map((p) => p.id))
                }
              />
            )}

            {vm.subTab === 'plans' && (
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
                      <span className="truncate text-sm font-bold text-[var(--text)]">
                        {vm.activePlan?.name ?? 'Selecionar treino'}
                      </span>
                      {vm.activePlan?.active && (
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
                    <span>Pastas e treinos ({vm.plans.length})</span>
                  </button>
                </div>

                {vm.activePlan && vm.viewedVolume && (
                  <>
                    <WorkoutPlanSelectorBar
                      plan={vm.activePlan}
                      folders={vm.folders}
                      totalPlans={vm.plans.length}
                      isCurrentSelectionActive={vm.isCurrentSelectionActive}
                      isPreviewingOtherLayer={vm.isPreviewingOtherLayer}
                      viewedLayerName={vm.viewedLayerObj?.name ?? 'Camada 1 — Base'}
                      onMarkAsActive={() => void vm.handleMarkAsActive()}
                      onMoveToFolder={(folderId) =>
                        void vm.handleMovePlanToFolder(vm.activePlan!.id, folderId)
                      }
                      onEditPlan={() =>
                        vm.setPlanModal({
                          open: true,
                          editing: vm.activePlan,
                          defaultFolderId: vm.activePlan?.folderId ?? null,
                        })
                      }
                      onSyncCalendar={(id) => void vm.handleSyncToCalendar(id)}
                      onDuplicate={(id) => void vm.handleDuplicatePlan(id)}
                      onDelete={(id) => void vm.handleDeletePlan(id)}
                    />

                    <WorkoutVolumeLayersBar
                      plan={vm.activePlan}
                      viewedLayerId={vm.viewedLayerId}
                      viewedLayer={vm.viewedLayerObj}
                      viewedVolume={vm.viewedVolume}
                      isPreviewingOtherLayer={vm.isPreviewingOtherLayer}
                      onSelectLayer={vm.selectViewedLayer}
                      onEditLayer={(layer) => vm.setLayerModal({ open: true, layer })}
                      onCreateLayer={() => vm.setLayerModal({ open: true, layer: null })}
                    />

                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                      <div className="space-y-6 xl:col-span-7">
                        <WorkoutWeekScheduleCard
                          plan={vm.activePlan}
                          onScheduleChange={(day, sid) => void vm.handleScheduleChange(day, sid)}
                        />
                        <WorkoutSessionsGrid
                          plan={vm.activePlan}
                          effectiveSessions={vm.effectiveSessions}
                          viewedVolume={vm.viewedVolume}
                          onCreateSession={() => vm.setSessionModal({ open: true, session: null })}
                          onEditSession={(session) => vm.setSessionModal({ open: true, session })}
                        />
                      </div>
                      <div className="xl:col-span-5">
                        <WorkoutVolumePanel
                          plan={vm.activePlan}
                          viewedLayer={vm.viewedLayerObj}
                          viewedVolume={vm.viewedVolume}
                          volumeMode={vm.volumeMode}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <MuscleTargetsModal
        open={vm.targetsOpen}
        muscles={vm.muscles}
        onClose={() => vm.setTargetsOpen(false)}
        onSave={vm.handleSaveTargets}
      />

      <ExerciseModal
        open={vm.exerciseModal.open}
        exercise={vm.exerciseModal.exercise}
        muscles={vm.muscles}
        onClose={() => vm.setExerciseModal({ open: false, exercise: null })}
        onSave={vm.handleSaveExercise}
        onDelete={vm.handleDeleteExercise}
      />

      <SessionModal
        open={vm.sessionModal.open}
        session={vm.sessionModal.session}
        exercises={vm.exercises}
        muscles={vm.muscles}
        onClose={() => vm.setSessionModal({ open: false, session: null })}
        onSave={vm.handleSaveSession}
        onDelete={vm.handleDeleteSession}
      />

      <VolumeLayersModal
        open={vm.layerModal.open}
        plan={vm.activePlan}
        layer={vm.layerModal.layer}
        exercises={vm.exercises}
        muscles={vm.muscles}
        onClose={() => vm.setLayerModal({ open: false, layer: null })}
        onSave={vm.handleSaveLayer}
        onDelete={vm.handleDeleteLayer}
      />

      <CreateWorkoutPlanModal
        open={vm.planModal.open}
        editing={vm.planModal.editing}
        folders={vm.folders}
        defaultFolderId={vm.planModal.defaultFolderId}
        onClose={() => vm.setPlanModal({ open: false, editing: null, defaultFolderId: null })}
        onSave={vm.handleSavePlan}
      />

      <FolderModal
        open={vm.folderModal.open}
        editing={vm.folderModal.editing}
        placeholder="Ex.: Planilhas de treino, Hipertrofia, Bloco de força..."
        itemNounPlural="treinos"
        onClose={() => vm.setFolderModal({ open: false, editing: null })}
        onSave={vm.handleSaveFolder}
        onDelete={vm.handleDeleteFolder}
      />
    </div>
  );
}
