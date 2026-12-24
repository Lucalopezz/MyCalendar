import type { DayType, DietTemplate, Routine } from '@meu-espaco/shared';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';

export interface SaveRoutinePayload {
  id?: string;
  name: string;
  subtitle: string;
  color: string;
  dayType: DayType;
  defaultDietTemplateId: string | null;
  cloneFromId?: string;
}

interface RoutineModalProps {
  open: boolean;
  routine: Routine | null;
  routines: Routine[];
  dietTemplates: DietTemplate[];
  onClose: () => void;
  onSave: (data: SaveRoutinePayload) => void;
  onDelete: (id: string) => void;
}

export function RoutineModal({
  open,
  routine,
  routines,
  dietTemplates,
  onClose,
  onSave,
  onDelete,
}: RoutineModalProps) {
  const isEdit = Boolean(routine);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [color, setColor] = useState('#1a73e8');
  const [dayType, setDayType] = useState<DayType>('custom');
  const [defaultDietTemplateId, setDefaultDietTemplateId] = useState<string>('');
  const [cloneFromId, setCloneFromId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (routine) {
      setName(routine.name);
      setSubtitle(routine.subtitle || '');
      setColor(routine.color || '#1a73e8');
      setDayType(routine.dayType || 'custom');
      setDefaultDietTemplateId(routine.defaultDietTemplateId || '');
      setCloneFromId('');
    } else {
      setName('');
      setSubtitle('');
      setColor('#1a73e8');
      setDayType('training');
      setDefaultDietTemplateId('');
      setCloneFromId('');
    }
  }, [open, routine]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: routine?.id,
      name: name.trim(),
      subtitle: subtitle.trim(),
      color,
      dayType,
      defaultDietTemplateId: defaultDietTemplateId || null,
      cloneFromId: isEdit ? undefined : cloneFromId || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={isEdit ? 'Editar Template de Dia' : 'Novo Template de Dia'}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Nome do template</span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Dia de Treino, Semana de Prova, Folga..."
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Subtítulo / descrição curta</span>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ex.: Academia + Faculdade + Estágio"
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Tipo do dia</span>
            <select
              value={dayType}
              onChange={(e) => setDayType(e.target.value as DayType)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            >
              <option value="training">Dia de Treino</option>
              <option value="cardio">Dia de Cardio</option>
              <option value="rest">Dia de Descanso</option>
              <option value="custom">Personalizado</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Cor de destaque</span>
            <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-xs font-mono text-[var(--text-secondary)]">{color}</span>
            </div>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          <span>Dieta padrão vinculada a este template</span>
          <select
            value={defaultDietTemplateId}
            onChange={(e) => setDefaultDietTemplateId(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          >
            <option value="">Nenhuma dieta padrão</option>
            {dietTemplates.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.totals.kcal} kcal)
              </option>
            ))}
          </select>
        </label>

        {!isEdit && (
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Começar a partir de</span>
            <select
              value={cloneFromId}
              onChange={(e) => setCloneFromId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            >
              <option value="">Em branco</option>
              {routines.map((r) => (
                <option key={r.id} value={r.id}>
                  Copiar blocos de: {r.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-light)] pt-3">
          <div>
            {isEdit && routine && routines.length > 1 && (
              <button
                type="button"
                onClick={() => onDelete(routine.id)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
              >
                Excluir template
              </button>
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
