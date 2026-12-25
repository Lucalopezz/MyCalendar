import type {
  BiologicalSex,
  CalorieGoalMode,
  CalorieGoalSuggestion,
} from '@meu-espaco/shared';
import { round2 } from '../http/utils.js';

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
    description: 'Déficit de ~20% sobre o gasto total (foco em redução mais rápida, mantendo proteína alta).',
    deltaPercent: -20,
    proteinPerKg: 2.2,
    fatPerKg: 0.7,
  },
  {
    mode: 'cutting',
    label: 'Cutting moderado',
    description: 'Déficit sustentável de ~15% para perda de gordura preservando massa muscular e treino.',
    deltaPercent: -15,
    proteinPerKg: 2.1,
    fatPerKg: 0.75,
  },
  {
    mode: 'cutting_mild',
    label: 'Cutting leve / recomposição',
    description: 'Déficit suave de ~10% ideal para secar devagar ou fazer recomposição corporal.',
    deltaPercent: -10,
    proteinPerKg: 2.0,
    fatPerKg: 0.8,
  },
  {
    mode: 'maintenance',
    label: 'Manutenção / Reverse',
    description: 'Calorias iguais ao gasto energético total (GET) para manter peso e consolidar metabolismo.',
    deltaPercent: 0,
    proteinPerKg: 2.0,
    fatPerKg: 0.85,
  },
  {
    mode: 'bulking_lean',
    label: 'Bulking limpo (lean bulk)',
    description: 'Superávit controlado de ~10% para ganho de massa magra minimizando acúmulo de gordura.',
    deltaPercent: 10,
    proteinPerKg: 1.9,
    fatPerKg: 0.9,
  },
  {
    mode: 'bulking',
    label: 'Bulking clássico',
    description: 'Superávit de ~15% voltado para máximo suporte à progressão de carga e volume de treino.',
    deltaPercent: 15,
    proteinPerKg: 1.8,
    fatPerKg: 0.95,
  },
];

/**
 * Calcula a Taxa Metabólica Basal (TMB / BMR) em kcal/dia pela fórmula de
 * Mifflin-St Jeor:
 * - Masculino: `10 * peso(kg) + 6.25 * altura(cm) - 5 * idade + 5`
 * - Feminino:  `10 * peso(kg) + 6.25 * altura(cm) - 5 * idade - 161`
 */
export function calculateMifflinStJeorBmr(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: BiologicalSex
): number {
  const sexOffset = sex === 'male' ? 5 : -161;
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset);
}

/**
 * Calcula o Gasto Energético Total diário (GET / TDEE) multiplicando a TMB
 * pelo fator de atividade física.
 */
export function calculateTdee(bmrKcal: number, activityFactor: number): number {
  return Math.round(bmrKcal * activityFactor);
}

/**
 * Gera a lista de sugestões calóricas e de macronutrientes (em g e g/kg) para
 * cada objetivo (cutting, manutenção/reverse e bulking) a partir da TMB, do GET
 * e do peso corporal. Respeita piso seguro de calorias (>= 1200 kcal).
 */
export function buildCalorieGoalSuggestions(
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
    const suggestedCarbsPerKg = round2(suggestedCarbsG / safeWeight);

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
 * Sugere um fator de atividade física aproximado com base na rotina informada
 * de treinos semanais, sessões de cardio e média de passos diários.
 */
export function recommendActivityFactor(
  weeklyWorkouts: number,
  weeklyCardioSessions: number,
  dailySteps: number
): number {
  const exerciseLoad = weeklyWorkouts + weeklyCardioSessions * 0.65;

  if (dailySteps >= 12000 && exerciseLoad >= 7) return 1.9;
  if (dailySteps >= 9000 || exerciseLoad >= 6.5) return 1.725;
  if (dailySteps >= 6000 || exerciseLoad >= 3.5) return 1.55;
  if (dailySteps >= 4000 || exerciseLoad >= 1) return 1.375;
  return 1.2;
}
