import { Upload } from 'lucide-react';

export interface WeightBulkImportFormProps {
  importText: string;
  onImportTextChange: (value: string) => void;
  importFasting: boolean;
  onImportFastingChange: (value: boolean) => void;
  importing: boolean;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Formulário colapsável para importação em lote de histórico de peso no formato `DD/MM - peso - observação`.
 */
export function WeightBulkImportForm({
  importText,
  onImportTextChange,
  importFasting,
  onImportFastingChange,
  importing,
  onCancel,
  onSubmit,
}: WeightBulkImportFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-2xl border border-[var(--primary)]/35 bg-[var(--primary-soft)]/30 p-4"
    >
      <div>
        <h4 className="text-xs font-bold text-[var(--text)]">
          Importar pesos de dias passados (cole sua lista direto aqui)
        </h4>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          Aceita <code>DD/MM - 75.4</code>, <code>DD/MM - 75.9 - jantar fora ontem</code> e até dias
          sem pesagem como <code>04/03 - não pesei hoje</code>.
        </p>
      </div>
      <textarea
        rows={6}
        value={importText}
        onChange={(e) => onImportTextChange(e.target.value)}
        placeholder={
          '01/03 - 74.8\n02/03 - 75.0 - creatina\n03/03 - 75.6 - jantar fora ontem\n04/03 - não pesei hoje'
        }
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs text-[var(--text)]"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={importFasting}
            onChange={(e) => onImportFastingChange(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--primary)]"
          />
          <span>Marcar importados como peso em jejum</span>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={importing || !importText.trim()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{importing ? 'Importando...' : 'Importar lista'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
