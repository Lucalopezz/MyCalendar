import type {
  BiologicalSex,
  CalorieGoalMode,
  CalorieGoalSuggestion,
} from '@meu-espaco/shared';

interface GoalModeDefinition {
  mode: CalorieGoalMode;
  label: string;
  description: string;
  deltaPercent: number;
  proteinPerKg: number;
  fatPerKg: number;
}

const GOAL_DEFINITIONS: readonly GoalModeDefinition[] = [
  {
    mode: 'cutting_aggressive',
    label: 'Cutting mais intenso',
    description: 'Déficit de ~20% sobre o gasto total (redução mais rápida com proteína alta).',
    deltaPercent: -20,
    proteinPerKg: 2.2,
    fatPerKg: 0.7,
  },
  {
    mode: 'cutting',
    label: 'Cutting moderado',
    description: 'Déficit sustentável de ~15% preservando massa muscular e rendimento nos treinos.',
    deltaPercent: -15,
    proteinPerKg: 2.1,
    fatPerKg: 0.75,
  },
  {
    mode: 'cutting_mild',
    label: 'Cutting leve / recomposição',
    description: 'Déficit suave de ~10% para secar gradualmente ou recompor composição corporal.',
    deltaPercent: -10,
    proteinPerKg: 2.0,
    fatPerKg: 0.8,
  },
  {
    mode: 'maintenance',
    label: 'Manutenção / Reverse',
    description: 'Calorias iguais ao gasto energético total (GET) para estabilidade metabólica.',
    deltaPercent: 0,
    proteinPerKg: 2.0,
    fatPerKg: 0.85,
  },
  {
    mode: 'bulking_lean',
    label: 'Bulking limpo (lean bulk)',
    description: 'Superávit controlado de ~10% para hipertrofia minimizando ganho de gordura.',
    deltaPercent: 10,
    proteinPerKg: 1.9,
    fatPerKg: 0.9,
  },
  {
    mode: 'bulking',
    label: 'Bulking clássico',
    description: 'Superávit de ~15% para máximo suporte a cargas e volume alto de treino.',
    deltaPercent: 15,
    proteinPerKg: 1.8,
    fatPerKg: 0.95,
  },
];

/**
 * Calcula a Taxa Metabólica Basal (TMB) no cliente pela fórmula de Mifflin-St Jeor
 * para feedback instantâneo enquanto o usuário ajusta seus dados no perfil.
 */
export function computeLocalBmr(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: BiologicalSex
): number {
  const offset = sex === 'male' ? 5 : -161;
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + offset);
}

/**
 * Calcula o Gasto Energético Total diário (GET / TDEE) a partir da TMB e do fator de atividade.
 */
export function computeLocalTdee(bmrKcal: number, activityFactor: number): number {
  return Math.round(bmrKcal * activityFactor);
}

/**
 * Calcula as sugestões calóricas e de macronutrientes para todos os objetivos
 * no cliente, espelhando exatamente o cálculo oficial do servidor.
 */
export function buildLocalGoalSuggestions(
  bmrKcal: number,
  tdeeKcal: number,
  weightKg: number
): CalorieGoalSuggestion[] {
  const safeWeight = Math.max(30, weightKg);

  return GOAL_DEFINITIONS.map((def) => {
    const rawTarget = Math.round((tdeeKcal * (1 + def.deltaPercent / 100)) / 10) * 10;
    const suggestedKcal = Math.max(1200, Math.max(Math.round(bmrKcal * 0.9), rawTarget));
    const deltaKcal = suggestedKcal - tdeeKcal;

    const suggestedProteinG = Math.round(safeWeight * def.proteinPerKg);
    const suggestedFatG = Math.round(safeWeight * def.fatPerKg);
    const remainingKcal = Math.max(0, suggestedKcal - suggestedProteinG * 4 - suggestedFatG * 9);
    const suggestedCarbsG = Math.round(remainingKcal / 4);
    const suggestedCarbsPerKg = Math.round((suggestedCarbsG / safeWeight) * 100) / 100;

    return {
      mode: def.mode,
      label: def.label,
      description: def.description,
      deltaPercent: def.deltaPercent,
      deltaKcal,
      suggestedKcal,
      suggestedProteinPerKg: def.proteinPerKg,
      suggestedCarbsPerKg,
      suggestedFatPerKg: def.fatPerKg,
      suggestedProteinG,
      suggestedCarbsG,
      suggestedFatG,
    };
  });
}

/**
 * Recomenda o fator de atividade mais adequado com base nos treinos semanais,
 * sessões de cardio na semana e média de passos diários informados pelo usuário.
 */
export function recommendLocalActivityFactor(
  weeklyWorkouts: number,
  weeklyCardioSessions: number,
  dailySteps: number
): number {
  const load = weeklyWorkouts + weeklyCardioSessions * 0.65;
  if (dailySteps >= 12000 && load >= 7) return 1.9;
  if (dailySteps >= 9000 || load >= 6.5) return 1.725;
  if (dailySteps >= 6000 || load >= 3.5) return 1.55;
  if (dailySteps >= 4000 || load >= 1) return 1.375;
  return 1.2;
}
