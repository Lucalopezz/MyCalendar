import type { Category, Routine, RoutineBlock } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import { fmtTime, parseMin } from '../../lib/time';
import { Modal } from '../ui/Modal';

export interface BlockModalInitial {
  routineId: string;
  block?: RoutineBlock | null;
  start?: string;
  end?: string;
  title?: string;
  categoryId?: string;
  notes?: string;
  optional?: boolean;
}

export interface SaveBlockPayload {
  blockId?: string;
  origRoutineId: string;
  targetRoutineId: string;
  title: string;
  start: string;
  end: string;
  categoryId: string;
  notes: string;
  optional: boolean;
}

export interface CopyBlockToAllPayload {
  origRoutineId: string;
  title: string;
  start: string;
  end: string;
  categoryId: string;
  notes: string;
  optional: boolean;
}

interface BlockModalProps {
  open: boolean;
  initial: BlockModalInitial | null;
  routines: Routine[];
  categories: Category[];
  onClose: () => void;
  onSave: (data: SaveBlockPayload) => void;
  onDelete: (routineId: string, blockId: string) => void;
  onCopyToAll: (data: CopyBlockToAllPayload) => void;
}

const PRESETS = [
  { label: '30m', dur: 30 },
  { label: '45m', dur: 45 },
  { label: '1h', dur: 60 },
  { label: '1h30', dur: 90 },
  { label: '2h', dur: 120 },
  { label: '3h', dur: 180 },
];

export function BlockModal({
  open,
  initial,
  routines,
  categories,
  onClose,
  onSave,
  onDelete,
  onCopyToAll,
}: BlockModalProps) {
  const isEdit = Boolean(initial?.block);
  const [title, setTitle] = useState('');
  const [routineId, setRoutineId] = useState('');
  const [categoryId, setCategoryId] = useState('estudo');
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [optional, setOptional] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !initial) return;
    setError('');
    setRoutineId(initial.routineId || routines[0]?.id || '');
    if (initial.block) {
      setTitle(initial.block.title);
      setCategoryId(initial.block.categoryId);
      setStart(initial.block.start);
      setEnd(initial.block.end);
      setNotes(initial.block.notes || '');
      setOptional(Boolean(initial.block.optional));
    } else {
      setTitle(initial.title || '');
      setCategoryId(initial.categoryId || categories[0]?.id || 'estudo');
      setStart(initial.start || '08:00');
      setEnd(initial.end || '09:00');
      setNotes(initial.notes || '');
      setOptional(Boolean(initial.optional));
    }
  }, [open, initial, routines, categories]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe o título do bloco.');
      return;
    }
    if (parseMin(end) <= parseMin(start)) {
      setError('O horário final precisa ser maior que o inicial.');
      return;
    }
    onSave({
      blockId: initial?.block?.id,
      origRoutineId: initial?.routineId || routineId,
      targetRoutineId: routineId,
      title: title.trim(),
      start,
      end,
      categoryId,
      notes: notes.trim(),
      optional,
    });
  };

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()} title={isEdit ? 'Editar bloco' : 'Novo bloco'}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {error && (
          <div className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
            {error}
          </div>
        )}

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Título</span>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Estudar cálculo, Academia, Estágio..."
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Template de Dia</span>
            <select
              value={routineId}
              onChange={(e) => setRoutineId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            >
              {routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Categoria</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Início</span>
            <input
              type="time"
              required
              step={300}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Fim</span>
            <input
              type="time"
              required
              step={300}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
          <span>Duração rápida:</span>
          {PRESETS.map((p) => (
            <button
              key={p.dur}
              type="button"
              onClick={() => setEnd(fmtTime(Math.min(1440, parseMin(start) + p.dur)))}
              className="rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Observações (opcional)</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detalhes, lembretes ou contexto..."
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
        </label>

        <label className="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={optional}
            onChange={(e) => setOptional(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--primary)]"
          />
          <span>Bloco opcional (exibido com borda tracejada — ex.: estudo em semana de prova)</span>
        </label>

        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-light)] pt-3">
          <div className="flex items-center gap-2">
            {isEdit && initial?.block && (
              <>
                <button
                  type="button"
                  onClick={() => onDelete(initial.routineId, initial.block!.id)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                >
                  Excluir
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCopyToAll({
                      origRoutineId: initial.routineId,
                      title: title.trim() || initial.block!.title,
                      start,
                      end,
                      categoryId,
                      notes: notes.trim(),
                      optional,
                    })
                  }
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Copiar p/ visíveis
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
