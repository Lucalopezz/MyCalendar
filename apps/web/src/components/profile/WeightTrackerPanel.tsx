import { useWeightTracker } from '../../hooks/useWeightTracker';
import { WeightBulkImportForm } from './WeightBulkImportForm';
import { WeightEvolutionChart } from './WeightEvolutionChart';
import { WeightHistoryList } from './WeightHistoryList';
import { WeightLogForm } from './WeightLogForm';
import { WeightStatsCards } from './WeightStatsCards';

export interface WeightTrackerPanelProps {
  onWeightSynced?: (latestWeightKg: number) => void;
}

/**
 * Painel composto do monitoramento diário de peso: conecta o hook `useWeightTracker`
 * aos componentes de KPIs, gráfico de evolução, formulário rápido, importação e histórico.
 */
export function WeightTrackerPanel({ onWeightSynced }: WeightTrackerPanelProps) {
  const vm = useWeightTracker({ onWeightSynced });

  if (vm.loading) {
    return (
      <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
        Carregando monitoramento de peso...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <WeightStatsCards stats={vm.stats} />
      <WeightEvolutionChart series={vm.chartSeries} />
      <WeightLogForm
        logDate={vm.logDate}
        onLogDateChange={vm.setLogDate}
        weightInput={vm.weightInput}
        onWeightInputChange={vm.setWeightInput}
        notes={vm.notes}
        onNotesChange={vm.setNotes}
        fasting={vm.fasting}
        onFastingChange={vm.setFasting}
        syncWeight={vm.syncWeight}
        onSyncWeightChange={vm.setSyncWeight}
        importOpen={vm.importOpen}
        onToggleImport={() => vm.setImportOpen((v) => !v)}
        submitting={vm.submitting}
        onSubmit={vm.handleAddLog}
      />
      {vm.importOpen && (
        <WeightBulkImportForm
          importText={vm.importText}
          onImportTextChange={vm.setImportText}
          importFasting={vm.importFasting}
          onImportFastingChange={vm.setImportFasting}
          importing={vm.importing}
          onCancel={() => vm.setImportOpen(false)}
          onSubmit={vm.handleBulkImport}
        />
      )}
      <WeightHistoryList entries={vm.entriesDesc} onDelete={(id) => void vm.handleDelete(id)} />
    </div>
  );
}
