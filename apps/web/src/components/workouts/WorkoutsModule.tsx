import { SlidersHorizontal } from 'lucide-react';
import { useWorkoutsModule } from '../../hooks/useWorkoutsModule';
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
 * Página principal do módulo de Treinos: compõe a sub-barra, abas (Planos/Comparação/Catálogo)
 * e modais, delegando estado e regras de negócio ao hook `useWorkoutsModule`.
 */
export function WorkoutsModule({ syncTick }: WorkoutsModuleProps) {
  const vm = useWorkoutsModule({ syncTick });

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

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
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
              <WorkoutPlanSelectorBar
                plans={vm.plans}
                activePlan={vm.activePlan}
                onSelectPlan={vm.setSelectedPlanId}
                onOpenNewPlan={() => vm.setNewPlanModal(true)}
                onSetActive={(id) => void vm.handleSetActivePlan(id)}
                onSyncCalendar={(id) => void vm.handleSyncToCalendar(id)}
                onDuplicate={(id) => void vm.handleDuplicatePlan(id)}
                onDelete={(id) => void vm.handleDeletePlan(id)}
              />

              {vm.activePlan && (
                <WorkoutVolumeLayersBar
                  plan={vm.activePlan}
                  activeLayer={vm.activeLayerObj}
                  onSelectLayer={(id) => void vm.handleSelectVolumeLayer(id)}
                  onEditLayer={(layer) => vm.setLayerModal({ open: true, layer })}
                  onCreateLayer={() => vm.setLayerModal({ open: true, layer: null })}
                />
              )}

              {vm.activePlan && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="space-y-6 xl:col-span-7">
                    <WorkoutWeekScheduleCard
                      plan={vm.activePlan}
                      onScheduleChange={(day, sid) => void vm.handleScheduleChange(day, sid)}
                    />
                    <WorkoutSessionsGrid
                      plan={vm.activePlan}
                      effectiveSessions={vm.effectiveSessions}
                      onCreateSession={() => vm.setSessionModal({ open: true, session: null })}
                      onEditSession={(session) => vm.setSessionModal({ open: true, session })}
                    />
                  </div>
                  <div className="xl:col-span-5">
                    <WorkoutVolumePanel
                      plan={vm.activePlan}
                      activeLayer={vm.activeLayerObj}
                      volumeMode={vm.volumeMode}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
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
        open={vm.newPlanModal}
        onClose={() => vm.setNewPlanModal(false)}
        onCreate={vm.handleCreatePlan}
      />
    </div>
  );
}
