import type { Exercise, MuscleGroup } from '@meu-espaco/shared';
import { Pencil, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

interface ExercisesCatalogProps {
  exercises: Exercise[];
  muscles: MuscleGroup[];
  onCreate: () => void;
  onEdit: (ex: Exercise) => void;
}

export function ExercisesCatalog({ exercises, muscles, onCreate, onEdit }: ExercisesCatalogProps) {
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('');
  const [scope, setScope] = useState<'all' | 'performed' | 'additional'>('all');

  const muscleMap = useMemo(() => new Map(muscles.map((m) => [m.id, m.name])), [muscles]);

  const counts = useMemo(() => {
    const performed = exercises.filter((e) => e.performed).length;
    return { all: exercises.length, performed, additional: exercises.length - performed };
  }, [exercises]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((e) => {
      if (scope === 'performed' && !e.performed) return false;
      if (scope === 'additional' && e.performed) return false;
      if (
        muscleFilter &&
        e.primaryMuscleId !== muscleFilter &&
        !e.secondaryMuscles.some((s) => s.muscleGroupId === muscleFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.equipment.toLowerCase().includes(q) ||
        (muscleMap.get(e.primaryMuscleId) || '').toLowerCase().includes(q)
      );
    });
  }, [exercises, scope, muscleFilter, search, muscleMap]);

  return (
    <div className="space-y-4">
      {/* Filters & Add button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar exercício ou equipamento..."
              className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <select
            value={muscleFilter}
            onChange={(e) => setMuscleFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          >
            <option value="">Todos os grupamentos</option>
            {muscles.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <div className="no-scrollbar inline-flex overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 text-xs sm:text-sm">
            {(
              [
                ['all', `Todos (${counts.all})`],
                ['performed', `Já feitos (${counts.performed})`],
                ['additional', `Extras (${counts.additional})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScope(k)}
                className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  scope === k
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onCreate}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Novo exercício
        </button>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="space-y-2.5 md:hidden">
        {filtered.map((ex) => (
          <div
            key={ex.id}
            className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-semibold text-[var(--text)]">{ex.name}</h4>
                  {ex.performed && (
                    <span className="rounded-md bg-[var(--success-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--success)]">
                      Hevy
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {ex.equipment || 'Sem equipamento'} · {ex.defaultSets}×{ex.repRange}
                  {ex.baseLoadKg !== null ? ` · ${ex.baseLoadKg} kg` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEdit(ex)}
                aria-label={`Editar ${ex.name}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">
                {muscleMap.get(ex.primaryMuscleId) || ex.primaryMuscleId} (1.0×)
              </span>
              {ex.secondaryMuscles.map((s) => (
                <span
                  key={s.muscleGroupId}
                  className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                >
                  {muscleMap.get(s.muscleGroupId) || s.muscleGroupId} ({s.factor}×)
                </span>
              ))}
            </div>
            {ex.notes && <p className="mt-2 text-xs text-[var(--text-muted)]">{ex.notes}</p>}
          </div>
        ))}
      </div>

      {/* Desktop Table (md+) */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <th className="px-5 py-3.5 font-semibold">Exercício</th>
              <th className="px-4 py-3.5 font-semibold">Primário (1.0×)</th>
              <th className="px-4 py-3.5 font-semibold">Secundários</th>
              <th className="px-4 py-3.5 font-semibold">Equipamento</th>
              <th className="px-4 py-3.5 font-semibold">Base</th>
              <th className="px-4 py-3.5 text-right font-semibold">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-light)]">
            {filtered.map((ex) => (
              <tr key={ex.id} className="hover:bg-[var(--bg-subtle)]/70">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text)]">{ex.name}</span>
                    {ex.performed && (
                      <span className="rounded-md bg-[var(--success-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--success)]">
                        Hevy
                      </span>
                    )}
                  </div>
                  {ex.notes && (
                    <div className="mt-0.5 text-xs text-[var(--text-muted)]">{ex.notes}</div>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <span className="rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">
                    {muscleMap.get(ex.primaryMuscleId) || ex.primaryMuscleId}
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  {ex.secondaryMuscles.length === 0 ? (
                    <span className="text-[var(--text-muted)]">—</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {ex.secondaryMuscles.map((s) => (
                        <span
                          key={s.muscleGroupId}
                          className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)]"
                        >
                          {muscleMap.get(s.muscleGroupId) || s.muscleGroupId} ({s.factor}×)
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3.5 text-[var(--text-secondary)]">{ex.equipment || '—'}</td>
                <td className="px-4 py-3.5 tabular-nums text-[var(--text-secondary)]">
                  {ex.defaultSets}×{ex.repRange}
                  {ex.baseLoadKg !== null ? ` · ${ex.baseLoadKg} kg` : ''}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(ex)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
