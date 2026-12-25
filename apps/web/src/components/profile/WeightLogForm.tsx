import { ChevronDown, ChevronUp, Plus, Scale, Upload } from 'lucide-react';

export interface WeightLogFormProps {
  logDate: string;
  onLogDateChange: (value: string) => void;
  weightInput: string;
  onWeightInputChange: (value: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  fasting: boolean;
  onFastingChange: (value: boolean) => void;
  syncWeight: boolean;
  onSyncWeightChange: (value: boolean) => void;
  importOpen: boolean;
  onToggleImport: () => void;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Formulário rápido para registro diário de pesagem (com suporte a jejum,
 * observações do dia anterior e peso opcional).
 */
export function WeightLogForm({
  logDate,
  onLogDateChange,
  weightInput,
  onWeightInputChange,
  notes,
  onNotesChange,
  fasting,
  onFastingChange,
  syncWeight,
  onSyncWeightChange,
  importOpen,
  onToggleImport,
  submitting,
  onSubmit,
}: WeightLogFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text)]">
          <Scale className="h-3.5 w-3.5 text-[var(--primary)]" />
          <span>Registrar pesagem / dia</span>
        </h4>
        <button
          type="button"
          onClick={onToggleImport}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Importar em texto</span>
          {importOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-3">
          <span>Data</span>
          <input
            type="date"
            required
            value={logDate}
            onChange={(e) => onLogDateChange(e.target.value)}
            className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-3">
          <span>Peso (kg — opcional)</span>
          <input
            type="text"
            inputMode="decimal"
            value={weightInput}
            onChange={(e) => onWeightInputChange(e.target.value)}
            placeholder="Ex.: 75.20"
            className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-6">
          <span>Descrição do dia anterior / observações</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Ex.: jantar fora ontem, creatina, não pesei..."
            className="min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--text)]"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text)]">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={fasting}
              onChange={(e) => onFastingChange(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--primary)]"
            />
            <span>Peso em jejum</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={syncWeight}
              onChange={(e) => onSyncWeightChange(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--primary)]"
            />
            <span>Atualizar peso do Perfil e Dieta</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{submitting ? 'Salvando...' : 'Registrar'}</span>
        </button>
      </div>
    </form>
  );
}
