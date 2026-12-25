import type { BiologicalSex, CalorieGoalMode, UserProfile } from '@meu-espaco/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '../components/ui/Toast';
import { profileApi } from '../lib/api';
import {
  buildLocalGoalSuggestions,
  computeLocalBmr,
  computeLocalTdee,
  recommendLocalActivityFactor,
} from '../lib/energy';

export interface UseEnergyProfileOptions {
  open: boolean;
  onClose: () => void;
  onSaved?: (profile: UserProfile) => void;
}

/**
 * Hook que concentra o estado, carregamento, cálculo em tempo real (Mifflin-St Jeor)
 * e persistência do perfil corporal e das metas calóricas sincronizadas.
 */
export function useEnergyProfile({ open, onClose, onSaved }: UseEnergyProfileOptions) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [age, setAge] = useState(25);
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

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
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
    },
    [
      activityFactor,
      age,
      applySuggestionToGoals,
      bodyWeightKg,
      dailySteps,
      goalMode,
      heightCm,
      name,
      onClose,
      onSaved,
      sex,
      toast,
      weeklyCardioSessions,
      weeklyWorkouts,
    ]
  );

  return {
    loading,
    saving,
    name,
    setName,
    sex,
    setSex,
    age,
    setAge,
    heightCm,
    setHeightCm,
    bodyWeightKg,
    setBodyWeightKg,
    activityFactor,
    setActivityFactor,
    goalMode,
    setGoalMode,
    weeklyWorkouts,
    setWeeklyWorkouts,
    weeklyCardioSessions,
    setWeeklyCardioSessions,
    dailySteps,
    setDailySteps,
    applySuggestionToGoals,
    setApplySuggestionToGoals,
    currentGoalKcal,
    bmr,
    tdee,
    suggestions,
    selectedSuggestion,
    recommendedFactor,
    handleSubmit,
  };
}
