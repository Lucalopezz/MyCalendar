import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

interface MobileCollapsibleToolbarProps {
  summaryLabel: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Envolve a sub-barra de controles de um módulo para permitir recolhê-la no celular
 * (`< md`), liberando espaço vertical para o conteúdo principal, enquanto mantém
 * a exibição fixa completa em telas maiores (`md+`).
 */
export function MobileCollapsibleToolbar({
  summaryLabel,
  children,
  className = '',
}: MobileCollapsibleToolbarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="no-print border-b border-[var(--border)] bg-[var(--bg-elevated)]">
      {/* Conteúdo completo: sempre visível no desktop; recolhível no mobile */}
      <div
        className={`${
          collapsed ? 'hidden md:flex' : 'flex'
        } flex-col gap-2.5 px-4 pt-3 pb-2 md:flex-row md:items-center md:justify-between md:px-6 md:py-3 ${className}`}
      >
        {children}
      </div>

      {/* Controle de recolher / expandir exclusivo para celular (< md) */}
      <div className="md:hidden">
        {collapsed ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-expanded={false}
            aria-label="Expandir barra de opções"
            className="flex h-10 w-full items-center justify-between gap-2 px-4 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <span className="truncate text-[var(--text)]">{summaryLabel}</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
              <span>Opções</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
          </button>
        ) : (
          <div className="flex justify-center pb-1.5">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-expanded={true}
              aria-label="Recolher barra de opções"
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Recolher barra</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
