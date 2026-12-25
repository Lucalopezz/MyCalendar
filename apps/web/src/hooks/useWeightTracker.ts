import type { WeightHistoryResponse } from '@meu-espaco/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '../components/ui/Toast';
import { profileApi } from '../lib/api';
import { buildChartSeries, getLocalTodayIso } from '../lib/weightChart';

export interface UseWeightTrackerOptions {
  onWeightSynced?: (latestWeightKg: number) => void;
}

/**
 * Hook de estado e orquestração do monitoramento diário de peso:
 * carrega histórico, envia novos registros, processa importação em lote em texto
 * e remove entradas mantendo a sincronização com Perfil e Dieta.
 */
export function useWeightTracker({ onWeightSynced }: UseWeightTrackerOptions = {}) {
  const { toast } = useToast();
  const [history, setHistory] = useState<WeightHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [logDate, setLogDate] = useState(getLocalTodayIso);
  const [weightInput, setWeightInput] = useState('');
  const [fasting, setFasting] = useState(true);
  const [notes, setNotes] = useState('');
  const [syncWeight, setSyncWeight] = useState(true);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFasting, setImportFasting] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadWeights = useCallback(async () => {
    try {
      const data = await profileApi.listWeights();
      setHistory(data);
    } catch (err) {
      toast(`Erro ao carregar histórico de peso: ${(err as Error).message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadWeights();
  }, [loadWeights]);

  const chartSeries = useMemo(
    () => (history ? buildChartSeries(history.entries) : []),
    [history]
  );

  const entriesDesc = useMemo(() => [...(history?.entries ?? [])].reverse(), [history]);

  const handleAddLog = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const cleanedWeight = weightInput.trim().replace(',', '.');
      const weightKg = cleanedWeight === '' ? null : Number(cleanedWeight);
      if (cleanedWeight !== '' && (!Number.isFinite(weightKg) || (weightKg ?? 0) <= 0)) {
        toast(
          'Informe um peso válido em kg (ex.: 75.2) ou deixe vazio para salvar só a observação.',
          'error'
        );
        return;
      }
      if (weightKg === null && !notes.trim()) {
        toast('Informe o peso em kg ou uma descrição do dia anterior.', 'error');
        return;
      }

      setSubmitting(true);
      try {
        const updated = await profileApi.createWeight({
          logDate,
          weightKg,
          fasting,
          notes: notes.trim(),
          syncCurrentWeight: syncWeight,
        });
        setHistory(updated);
        setWeightInput('');
        setNotes('');
        if (syncWeight && updated.stats.latestWeightKg !== null) {
          onWeightSynced?.(updated.stats.latestWeightKg);
        }
        toast('Registro de peso salvo');
      } catch (err) {
        toast((err as Error).message, 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [fasting, logDate, notes, onWeightSynced, syncWeight, toast, weightInput]
  );

  const handleBulkImport = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!importText.trim()) return;
      setImporting(true);
      try {
        const res = await profileApi.importWeights({
          text: importText,
          defaultFasting: importFasting,
          syncCurrentWeight: syncWeight,
        });
        setHistory(res.history);
        setImportText('');
        setImportOpen(false);
        if (syncWeight && res.history.stats.latestWeightKg !== null) {
          onWeightSynced?.(res.history.stats.latestWeightKg);
        }
        const skipMsg =
          res.skippedLines.length > 0 ? ` (${res.skippedLines.length} ignorada(s))` : '';
        toast(`${res.importedCount} registro(s) importado(s)${skipMsg}`);
      } catch (err) {
        toast((err as Error).message, 'error');
      } finally {
        setImporting(false);
      }
    },
    [importFasting, importText, onWeightSynced, syncWeight, toast]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        const updated = await profileApi.deleteWeight(id);
        setHistory(updated);
        toast('Registro removido');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [toast]
  );

  return {
    history,
    stats: history?.stats ?? null,
    loading,
    submitting,
    chartSeries,
    entriesDesc,
    logDate,
    setLogDate,
    weightInput,
    setWeightInput,
    fasting,
    setFasting,
    notes,
    setNotes,
    syncWeight,
    setSyncWeight,
    importOpen,
    setImportOpen,
    importText,
    setImportText,
    importFasting,
    setImportFasting,
    importing,
    handleAddLog,
    handleBulkImport,
    handleDelete,
  };
}
