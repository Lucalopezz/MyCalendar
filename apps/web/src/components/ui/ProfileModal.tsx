import {
  ACTIVITY_LEVEL_PRESETS,
  type BiologicalSex,
  type CalorieGoalMode,
  type UserProfile,
} from '@meu-espaco/shared';
import { Activity, Calculator, Check, Flame, Footprints, Info, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { profileApi } from '../../lib/api';
import {
  buildLocalGoalSuggestions,
  computeLocalBmr,
  computeLocalTdee,
  recommendLocalActivityFactor,
} from '../../lib/energy';
import { Modal } from './Modal';
import { useToast } from './Toast';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (profile: UserProfile) => void;
}

export function ProfileModal({ open, onClose, onSaved }: ProfileModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [age, setAge] = useState(22);
  const [heightCm, setHeightCm] = useState(175);
  const [bodyWeightKg, setBodyWeightKg] = useState(75);
  const [activityFactor, setActivityFactor] = useState(1.55);
  const [goalMode, setGoalMode] = useState<CalorieGoalMode>('maintenance');
  const [weeklyWorkouts, setWeeklyWorkouts] = useState(4);
  const [weeklyCardioSessions, setWeeklyCardioSessions] = useState(2);
  const [dailySteps, setDailySteps] = useState(7500);
  const [applySuggestionToGoals, setApplySuggestionToGoals] = useState(true);
  const [currentGoalKcal, setCurrentGoalKcal] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    profileApi
      .get()
      .then((p) => {
        setName(p.name || '');
        setSex(p.sex);
        setAge(p.age);
        setHeightCm(p.heightCm);
        setBodyWeightKg(p.bodyWeightKg);
        setActivityFactor(p.activityFactor);
        setGoalMode(p.goalMode);
        setWeeklyWorkouts(p.weeklyWorkouts);
        setWeeklyCardioSessions(p.weeklyCardioSessions);
        setDailySteps(p.dailySteps);
        setCurrentGoalKcal(p.nutritionGoals.targetKcal);
        setApplySuggestionToGoals(true);
      })
      .catch((err) => {
        toast(`Erro ao carregar perfil: ${(err as Error).message}`, 'error');
      })
      .finally(() => setLoading(false));
  }, [open, toast]);

  const bmr = useMemo(
    () => computeLocalBmr(bodyWeightKg, heightCm, age, sex),
    [bodyWeightKg, heightCm, age, sex]
  );
  const tdee = useMemo(() => computeLocalTdee(bmr, activityFactor), [bmr, activityFactor]);
  const suggestions = useMemo(
    () => buildLocalGoalSuggestions(bmr, tdee, bodyWeightKg),
    [bmr, tdee, bodyWeightKg]
  );
  const selectedSuggestion = useMemo(
    () => suggestions.find((s) => s.mode === goalMode) ?? suggestions[0],
    [suggestions, goalMode]
  );
  const recommendedFactor = useMemo(
    () => recommendLocalActivityFactor(weeklyWorkouts, weeklyCardioSessions, dailySteps),
    [weeklyWorkouts, weeklyCardioSessions, dailySteps]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await profileApi.update({
        name: name.trim(),
        sex,
        age: Math.max(12, Math.min(110, Math.round(age))),
        heightCm: Math.max(100, Math.min(250, Number(heightCm))),
        bodyWeightKg: Math.max(30, Math.min(350, Number(bodyWeightKg))),
        activityFactor: Math.max(1.1, Math.min(2.4, Number(activityFactor))),
        goalMode,
        weeklyWorkouts: Math.max(0, Math.min(14, Math.round(weeklyWorkouts))),
        weeklyCardioSessions: Math.max(0, Math.min(14, Math.round(weeklyCardioSessions))),
        dailySteps: Math.max(0, Math.min(50000, Math.round(dailySteps))),
        applySuggestionToGoals,
      });
      onSaved?.(updated);
      toast(
        applySuggestionToGoals
          ? `Perfil salvo e metas da dieta atualizadas (${updated.nutritionGoals.targetKcal} kcal · ${updated.bodyWeightKg} kg)`
          : `Perfil salvo (${updated.bodyWeightKg} kg sincronizado em toda a aplicação)`
      );
      onClose();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Perfil corporal e gasto energético"
      subtitle="Fórmula de Mifflin-St Jeor como base única de peso, gasto diário e metas em toda a aplicação."
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
          Carregando perfil...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Dados Corporais */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              1. Dados pessoais (base da fórmula Mifflin-St Jeor)
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-1">
                <span>Sexo biológico</span>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as BiologicalSex)}
                  className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)]"
                >
                  <option value="male">Masculino</option>
                  <option value="female">Feminino</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Idade (anos)</span>
                <input
                  type="number"
                  min={12}
                  max={110}
                  required
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Altura (cm)</span>
                <input
                  type="number"
                  min={100}
                  max={250}
                  step={0.5}
                  required
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Peso (kg)</span>
                <input
                  type="number"
                  min={30}
                  max={350}
                  step={0.1}
                  required
                  value={bodyWeightKg}
                  onChange={(e) => setBodyWeightKg(Number(e.target.value))}
                  className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--text)]"
                />
              </label>

              <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)] sm:col-span-1">
                <span>Nome (opcional)</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Lucas"
                  className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </label>
            </div>
          </section>

          {/* 2. Guia + Seletor de Fator de Atividade */}
          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text)]">
                  <Activity className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>2. Como escolher seu fator de atividade</span>
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Informe sua rotina semanal abaixo para receber uma recomendação ou selecione
                  diretamente um dos níveis (considere passos diários, treinos e cardio juntos).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivityFactor(recommendedFactor)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Usar sugerido ({recommendedFactor})</span>
              </button>
            </div>

            {/* Auxiliar de rotina (treinos, cardio, passos) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Treinos/semana</span>
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={weeklyWorkouts}
                  onChange={(e) => setWeeklyWorkouts(Number(e.target.value))}
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--text)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Cardios/semana</span>
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={weeklyCardioSessions}
                  onChange={(e) => setWeeklyCardioSessions(Number(e.target.value))}
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--text)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Footprints className="h-3 w-3" />
                  Passos/dia (média)
                </span>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  step={500}
                  value={dailySteps}
                  onChange={(e) => setDailySteps(Number(e.target.value))}
                  className="min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--text)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Fator ativo (ajuste fino)</span>
                <input
                  type="number"
                  min={1.1}
                  max={2.4}
                  step={0.025}
                  required
                  value={activityFactor}
                  onChange={(e) => setActivityFactor(Number(e.target.value))}
                  className="min-h-[38px] rounded-xl border border-[var(--primary)]/50 bg-[var(--bg)] px-3 py-1.5 text-sm font-bold text-[var(--primary)]"
                />
              </label>
            </div>

            {/* Cards clicáveis com explicação de cada nível */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ACTIVITY_LEVEL_PRESETS.map((preset) => {
                const selected = Math.abs(activityFactor - preset.factor) < 0.005;
                const isRec = Math.abs(recommendedFactor - preset.factor) < 0.005;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setActivityFactor(preset.factor)}
                    className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition cursor-pointer ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/70'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-[var(--text)]">
                        {preset.label}{' '}
                        <span className="font-mono text-[var(--primary)]">({preset.factor})</span>
                      </span>
                      {isRec && (
                        <span className="rounded-full bg-[var(--success-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                          Sugerido
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {preset.workoutsGuide} · {preset.cardioGuide}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {preset.stepsGuide} — {preset.routineGuide}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Resultado Mifflin-St Jeor em tempo real */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <Calculator className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>TMB (Basal — Mifflin-St Jeor)</span>
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text)]">
                {bmr} <span className="text-xs font-medium text-[var(--text-muted)]">kcal/dia</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Gasto em repouso absoluto
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <Flame className="h-3.5 w-3.5 text-[#e67c00]" />
                <span>GET / TDEE (Manutenção)</span>
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text)]">
                {tdee}{' '}
                <span className="text-xs font-medium text-[var(--text-muted)]">kcal/dia</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                TMB × {activityFactor} (fator de atividade)
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--primary)]/40 bg-[var(--primary-soft)]/60 p-3.5">
              <div className="text-xs font-semibold text-[var(--primary)]">
                Sugestão para seu objetivo
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text)]">
                {selectedSuggestion.suggestedKcal}{' '}
                <span className="text-xs font-medium text-[var(--text-secondary)]">kcal/dia</span>
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
                P {selectedSuggestion.suggestedProteinG}g · C {selectedSuggestion.suggestedCarbsG}g
                · G {selectedSuggestion.suggestedFatG}g
              </div>
            </div>
          </section>

          {/* 4. Objetivo calórico */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              3. Selecione o objetivo da dieta
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {suggestions.map((sug) => {
                const selected = sug.mode === goalMode;
                return (
                  <button
                    key={sug.mode}
                    type="button"
                    onClick={() => setGoalMode(sug.mode)}
                    className={`flex flex-col justify-between gap-1.5 rounded-xl border p-3 text-left transition cursor-pointer ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/70'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-[var(--text)]">{sug.label}</span>
                        {selected && <Check className="h-4 w-4 shrink-0 text-[var(--primary)]" />}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                        {sug.description}
                      </p>
                    </div>
                    <div className="border-t border-[var(--border-light)] pt-1.5 text-xs tabular-nums">
                      <strong className="text-[var(--text)]">{sug.suggestedKcal} kcal</strong>
                      <span className="ml-1.5 text-[11px] text-[var(--text-secondary)]">
                        ({sug.deltaKcal > 0 ? `+${sug.deltaKcal}` : sug.deltaKcal} kcal)
                      </span>
                      <div className="text-[10.5px] text-[var(--text-muted)]">
                        P {sug.suggestedProteinPerKg} · C {sug.suggestedCarbsPerKg} · G{' '}
                        {sug.suggestedFatPerKg} g/kg
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Sincronização unificada */}
          <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={applySuggestionToGoals}
              onChange={(e) => setApplySuggestionToGoals(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--primary)]"
            />
            <div className="space-y-0.5">
              <div className="font-semibold text-[var(--text)]">
                Aplicar sugestão de calorias e macros ({selectedSuggestion.suggestedKcal} kcal) às
                metas da Dieta
              </div>
              <p className="text-[var(--text-secondary)]">
                <Info className="mr-1 inline h-3.5 w-3.5 align-text-bottom text-[var(--primary)]" />
                O peso corporal ({bodyWeightKg} kg) é sempre sincronizado automaticamente em toda a
                aplicação.{' '}
                {currentGoalKcal !== null && (
                  <span>Meta atual salva na Dieta: {currentGoalKcal} kcal.</span>
                )}
              </p>
            </div>
          </label>

          <div className="flex justify-end gap-2 border-t border-[var(--border-light)] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Salvando...' : 'Salvar perfil'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
