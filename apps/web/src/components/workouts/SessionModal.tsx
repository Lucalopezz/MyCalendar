import type { Exercise, MuscleGroup, WorkoutSession } from '@meu-espaco/shared';
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface DraftSessionExercise {
  exerciseId: string;
  sets: number;
  repRange: string;
  baseLoadKg: number | null;
  restSeconds: number;
  notes: string;
}

export interface SaveSessionPayload {
  sessionId?: string;
  name: string;
  subtitle: string;
  color: string;
  exercises: DraftSessionExercise[];
}

interface SessionModalProps {
  open: boolean;
  session: WorkoutSession | null;
  exercises: Exercise[];
  muscles: MuscleGroup[];
  onClose: () => void;
  onSave: (payload: SaveSessionPayload) => Promise<void>;
  onDelete?: (sessionId: string) => Promise<void>;
}

export function SessionModal({
  open,
  session,
  exercises,
  muscles,
  onClose,
  onSave,
  onDelete,
}: SessionModalProps) {
  const isEdit = Boolean(session);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [color, setColor] = useState('#0b8043');
  const [items, setItems] = useState<DraftSessionExercise[]>([]);
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('');
  const [saving, setSaving] = useState(false);

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const muscleMap = useMemo(() => new Map(muscles.map((m) => [m.id, m.name])), [muscles]);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setMuscleFilter('');
    if (session) {
      setName(session.name);
      setSubtitle(session.subtitle || '');
      setColor(session.color || '#0b8043');
      setItems(
        session.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          sets: e.sets,
          repRange: e.repRange,
          baseLoadKg: e.baseLoadKg,
          restSeconds: e.restSeconds,
          notes: e.notes || '',
        }))
      );
    } else {
      setName('');
      setSubtitle('');
      setColor('#1a73e8');
      setItems([]);
    }
  }, [open, session]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises
      .filter((e) => {
        if (muscleFilter && e.primaryMuscleId !== muscleFilter) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.equipment.toLowerCase().includes(q) ||
          (muscleMap.get(e.primaryMuscleId) || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 30);
  }, [exercises, search, muscleFilter, muscleMap]);

  const addExercise = (ex: Exercise) => {
    setItems((prev) => [
      ...prev,
      {
        exerciseId: ex.id,
        sets: ex.defaultSets || 3,
        repRange: ex.repRange || '8-12',
        baseLoadKg: ex.baseLoadKg,
        restSeconds: 90,
        notes: '',
      },
    ]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        sessionId: session?.id,
        name: name.trim(),
        subtitle: subtitle.trim(),
        color,
        exercises: items,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={isEdit ? `Editar Sessão — ${session?.name}` : 'Nova Sessão de Treino'}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Nome da sessão</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Upper A, Push, Treino A..."
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Subtítulo / foco</span>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Ex.: Peito + Costas + Braços"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Cor</span>
            <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono text-xs text-[var(--text-secondary)]">{color}</span>
            </div>
          </label>
        </div>

        {/* Selected Exercises */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Exercícios na Sessão ({items.length} · {items.reduce((s, i) => s + i.sets, 0)} séries)
            </h4>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
              Busque e adicione exercícios no catálogo abaixo.
            </div>
          ) : (
            <div className="space-y-1.5">
              {items.map((item, idx) => {
                const ex = exerciseMap.get(item.exerciseId);
                return (
                  <div
                    key={`${item.exerciseId}-${idx}`}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                  >
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        disabled={idx === 0}
                        className="text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        disabled={idx === items.length - 1}
                        className="text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="min-w-[160px] flex-1">
                      <div className="font-semibold text-[var(--text)]">
                        {ex?.name ?? item.exerciseId}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">
                        {ex ? muscleMap.get(ex.primaryMuscleId) : ''}
                      </div>
                    </div>
                    <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                      <span>Séries</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={item.sets}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, sets: Number(e.target.value) || 1 } : x
                            )
                          )
                        }
                        className="w-12 rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-1 text-center text-xs text-[var(--text)]"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                      <span>Reps</span>
                      <input
                        type="text"
                        value={item.repRange}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, repRange: e.target.value } : x))
                          )
                        }
                        className="w-16 rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-1 text-center text-xs text-[var(--text)]"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                      <span>Carga</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        placeholder="kg"
                        value={item.baseLoadKg ?? ''}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    baseLoadKg:
                                      e.target.value === '' ? null : Number(e.target.value),
                                  }
                                : x
                            )
                          )
                        }
                        className="w-16 rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-1 text-center text-xs text-[var(--text)]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Exercise Picker */}
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar exercício para adicionar..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
            <select
              value={muscleFilter}
              onChange={(e) => setMuscleFilter(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--text)]"
            >
              <option value="">Todos os músculos</option>
              {muscles.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
            {filteredCatalog.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[var(--text)]">{ex.name}</span>
                  <span className="ml-2 text-[10.5px] text-[var(--text-muted)]">
                    {muscleMap.get(ex.primaryMuscleId)}
                    {ex.performed ? ' · Hevy' : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => addExercise(ex)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--primary-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Adicionar
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-light)] pt-3">
          <div>
            {isEdit && session && onDelete && (
              <button
                type="button"
                onClick={() => void onDelete(session.id).then(onClose)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              >
                Excluir sessão
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Salvando...' : 'Salvar sessão'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
