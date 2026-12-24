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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar exercício ou equipamento..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] pl-8 pr-3 py-1.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <select
            value={muscleFilter}
            onChange={(e) => setMuscleFilter(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text)]"
          >
            <option value="">Todos os grupamentos</option>
            {muscles.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs">
            {(
              [
                ['all', `Todos (${counts.all})`],
                ['performed', `Já realizados (${counts.performed})`],
                ['additional', `Adicionais (${counts.additional})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScope(k)}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  scope === k
                    ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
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
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Novo Exercício
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <th className="px-4 py-2.5 font-semibold">Exercício</th>
              <th className="px-3 py-2.5 font-semibold">Primário (1.0×)</th>
              <th className="px-3 py-2.5 font-semibold">Secundários</th>
              <th className="px-3 py-2.5 font-semibold">Equipamento</th>
              <th className="px-3 py-2.5 font-semibold">Base</th>
              <th className="px-3 py-2.5 text-right font-semibold">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-light)]">
            {filtered.map((ex) => (
              <tr key={ex.id} className="hover:bg-[var(--bg-subtle)]">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[var(--text)]">{ex.name}</span>
                    {ex.performed && (
                      <span className="rounded bg-[var(--success-soft)] px-1.5 py-0.2 text-[10px] font-semibold text-[var(--success)]">
                        Hevy
                      </span>
                    )}
                  </div>
                  {ex.notes && (
                    <div className="text-[10.5px] text-[var(--text-muted)]">{ex.notes}</div>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                    {muscleMap.get(ex.primaryMuscleId) || ex.primaryMuscleId}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  {ex.secondaryMuscles.length === 0 ? (
                    <span className="text-[var(--text-muted)]">—</span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {ex.secondaryMuscles.map((s) => (
                        <span
                          key={s.muscleGroupId}
                          className="rounded bg-[var(--bg-hover)] px-1.5 py-0.5 text-[10.5px] text-[var(--text-secondary)]"
                        >
                          {muscleMap.get(s.muscleGroupId) || s.muscleGroupId} ({s.factor}×)
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5 text-[var(--text-secondary)]">{ex.equipment || '—'}</td>
                <td className="px-3 py-2.5 tabular-nums text-[var(--text-secondary)]">
                  {ex.defaultSets}×{ex.repRange}
                  {ex.baseLoadKg !== null ? ` · ${ex.baseLoadKg}kg` : ''}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(ex)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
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
