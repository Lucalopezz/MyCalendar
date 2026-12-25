import { CalendarDays, Dumbbell, Moon, Sparkles, Sun, Utensils } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { CalendarModule } from './components/calendar/CalendarModule';
import { ProfileMenu } from './components/profile/ProfileMenu';
import { ProfileModal } from './components/profile/ProfileModal';
import { WeightModal } from './components/profile/WeightModal';
import { AiShareModal } from './components/ui/AiShareModal';
import { useToast } from './components/ui/Toast';
import { useLiveSync, type LiveSyncEvent } from './lib/api';

const WorkoutsModule = lazy(() =>
  import('./components/workouts/WorkoutsModule').then((m) => ({ default: m.WorkoutsModule }))
);
const DietModule = lazy(() =>
  import('./components/diet/DietModule').then((m) => ({ default: m.DietModule }))
);

type MainTab = 'calendar' | 'workouts' | 'diet';

const NAV_ITEMS = [
  { key: 'calendar', label: 'Calendário', icon: CalendarDays },
  { key: 'workouts', label: 'Treinos', icon: Dumbbell },
  { key: 'diet', label: 'Dieta', icon: Utensils },
] as const;

export function App() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<MainTab>(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash === 'workouts' || hash === 'diet') return hash;
    return 'calendar';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('meu_espaco_theme') || localStorage.getItem('rotinas_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [syncTicks, setSyncTicks] = useState({ calendar: 0, workouts: 0, diet: 0 });
  const [aiShareOpen, setAiShareOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('meu_espaco_theme', theme);
  }, [theme]);

  const handleTabChange = (tab: MainTab) => {
    setActiveTab(tab);
    window.history.replaceState(null, '', `#${tab}`);
  };

  const handleSyncEvent = useCallback(
    (ev: LiveSyncEvent) => {
      setSyncTicks((prev) => ({
        calendar:
          ev.module === 'calendar' || ev.module === 'integration'
            ? prev.calendar + 1
            : prev.calendar,
        workouts:
          ev.module === 'workouts' || ev.module === 'integration'
            ? prev.workouts + 1
            : prev.workouts,
        diet: ev.module === 'diet' || ev.module === 'integration' ? prev.diet + 1 : prev.diet,
      }));
      if (ev.source !== 'ui') {
        toast('Atualizado em tempo real');
      }
    },
    [toast]
  );

  const isOnline = useLiveSync(handleSyncEvent);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {/* Main Hub Topbar */}
      <header className="no-print flex h-14 md:h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-elevated)] px-4 md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-xs">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-[var(--text)]">
                Meu Espaço
              </span>
              <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                v1.0
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {isOnline ? 'Sincronizado' : 'Reconectando...'}
            </div>
          </div>
        </div>

        {/* Desktop Primary Navigation */}
        <nav
          aria-label="Módulos principais"
          className="hidden md:flex items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-1"
        >
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleTabChange(key)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ProfileMenu
            onOpenWeight={() => setWeightOpen(true)}
            onOpenEnergyProfile={() => setProfileOpen(true)}
          />
          <button
            type="button"
            onClick={() => setAiShareOpen(true)}
            title="Consultar ou copiar dados para IA (Gemini / ChatGPT)"
            aria-label="Consultar com IA"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[var(--primary)]" />
            <span className="hidden sm:inline">IA</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Alternar tema claro/escuro"
            aria-label="Alternar tema"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Active Module Viewport (leaves room for bottom nav on mobile) */}
      <div className="flex-1 overflow-hidden pb-16 md:pb-0">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
              Carregando módulo...
            </div>
          }
        >
          {activeTab === 'calendar' && (
            <CalendarModule isDark={theme === 'dark'} syncTick={syncTicks.calendar} />
          )}
          {activeTab === 'workouts' && <WorkoutsModule syncTick={syncTicks.workouts} />}
          {activeTab === 'diet' && <DietModule syncTick={syncTicks.diet} />}
        </Suspense>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navegação mobile"
        className="no-print fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-3 border-t border-[var(--border)] bg-[var(--bg-elevated)]/95 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleTabChange(key)}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition cursor-pointer ${
                active ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                  active ? 'bg-[var(--primary-soft)]' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <AiShareModal open={aiShareOpen} onClose={() => setAiShareOpen(false)} />
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onSaved={() =>
          setSyncTicks((prev) => ({
            calendar: prev.calendar + 1,
            workouts: prev.workouts,
            diet: prev.diet + 1,
          }))
        }
      />
      <WeightModal
        open={weightOpen}
        onClose={() => setWeightOpen(false)}
        onWeightSynced={() =>
          setSyncTicks((prev) => ({
            calendar: prev.calendar + 1,
            workouts: prev.workouts,
            diet: prev.diet + 1,
          }))
        }
      />
    </div>
  );
}
