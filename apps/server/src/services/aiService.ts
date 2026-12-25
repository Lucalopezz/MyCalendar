import {
  WEEK_DAYS,
  type AiCalendarSnapshot,
  type AiContextQueryOptions,
  type AiDietQueryOptions,
  type AiDietSnapshot,
  type AiFullContextSnapshot,
  type AiManifest,
  type AiWorkoutsQueryOptions,
  type AiWorkoutsSnapshot,
  type WeekDayKey,
} from '@meu-espaco/shared';
import { computeRoutineStats } from '../utils/calendar.js';
import { formatDuration, parseTimeToMinutes } from '../utils/time.js';
import { applyVolumeLayersToPlan } from '../utils/workoutVolume.js';
import type { CalendarService } from './calendarService.js';
import type { DietService } from './dietService.js';
import type { IntegrationService } from './integrationService.js';
import type { ProfileService } from './profileService.js';
import type { WorkoutsService } from './workoutsService.js';

export class AiService {
  constructor(
    private readonly calendarService: CalendarService,
    private readonly workoutsService: WorkoutsService,
    private readonly dietService: DietService,
    private readonly integrationService: IntegrationService,
    private readonly profileService: ProfileService
  ) {}

  /**
   * Monta o manifesto auto-descritivo listando todas as rotas somente-leitura
   * disponíveis para consulta por assistentes de IA (em JSON e Markdown).
   */
  getManifest(baseUrl: string, tokenProtected: boolean): AiManifest {
    const cleanBase = baseUrl.replace(/\/$/, '');
    return {
      service: 'Meu Espaço',
      version: '1.1.0',
      mode: 'read-only',
      generatedAt: new Date().toISOString(),
      tokenProtected,
      usageNotes: [
        'Todos os endpoints /api/ai/* são estritamente somente leitura (GET).',
        'Adicione ?format=markdown ou use o sufixo .md em qualquer rota para obter resposta em Markdown enxuto.',
        'Use ?activeOnly=true (ou ?currentOnly=true) em /api/ai/context, /api/ai/workouts e /api/ai/diet para retornar apenas o treino vigente e a dieta vigente.',
        'Em /api/ai/workouts e /api/ai/context, use ?includeCatalog=true para incluir o catálogo completo de exercícios.',
        ...(tokenProtected
          ? ['Autenticação ativa: envie Authorization: Bearer <AI_READ_TOKEN> ou ?token=<AI_READ_TOKEN>.']
          : ['Acesso aberto na rede atual (defina AI_READ_TOKEN no .env se expor publicamente na internet).']),
      ],
      endpoints: [
        {
          name: 'Contexto completo',
          description: 'Visão unificada de Calendário + Semana + Treinos + Dieta (aceita ?activeOnly=true).',
          jsonUrl: `${cleanBase}/api/ai/context`,
          markdownUrl: `${cleanBase}/api/ai/context.md`,
        },
        {
          name: 'Contexto vigente (treino e dieta atuais)',
          description: 'Atalho filtrado apenas para o plano de treino vigente e a dieta vigente.',
          jsonUrl: `${cleanBase}/api/ai/context?activeOnly=true`,
          markdownUrl: `${cleanBase}/api/ai/context.md?activeOnly=true`,
        },
        {
          name: 'Treinos e volume semanal',
          description: 'Planos/splits, camadas de volume, sessões, séries, reps e volume direto/fracionado.',
          jsonUrl: `${cleanBase}/api/ai/workouts`,
          markdownUrl: `${cleanBase}/api/ai/workouts.md`,
        },
        {
          name: 'Dieta e nutrição',
          description: 'Metas corporais (g/kg), dieta vigente, refeições, opções equivalentes e timeline de progressões.',
          jsonUrl: `${cleanBase}/api/ai/diet`,
          markdownUrl: `${cleanBase}/api/ai/diet.md`,
        },
        {
          name: 'Calendário e rotinas',
          description: 'Semana integrada (rotina + treino + dieta) e templates de dia com blocos.',
          jsonUrl: `${cleanBase}/api/ai/calendar`,
          markdownUrl: `${cleanBase}/api/ai/calendar.md`,
        },
      ],
    };
  }

  /**
   * Consolida o snapshot limpo de treinos com nomes de grupamentos resolvidos,
   * camada de volume ativa aplicada, agenda semanal e catálogo opcional.
   */
  getWorkoutsSnapshot(opts: AiWorkoutsQueryOptions = {}): AiWorkoutsSnapshot {
    const muscles = this.workoutsService.listMuscleGroups();
    const muscleNameMap = new Map(muscles.map((m) => [m.id, m.name]));
    const allExercises = this.workoutsService.listExercises();
    const allPlans = this.workoutsService.listPlans();

    const activePlan = allPlans.find((p) => p.active) ?? null;
    const selectedPlans = opts.activeOnly ? allPlans.filter((p) => p.active) : allPlans;

    const plans = selectedPlans.map((plan) => {
      const effectivePlan = applyVolumeLayersToPlan(plan, plan.activeLayerId);
      const sessionNameMap = new Map(effectivePlan.sessions.map((s) => [s.id, s.name]));
      const weekSchedule = {} as Record<WeekDayKey, string | null>;
      const daysBySession = new Map<string, string[]>();

      for (const day of WEEK_DAYS) {
        const sid = plan.weekSchedule[day.key] ?? null;
        weekSchedule[day.key] = sid ? (sessionNameMap.get(sid) ?? null) : null;
        if (sid) {
          const list = daysBySession.get(sid) ?? [];
          list.push(day.label);
          daysBySession.set(sid, list);
        }
      }

      const sessions = effectivePlan.sessions.map((session) => ({
        name: session.name,
        subtitle: session.subtitle,
        totalSets: session.exercises.reduce((sum, e) => sum + e.sets, 0),
        scheduledDays: daysBySession.get(session.id) ?? [],
        exercises: session.exercises.map((item) => ({
          name: item.exercise?.name ?? item.exerciseId,
          sets: item.sets,
          repRange: item.repRange,
          baseLoadKg: item.baseLoadKg,
          restSeconds: item.restSeconds,
          primaryMuscle: item.exercise
            ? (muscleNameMap.get(item.exercise.primaryMuscleId) ?? item.exercise.primaryMuscleId)
            : 'Não definido',
          secondaryMuscles: item.exercise
            ? item.exercise.secondaryMuscles.map(
                (sec) => muscleNameMap.get(sec.muscleGroupId) ?? sec.muscleGroupId
              )
            : [],
          equipment: item.exercise?.equipment ?? '',
          notes: item.notes,
        })),
      }));

      const weeklyVolumeByMuscle = plan.volume.byMuscle.map((m) => ({
        muscle: m.muscleName,
        region: m.region,
        directSets: m.directSets,
        secondarySets: m.secondarySets,
        totalFractionalSets: m.totalSets,
        targetRange: `${m.minSets}–${m.maxSets}`,
        statusDirect: m.statusDirect,
        statusTotal: m.statusTotal,
      }));

      const volumeLayers = plan.layers.map((layer) => ({
        name: layer.name,
        description: layer.description,
        active: plan.activeLayerId === layer.id,
        extraExercisesCount: layer.items.filter((i) => i.action === 'add_exercise').length,
        setsAdjustmentsCount: layer.items.filter((i) => i.action === 'add_sets').length,
      }));

      return {
        name: plan.name,
        subtitle: plan.subtitle,
        active: plan.active,
        activeLayerName: plan.activeLayerName,
        volumeLayers,
        sessionsPerWeek: plan.volume.sessionsPerWeek,
        totalDirectSetsPerWeek: plan.volume.totalDirectSets,
        weekSchedule,
        sessions,
        weeklyVolumeByMuscle,
      };
    });

    const performedCount = allExercises.filter((e) => e.performed).length;

    return {
      generatedAt: new Date().toISOString(),
      activePlanName: activePlan?.name ?? null,
      plansCount: allPlans.length,
      catalogSummary: {
        totalExercises: allExercises.length,
        performedInHistory: performedCount,
        additionalSuggestions: allExercises.length - performedCount,
      },
      plans,
      ...(opts.includeCatalog
        ? {
            exerciseCatalog: allExercises.map((e) => ({
              name: e.name,
              primaryMuscle: muscleNameMap.get(e.primaryMuscleId) ?? e.primaryMuscleId,
              secondaryMuscles: e.secondaryMuscles.map(
                (sec) => muscleNameMap.get(sec.muscleGroupId) ?? sec.muscleGroupId
              ),
              equipment: e.equipment,
              performedBefore: e.performed,
              notes: e.notes,
            })),
          }
        : {}),
    };
  }

  /**
   * Consolida o snapshot limpo de nutrição com metas corporais, templates de dieta
   * (suportando filtro `activeOnly` para a dieta vigente), refeições equivalentes,
   * timeline de progressões e receitas compostas.
   */
  getDietSnapshot(opts: AiDietQueryOptions = {}): AiDietSnapshot {
    const goals = this.dietService.getGoals();
    const allTemplates = this.dietService.listTemplates();
    const activeDiet = allTemplates.find((t) => t.active) ?? null;
    const selectedTemplates = opts.activeOnly
      ? allTemplates.filter((t) => t.active)
      : allTemplates;
    const recipes = this.dietService.listRecipes();
    const profile = this.profileService.getProfile();
    const weightHistory = this.profileService.getWeightHistory();

    return {
      generatedAt: new Date().toISOString(),
      activeDietName: activeDiet?.name ?? null,
      templatesCount: allTemplates.length,
      profile: {
        name: profile.name,
        sex: profile.sex,
        age: profile.age,
        heightCm: profile.heightCm,
        bodyWeightKg: profile.bodyWeightKg,
        activityFactor: profile.activityFactor,
        weeklyWorkouts: profile.weeklyWorkouts,
        weeklyCardioSessions: profile.weeklyCardioSessions,
        dailySteps: profile.dailySteps,
        bmrKcal: profile.bmrKcal,
        tdeeKcal: profile.tdeeKcal,
        goalMode: profile.selectedSuggestion.label,
        suggestedGoalKcal: profile.selectedSuggestion.suggestedKcal,
      },
      ...(weightHistory.entries.length > 0
        ? {
            weightTracking: {
              latestWeightKg: weightHistory.stats.latestWeightKg,
              latestDate: weightHistory.stats.latestDate,
              rollingAvg7d: weightHistory.stats.rollingAvg7d,
              weeklyDeltaKg: weightHistory.stats.weeklyDeltaKg,
              minWeightKg: weightHistory.stats.minWeightKg,
              maxWeightKg: weightHistory.stats.maxWeightKg,
              recentLogs: weightHistory.entries.slice(-30).map((e) => ({
                logDate: e.logDate,
                weightKg: e.weightKg,
                fasting: e.fasting,
                notes: e.notes,
              })),
            },
          }
        : {}),
      goals: {
        bodyWeightKg: goals.bodyWeightKg,
        targetKcal: goals.targetKcal,
        proteinPerKg: goals.proteinPerKg,
        carbsPerKg: goals.carbsPerKg,
        fatPerKg: goals.fatPerKg,
        targetProteinG: goals.targetProteinG ?? Math.round(goals.bodyWeightKg * goals.proteinPerKg),
        targetCarbsG: goals.targetCarbsG ?? Math.round(goals.bodyWeightKg * goals.carbsPerKg),
        targetFatG: goals.targetFatG ?? Math.round(goals.bodyWeightKg * goals.fatPerKg),
        fiberG: goals.fiberG,
      },
      templates: selectedTemplates.map((tpl) => ({
        name: tpl.name,
        subtitle: tpl.subtitle,
        goalType: tpl.goalType,
        active: tpl.active,
        currentStageLabel: tpl.currentStageLabel,
        notes: tpl.notes,
        totals: tpl.totals,
        perKg: tpl.perKg,
        meals: tpl.meals.map((meal) => ({
          name: meal.name,
          suggestedTime: meal.suggestedTime,
          notes: meal.notes,
          totals: meal.totals,
          items: meal.items.map((item) => ({
            name: item.label,
            itemType: item.itemType,
            grams: item.grams,
            servings: item.servings,
            kcal: item.nutrients.kcal,
            proteinG: item.nutrients.proteinG,
            carbsG: item.nutrients.carbsG,
            fatG: item.nutrients.fatG,
            fiberG: item.nutrients.fiberG,
            notes: item.notes,
          })),
          alternatives: (meal.alternatives ?? []).map((alt) => ({
            name: alt.name,
            notes: alt.notes,
            totals: alt.totals,
            items: alt.items.map((item) => ({
              name: item.label,
              itemType: item.itemType,
              grams: item.grams,
              servings: item.servings,
              kcal: item.nutrients.kcal,
              proteinG: item.nutrients.proteinG,
              carbsG: item.nutrients.carbsG,
              fatG: item.nutrients.fatG,
              fiberG: item.nutrients.fiberG,
              notes: item.notes,
            })),
          })),
        })),
        revisionsTimeline: (tpl.revisions ?? []).map((rev) => ({
          versionNumber: rev.versionNumber,
          label: rev.label,
          notes: rev.notes,
          kcal: rev.totals.kcal,
          proteinG: rev.totals.proteinG,
          carbsG: rev.totals.carbsG,
          fatG: rev.totals.fatG,
          createdAt: rev.createdAt,
        })),
      })),
      recipes: recipes.map((rec) => ({
        name: rec.name,
        servings: rec.servings,
        totalGrams: rec.totalGrams,
        perServing: rec.perServing,
        ingredients: rec.ingredients.map((i) => ({
          foodName: i.foodName,
          grams: i.grams,
        })),
      })),
    };
  }

  /**
   * Consolida o snapshot de calendário combinando visão semanal integrada e
   * templates de dia com blocos ordenados cronologicamente.
   */
  getCalendarSnapshot(): AiCalendarSnapshot {
    const state = this.calendarService.getState();
    const week = this.integrationService.getWeekOverview();
    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));

    return {
      generatedAt: new Date().toISOString(),
      wakeTime: state.settings.wakeTime,
      sleepTime: state.settings.sleepTime,
      weekOverview: week.days.map((d) => ({
        dayKey: d.dayKey,
        dayLabel: d.dayLabel,
        routineName: d.routineName,
        dayType: d.dayType,
        workoutSession: d.workoutSessionName,
        workoutPlan: d.workoutPlanName,
        dietTemplate: d.dietTemplateName,
        dietKcal: d.dietKcal,
      })),
      routines: state.routines.map((rt) => {
        const stats = rt.stats ?? computeRoutineStats(rt, state.settings);
        const sortedBlocks = [...rt.blocks].sort(
          (a, b) => (parseTimeToMinutes(a.start) ?? 0) - (parseTimeToMinutes(b.start) ?? 0)
        );
        return {
          name: rt.name,
          subtitle: rt.subtitle,
          dayType: rt.dayType,
          occupiedFormatted: formatDuration(stats.totalMinutes),
          freeAwakeFormatted: formatDuration(stats.freeMinutes),
          blocks: sortedBlocks.map((b) => ({
            start: b.start,
            end: b.end,
            title: b.title,
            category: catMap.get(b.categoryId) ?? b.categoryId,
            optional: b.optional,
            notes: b.notes,
          })),
        };
      }),
    };
  }

  /**
   * Monta o contexto completo (Calendário + Treinos + Dieta) em uma única resposta,
   * repassando `activeOnly` tanto para treinos quanto para dieta.
   */
  getFullContext(opts: AiContextQueryOptions = {}): AiFullContextSnapshot {
    return {
      generatedAt: new Date().toISOString(),
      service: 'Meu Espaço',
      version: '1.1.0',
      mode: 'read-only',
      calendar: this.getCalendarSnapshot(),
      workouts: this.getWorkoutsSnapshot({
        activeOnly: opts.activeOnly,
        includeCatalog: opts.includeCatalog,
      }),
      diet: this.getDietSnapshot({
        activeOnly: opts.activeOnly,
      }),
    };
  }
}
