import type {
  Exercise,
  MuscleGroup,
  UpsertWorkoutLayerItemInput,
  WorkoutPlan,
  WorkoutVolumeLayer,
} from '@meu-espaco/shared';
import { ArrowDown, ArrowUp, Layers, ListOrdered, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  buildEffectiveSessionsForPlan,
  previewSessionWithDraftItems,
} from '../../lib/workoutLayers';
import { Modal } from '../ui/Modal';

export interface SaveVolumeLayerPayload {
  layerId?: string;
  name: string;
  description: string;
  items: UpsertWorkoutLayerItemInput[];
}

interface DraftLayerItem {
  id?: string;
  sessionId: string;
  action: 'add_exercise' | 'add_sets';
  sessionExerciseId: string | null;
  exerciseId: string | null;
  setsDelta: number;
  repRange: string;
  baseLoadKg: number | null;
  restSeconds: number;
  notes: string;
  insertPosition: number | null;
}

export interface VolumeLayersModalProps {
  open: boolean;
  plan: WorkoutPlan | null;
  layer: WorkoutVolumeLayer | null;
  exercises: Exercise[];
  muscles: MuscleGroup[];
  onClose: () => void;
  onSave: (payload: SaveVolumeLayerPayload) => Promise<void>;
  onDelete?: (layerId: string) => Promise<void>;
}

/**
 * Modal de criação e edição de camadas de escalabilidade de volume.
 * Constrói cada nova camada cumulativamente sobre a camada imediatamente anterior
 * e permite escolher a posição exata de inserção de novos exercícios na sessão.
 */
export function VolumeLayersModal({
  open,
  plan,
  layer,
  exercises,
  muscles,
  onClose,
  onSave,
  onDelete,
}: VolumeLayersModalProps) {
  const isEdit = Boolean(layer);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState<DraftLayerItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('');
  const [saving, setSaving] = useState(false);

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const muscleMap = useMemo(() => new Map(muscles.map((m) => [m.id, m.name])), [muscles]);

  // Identifica a camada imediatamente anterior para empilhar ajustes cumulativamente (Camada 2 → Camada 3...).
  const previousLayer = useMemo(() => {
    if (!plan) return null;
    const sorted = [...plan.layers].sort((a, b) => a.sortOrder - b.sortOrder);
    if (!layer) {
      return sorted[sorted.length - 1] ?? null;
    }
    const idx = sorted.findIndex((l) => l.id === layer.id);
    return idx > 0 ? sorted[idx - 1] : null;
  }, [plan, layer]);

  const previousEffectiveSessions = useMemo(
    () => (plan ? buildEffectiveSessionsForPlan(plan, previousLayer?.id ?? null) : []),
    [plan, previousLayer]
  );

  const previousSessionMap = useMemo(
    () => new Map(previousEffectiveSessions.map((s) => [s.id, s])),
    [previousEffectiveSessions]
  );

  useEffect(() => {
    if (!open || !plan) return;
    setSearch('');
    setMuscleFilter('');
    setSelectedSessionId(plan.sessions[0]?.id ?? '');
    if (layer) {
      setName(layer.name);
      setDescription(layer.description || '');
      setItems(
        layer.items.map((i) => ({
          id: i.id,
          sessionId: i.sessionId,
          action: i.action,
          sessionExerciseId: i.sessionExerciseId,
          exerciseId: i.exerciseId,
          setsDelta: i.setsDelta,
          repRange: i.repRange,
          baseLoadKg: i.baseLoadKg,
          restSeconds: i.restSeconds,
          notes: i.notes || '',
          insertPosition: i.insertPosition ?? null,
        }))
      );
    } else {
      const nextNum = plan.layers.length + 2;
      setName(`Camada ${nextNum} — +Volume`);
      setDescription('');
      setItems([]);
    }
  }, [open, plan, layer]);

  const activePrevSession = useMemo(
    () =>
      previousEffectiveSessions.find((s) => s.id === selectedSessionId) ??
      previousEffectiveSessions[0] ??
      null,
    [previousEffectiveSessions, selectedSessionId]
  );

  const sessionPreview = useMemo(
    () =>
      activePrevSession
        ? previewSessionWithDraftItems(activePrevSession, items, name, exerciseMap)
        : [],
    [activePrevSession, items, name, exerciseMap]
  );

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
      .slice(0, 20);
  }, [exercises, search, muscleFilter, muscleMap]);

  if (!plan) return null;

  const previousLayerLabel = previousLayer ? previousLayer.name : 'Camada 1 — Base';

  const addSetsAdjustment = (sessionId: string, sessionExerciseId: string) => {
    const existingIdx = items.findIndex(
      (i) =>
        i.action === 'add_sets' &&
        i.sessionId === sessionId &&
        i.sessionExerciseId === sessionExerciseId
    );
    if (existingIdx !== -1) {
      setItems((prev) =>
        prev.map((x, idx) => (idx === existingIdx ? { ...x, setsDelta: x.setsDelta + 1 } : x))
      );
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        sessionId,
        action: 'add_sets',
        sessionExerciseId,
        exerciseId: null,
        setsDelta: 1,
        repRange: '8-12',
        baseLoadKg: null,
        restSeconds: 90,
        notes: '',
        insertPosition: null,
      },
    ]);
  };

  const addExtraExercise = (ex: Exercise) => {
    if (!activePrevSession) return;
    setItems((prev) => [
      ...prev,
      {
        sessionId: activePrevSession.id,
        action: 'add_exercise',
        sessionExerciseId: null,
        exerciseId: ex.id,
        setsDelta: ex.defaultSets || 2,
        repRange: ex.repRange || '8-12',
        baseLoadKg: ex.baseLoadKg,
        restSeconds: 90,
        notes: '',
        insertPosition: null,
      },
    ]);
  };

  const moveItemPosition = (idx: number, direction: -1 | 1, maxPos: number) => {
    setItems((prev) =>
      prev.map((x, i) => {
        if (i !== idx || x.action !== 'add_exercise') return x;
        const currentPos = x.insertPosition === null ? maxPos : x.insertPosition;
        const nextPos = Math.max(0, Math.min(maxPos, currentPos + direction));
        return { ...x, insertPosition: nextPos >= maxPos ? null : nextPos };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        layerId: layer?.id,
        name: name.trim(),
        description: description.trim(),
        items,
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
      title={isEdit ? `Editar camada — ${layer?.name}` : 'Nova camada de volume'}
      subtitle="Camadas escalam cumulativamente sobre a camada anterior, somando séries ou inserindo exercícios na posição desejada."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)]/50 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--text)]">
            <Layers className="h-4 w-4 shrink-0 text-[var(--primary)]" />
            <span>
              Construindo sobre: <strong>{previousLayerLabel}</strong>
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-secondary)]">
            Séries e exercícios de camadas anteriores já vêm acumulados abaixo.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Nome da camada</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Camada 2 — +Volume Costas"
              className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Descrição / objetivo</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: +1 exercício de dorsal e +1 série nos isoladores"
              className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        {/* Ajustes configurados nesta camada */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              <Layers className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>Ajustes desta camada ({items.length})</span>
            </h4>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
              Escolha uma sessão abaixo para adicionar séries extras sobre {previousLayerLabel} ou
              incluir novos exercícios na ordem que preferir.
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item, idx) => {
                const prevSession = previousSessionMap.get(item.sessionId);
                const prevEx =
                  item.action === 'add_sets'
                    ? prevSession?.exercises.find((e) => e.id === item.sessionExerciseId)
                    : null;
                const extraEx =
                  item.action === 'add_exercise' && item.exerciseId
                    ? exerciseMap.get(item.exerciseId)
                    : null;
                const prevCount = prevSession?.exercises.length ?? 0;

                return (
                  <div
                    key={`${item.sessionId}-${item.action}-${idx}`}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs"
                  >
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
                      {prevSession?.name ?? 'Sessão'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        item.action === 'add_exercise'
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'bg-[var(--success-soft)] text-[var(--success)]'
                      }`}
                    >
                      {item.action === 'add_exercise' ? '+ Exercício' : '+ Séries'}
                    </span>
                    <div className="min-w-[140px] flex-1 font-semibold text-[var(--text)]">
                      {item.action === 'add_sets' ? (
                        <span>
                          {prevEx?.exercise?.name ?? 'Exercício da sessão'}
                          {prevEx && (
                            <span className="ml-1.5 text-[11px] font-normal text-[var(--text-muted)]">
                              ({prevEx.sets}s → {Math.max(1, prevEx.sets + item.setsDelta)}s)
                            </span>
                          )}
                        </span>
                      ) : (
                        (extraEx?.name ?? item.exerciseId)
                      )}
                    </div>

                    <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                      <span>{item.action === 'add_sets' ? 'Delta' : 'Séries'}</span>
                      <input
                        type="number"
                        min={item.action === 'add_sets' ? -5 : 1}
                        max={15}
                        value={item.setsDelta}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, setsDelta: Number(e.target.value) || 1 } : x
                            )
                          )
                        }
                        className="w-14 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-1 text-center text-xs font-semibold text-[var(--text)]"
                      />
                    </label>

                    {item.action === 'add_exercise' && (
                      <>
                        <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                          <span>Reps</span>
                          <input
                            type="text"
                            value={item.repRange}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, repRange: e.target.value } : x
                                )
                              )
                            }
                            className="w-16 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-1 text-center text-xs text-[var(--text)]"
                          />
                        </label>

                        <div className="flex items-center gap-1">
                          <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                            <span>Posição</span>
                            <select
                              value={item.insertPosition === null ? 'end' : String(item.insertPosition)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setItems((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? {
                                          ...x,
                                          insertPosition: val === 'end' ? null : Number(val),
                                        }
                                      : x
                                  )
                                );
                              }}
                              className="max-w-[165px] rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-1 text-xs font-medium text-[var(--text)]"
                            >
                              <option value="0">1º (início da sessão)</option>
                              {(prevSession?.exercises ?? []).map((ex, exIdx) => (
                                <option key={ex.id} value={String(exIdx + 1)}>
                                  {exIdx + 2}º (após {ex.exercise?.name ?? ex.exerciseId})
                                </option>
                              ))}
                              <option value="end">No final ({prevCount + 1}º)</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            onClick={() => moveItemPosition(idx, -1, prevCount)}
                            title="Subir posição na sessão"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItemPosition(idx, 1, prevCount)}
                            title="Descer posição na sessão"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                      title="Remover ajuste"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Seletor de sessão + ações para adicionar ajustes */}
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text)]">
              Sessão alvo para adicionar ajuste
            </span>
            <select
              value={activePrevSession?.id ?? ''}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="min-h-[36px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]"
            >
              {previousEffectiveSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.exercises.length} exerc. · {s.effectiveTotalSets}s)
                </option>
              ))}
            </select>
          </div>

          {activePrevSession && activePrevSession.exercises.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                1. Somar séries em exercício já presente em {activePrevSession.name} (
                {previousLayerLabel})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activePrevSession.exercises.map((ex, exIdx) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => addSetsAdjustment(activePrevSession.id, ex.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:border-[var(--success)] hover:text-[var(--success)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span className="text-[10.5px] text-[var(--text-muted)]">{exIdx + 1}.</span>
                    <span>{ex.exercise?.name ?? ex.exerciseId}</span>
                    <span className="text-[10.5px] font-semibold text-[var(--primary)]">
                      ({ex.sets}s)
                    </span>
                    {ex.addedByLayerName && (
                      <span className="rounded bg-[var(--primary-soft)] px-1 text-[9.5px] font-semibold text-[var(--primary)]">
                        {ex.addedByLayerName}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-[var(--border-light)] pt-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              2. Adicionar exercício extra na sessão {activePrevSession?.name ?? ''}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar exercício no catálogo..."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--text)]"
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

            <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
              {filteredCatalog.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-[var(--text)]">{ex.name}</span>
                    <span className="ml-2 text-[10.5px] text-[var(--text-muted)]">
                      {muscleMap.get(ex.primaryMuscleId)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => addExtraExercise(ex)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--primary-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Adicionar
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Prévia ao vivo da ordem final da sessão */}
          {activePrevSession && sessionPreview.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--border-light)] pt-2.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <ListOrdered className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>
                  Prévia da ordem final em {activePrevSession.name} (
                  {sessionPreview.reduce((s, e) => s + e.sets, 0)} séries)
                </span>
              </div>
              <ol className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {sessionPreview.map((ex, i) => (
                  <li
                    key={`${ex.key}-${i}`}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                      ex.fromCurrentLayer
                        ? 'border border-[var(--primary)]/40 bg-[var(--primary-soft)]/60'
                        : ex.setsDeltaInCurrentLayer !== 0
                          ? 'border border-[var(--success)]/40 bg-[var(--success-soft)]/50'
                          : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span className="min-w-0 truncate font-medium text-[var(--text)]">
                      <span className="mr-1 font-mono text-[11px] text-[var(--text-muted)]">
                        {i + 1}.
                      </span>
                      {ex.name}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                      {ex.sets}×{ex.repRange}
                      {ex.fromCurrentLayer && (
                        <span className="ml-1 text-[var(--primary)]">novo</span>
                      )}
                      {!ex.fromCurrentLayer && ex.setsDeltaInCurrentLayer !== 0 && (
                        <span className="ml-1 text-[var(--success)]">
                          {ex.setsDeltaInCurrentLayer > 0
                            ? `+${ex.setsDeltaInCurrentLayer}s`
                            : `${ex.setsDeltaInCurrentLayer}s`}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-light)] pt-3">
          <div>
            {isEdit && layer && onDelete && (
              <button
                type="button"
                onClick={() => void onDelete(layer.id).then(onClose)}
                className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              >
                Excluir camada
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Salvando...' : 'Salvar camada'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
