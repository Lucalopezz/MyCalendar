import { Calculator, Scale, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface ProfileMenuProps {
  onOpenWeight: () => void;
  onOpenEnergyProfile: () => void;
}

/**
 * Botão de perfil no cabeçalho com menu suspenso para acessar separadamente o
 * monitoramento diário de peso e a configuração de gasto energético (Mifflin-St Jeor).
 */
export function ProfileMenu({ onOpenWeight, onOpenEnergyProfile }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu do perfil"
        title="Perfil: monitoramento de peso e gasto energético"
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
          open
            ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
        }`}
      >
        <User className="h-4 w-4 text-[var(--primary)]" />
        <span className="hidden sm:inline">Perfil</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2 shadow-xl"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Meu perfil
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenWeight();
            }}
            className="flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <Scale className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--text)]">
                Monitoramento de peso
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                Registrar peso diário, gráfico de evolução e importar histórico
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenEnergyProfile();
            }}
            className="mt-1 flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <Calculator className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--text)]">
                Gasto energético e metas
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                Dados corporais, fórmula Mifflin-St Jeor e fator de atividade
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
