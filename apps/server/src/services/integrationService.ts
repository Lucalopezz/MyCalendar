import {
  WEEK_DAYS,
  type UnifiedDayView,
  type UnifiedWeekOverview,
  type UpdateWeekDayIntegrationInput,
  type WeekDayKey,
} from '@meu-espaco/shared';
import { notFound } from '../http/errors.js';
import type { IntegrationRepository } from '../repositories/integrationRepo.js';
import type { CalendarService } from './calendarService.js';
import type { DietService } from './dietService.js';
import type { WorkoutsService } from './workoutsService.js';

export class IntegrationService {
  constructor(
    private readonly repo: IntegrationRepository,
    private readonly calendarService: CalendarService,
    private readonly workoutsService: WorkoutsService,
    private readonly dietService: DietService
  ) {}

  /**
   * Monta o panorama semanal unificado combinando rotina, sessão de treino e dieta
   * de cada dia da semana. A dieta segue precedência: override do dia > dieta padrão da rotina > nenhuma.
   */
  getWeekOverview(): UnifiedWeekOverview {
    const entries = new Map(this.repo.listWeekIntegration().map((e) => [e.dayKey, e]));
    const routines = new Map(this.calendarService.listRoutines().map((r) => [r.id, r]));
    const diets = new Map(this.dietService.listTemplates().map((d) => [d.id, d]));
    const fallbackRoutine = this.calendarService.listRoutines()[0];

    const days = WEEK_DAYS.map((dayMeta) => {
      const entry = entries.get(dayMeta.key);
      const routine = (entry ? routines.get(entry.routineId) : null) ?? fallbackRoutine;

      const workoutInfo = entry?.workoutSessionId
        ? this.workoutsService.getSessionWithPlan(entry.workoutSessionId)
        : null;

      let dietTemplate = null;
      let dietSource: 'override' | 'routine_default' | 'none' = 'none';

      if (entry?.dietTemplateId && diets.has(entry.dietTemplateId)) {
        dietTemplate = diets.get(entry.dietTemplateId)!;
        dietSource = 'override';
      } else if (routine?.defaultDietTemplateId && diets.has(routine.defaultDietTemplateId)) {
        dietTemplate = diets.get(routine.defaultDietTemplateId)!;
        dietSource = 'routine_default';
      }

      return {
        dayKey: dayMeta.key,
        dayLabel: dayMeta.label,
        routineId: routine?.id ?? '',
        routineName: routine?.name ?? 'Rotina',
        routineColor: routine?.color ?? '#1a73e8',
        dayType: routine?.dayType ?? 'custom',
        workoutSessionId: workoutInfo?.session.id ?? null,
        workoutSessionName: workoutInfo?.session.name ?? null,
        workoutPlanName: workoutInfo?.planName ?? null,
        dietTemplateId: dietTemplate?.id ?? null,
        dietTemplateName: dietTemplate?.name ?? null,
        dietKcal: dietTemplate?.totals.kcal ?? null,
        dietSource,
      };
    });

    return { days };
  }

  /**
   * Retorna a visão detalhada de um único dia da semana com rotina completa,
   * sessão de treino associada e template de dieta resolvido por precedência.
   */
  getUnifiedDay(dayKey: WeekDayKey): UnifiedDayView {
    const dayMeta = WEEK_DAYS.find((d) => d.key === dayKey);
    if (!dayMeta) throw notFound('Dia da semana inválido.');

    const entry = this.repo.getWeekDay(dayKey);
    const routine = entry
      ? this.calendarService.getRoutine(entry.routineId)
      : this.calendarService.listRoutines()[0];
    if (!routine) throw notFound('Nenhuma rotina configurada.');

    const workoutInfo = entry?.workoutSessionId
      ? this.workoutsService.getSessionWithPlan(entry.workoutSessionId)
      : null;

    let dietTemplate = null;
    let dietSource: 'override' | 'routine_default' | 'none' = 'none';

    if (entry?.dietTemplateId) {
      try {
        dietTemplate = this.dietService.getTemplate(entry.dietTemplateId);
        dietSource = 'override';
      } catch {
        dietTemplate = null;
      }
    }
    if (!dietTemplate && routine.defaultDietTemplateId) {
      try {
        dietTemplate = this.dietService.getTemplate(routine.defaultDietTemplateId);
        dietSource = 'routine_default';
      } catch {
        dietTemplate = null;
      }
    }

    return {
      dayKey,
      dayLabel: dayMeta.label,
      routine,
      workoutSession: workoutInfo?.session ?? null,
      workoutPlanName: workoutInfo?.planName ?? null,
      dietTemplate,
      dietSource,
      nutritionGoals: this.dietService.getGoals(),
    };
  }

  updateWeekDay(dayKey: WeekDayKey, patch: UpdateWeekDayIntegrationInput): UnifiedDayView {
    if (patch.routineId) {
      this.calendarService.getRoutine(patch.routineId);
    }
    if (patch.workoutSessionId) {
      const found = this.workoutsService.getSessionWithPlan(patch.workoutSessionId);
      if (!found) throw notFound('Sessão de treino não encontrada.');
    }
    if (patch.dietTemplateId) {
      this.dietService.getTemplate(patch.dietTemplateId);
    }
    const updated = this.repo.updateWeekDay(dayKey, patch);
    if (!updated) throw notFound('Dia da semana não encontrado.');
    return this.getUnifiedDay(dayKey);
  }

  syncWeekFromWorkoutPlan(planId: string): UnifiedWeekOverview {
    const plan = this.workoutsService.getPlan(planId);
    this.repo.syncWeekSessions(plan.weekSchedule);
    return this.getWeekOverview();
  }
}
