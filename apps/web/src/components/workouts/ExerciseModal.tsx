import type { Exercise, ExerciseSecondaryMuscle, MuscleGroup } from '@meu-espaco/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface SaveExercisePayload {
  id?: string;
  name: string;
  primaryMuscleId: string;
  secondaryMuscles: ExerciseSecondaryMuscle[];
  equipment: string;
  baseLoadKg: number | null;
  defaultSets: number;
  repRange: string;
  notes: string;
  performed: boolean;
}

interface ExerciseModalProps {
  open: boolean;
  exercise: Exercise | null;
  muscles: MuscleGroup[];
  onClose: () => void;
  onSave: (payload: SaveExercisePayload) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function ExerciseModal({
  open,
  exercise,
  muscles,
  onClose,
  onSave,
  onDelete,
}: ExerciseModalProps) {
  const isEdit = Boolean(exercise);
  const [name, setName] = useState('');
  const [primaryMuscleId, setPrimaryMuscleId] = useState('peito');
  const [secondaryMuscles, setSecondaryMuscles] = useState<ExerciseSecondaryMuscle[]>([]);
  const [equipment, setEquipment] = useState('');
  const [baseLoadKg, setBaseLoadKg] = useState('');
  const [defaultSets, setDefaultSets] = useState(3);
  const [repRange, setRepRange] = useState('8-12');
  const [notes, setNotes] = useState('');
  const [performed, setPerformed] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (exercise) {
      setName(exercise.name);
      setPrimaryMuscleId(exercise.primaryMuscleId);
      setSecondaryMuscles(exercise.secondaryMuscles);
      setEquipment(exercise.equipment || '');
      setBaseLoadKg(exercise.baseLoadKg !== null ? String(exercise.baseLoadKg) : '');
      setDefaultSets(exercise.defaultSets || 3);
      setRepRange(exercise.repRange || '8-12');
      setNotes(exercise.notes || '');
      setPerformed(exercise.performed);
    } else {
      setName('');
      setPrimaryMuscleId(muscles[0]?.id || 'peito');
      setSecondaryMuscles([]);
      setEquipment('');
      setBaseLoadKg('');
      setDefaultSets(3);
      setRepRange('8-12');
      setNotes('');
      setPerformed(true);
    }
  }, [open, exercise, muscles]);

  const addSecondary = () => {
    const used = new Set([primaryMuscleId, ...secondaryMuscles.map((s) => s.muscleGroupId)]);
    const next = muscles.find((m) => !used.has(m.id));
    if (!next) return;
    setSecondaryMuscles((prev) => [...prev, { muscleGroupId: next.id, factor: 0.5 }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: exercise?.id,
        name: name.trim(),
        primaryMuscleId,
        secondaryMuscles: secondaryMuscles.filter((s) => s.muscleGroupId !== primaryMuscleId),
        equipment: equipment.trim(),
        baseLoadKg: baseLoadKg.trim() !== '' ? Number(baseLoadKg) : null,
        defaultSets: Number(defaultSets) || 3,
        repRange: repRange.trim() || '8-12',
        notes: notes.trim(),
        performed,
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
      title={isEdit ? 'Editar Exercício' : 'Novo Exercício'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Nome do exercício</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Supino Inclinado (Halter)"
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Músculo Primário (1.0×)</span>
            <select
              value={primaryMuscleId}
              onChange={(e) => setPrimaryMuscleId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
            >
              {muscles.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Equipamento</span>
            <input
              type="text"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              placeholder="Barra, Halter, Máquina, Cabo..."
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        {/* Secondary Muscles */}
        <div className="space-y-2 rounded-xl border border-[var(--border-light)] bg-[var(--bg-subtle)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text)]">
              Músculos Secundários (peso fracionado)
            </span>
            <button
              type="button"
              onClick={addSecondary}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar
            </button>
          </div>

          {secondaryMuscles.length === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)]">
              Nenhum músculo secundário (isolador).
            </p>
          ) : (
            <div className="space-y-2">
              {secondaryMuscles.map((sec, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={sec.muscleGroupId}
                    onChange={(e) =>
                      setSecondaryMuscles((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, muscleGroupId: e.target.value } : s
                        )
                      )
                    }
                    className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs text-[var(--text)]"
                  >
                    {muscles
                      .filter((m) => m.id !== primaryMuscleId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                  <select
                    value={sec.factor}
                    onChange={(e) =>
                      setSecondaryMuscles((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, factor: Number(e.target.value) } : s
                        )
                      )
                    }
                    className="w-24 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs text-[var(--text)]"
                  >
                    <option value={0.25}>0.25× série</option>
                    <option value={0.5}>0.5× série</option>
                    <option value={0.75}>0.75× série</option>
                    <option value={1}>1.0× série</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setSecondaryMuscles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded p-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Séries padrão</span>
            <input
              type="number"
              min={1}
              max={20}
              value={defaultSets}
              onChange={(e) => setDefaultSets(Number(e.target.value))}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Faixa reps</span>
            <input
              type="text"
              value={repRange}
              onChange={(e) => setRepRange(e.target.value)}
              placeholder="8-12"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Carga base (kg)</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={baseLoadKg}
              onChange={(e) => setBaseLoadKg(e.target.value)}
              placeholder="Opcional"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Observações</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: Banco a 30°, foco em alongamento..."
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        <label className="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={performed}
            onChange={(e) => setPerformed(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--primary)]"
          />
          <span>Já faz parte da minha rotina / histórico (Hevy)</span>
        </label>

        <div className="flex items-center justify-between border-t border-[var(--border-light)] pt-3">
          <div>
            {isEdit && exercise && onDelete && (
              <button
                type="button"
                onClick={() => void onDelete(exercise.id).then(onClose)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              >
                Excluir exercício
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
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
