import { CalendarDays, Dumbbell, Moon, Sun, Utensils } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { CalendarModule } from './components/calendar/CalendarModule';
import { useToast } from './components/ui/Toast';
import { useLiveSync, type LiveSyncEvent } from './lib/api';

const WorkoutsModule = lazy(() =>
  import('./components/workouts/WorkoutsModule').then((m) => ({ default: m.WorkoutsModule }))
);
const DietModule = lazy(() =>
  import('./components/diet/DietModule').then((m) => ({ default: m.DietModule }))
);

type MainTab = 'calendar' | 'workouts' | 'diet';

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
      <header className="no-print flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-white shadow-xs">
            <CalendarDays className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-[var(--text)]">Meu Espaço</div>
            <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-secondary)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {isOnline ? 'Online · SSE' : 'Reconectando...'}
            </div>
          </div>
        </div>

        {/* Primary Module Tabs */}
        <nav
          aria-label="Módulos principais"
          className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1"
        >
          {(
            [
              { key: 'calendar', label: 'Calendário', icon: CalendarDays },
              { key: 'workouts', label: 'Treinos', icon: Dumbbell },
              { key: 'diet', label: 'Dieta', icon: Utensils },
            ] as const
          ).map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleTabChange(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Alternar tema claro/escuro"
            aria-label="Alternar tema"
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Active Module Viewport */}
      <div className="flex-1 overflow-hidden">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center text-sm text-[var(--text-secondary)]">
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
    </div>
  );
}
