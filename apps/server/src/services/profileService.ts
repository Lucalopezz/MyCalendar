import type {
  CreateWeightLogInput,
  ImportWeightLogsResult,
  ImportWeightLogsTextInput,
  UpdateNutritionGoalsInput,
  UpdateUserProfileInput,
  UpdateWeightLogInput,
  UserProfile,
  WeightHistoryResponse,
} from '@meu-espaco/shared';
import { badRequest, notFound } from '../http/errors.js';
import { makeId } from '../http/utils.js';
import type { DietRepository } from '../repositories/dietRepo.js';
import type { ProfileRepository } from '../repositories/profileRepo.js';
import {
  buildCalorieGoalSuggestions,
  calculateMifflinStJeorBmr,
  calculateTdee,
} from '../utils/energy.js';
import { computeWeightStats, parseWeightLogsBulkText } from '../utils/weight.js';

export class ProfileService {
  constructor(
    private readonly profileRepo: ProfileRepository,
    private readonly dietRepo: DietRepository
  ) {}

  /**
   * Retorna o perfil completo do usuário combinado com `nutrition_goals` como fonte
   * única de peso corporal, calculando TMB (Mifflin-St Jeor), GET (TDEE) e sugestões
   * calóricas e de macros por objetivo.
   */
  getProfile(): UserProfile {
    const raw = this.profileRepo.getProfileRow();
    const nutritionGoals = this.dietRepo.getGoals();
    const bodyWeightKg = nutritionGoals.bodyWeightKg;

    const bmrKcal = calculateMifflinStJeorBmr(bodyWeightKg, raw.heightCm, raw.age, raw.sex);
    const tdeeKcal = calculateTdee(bmrKcal, raw.activityFactor);
    const suggestions = buildCalorieGoalSuggestions(bmrKcal, tdeeKcal, bodyWeightKg);
    const selectedSuggestion =
      suggestions.find((s) => s.mode === raw.goalMode) ??
      suggestions.find((s) => s.mode === 'maintenance') ??
      suggestions[0];

    return {
      name: raw.name,
      sex: raw.sex,
      age: raw.age,
      heightCm: raw.heightCm,
      bodyWeightKg,
      activityFactor: raw.activityFactor,
      goalMode: raw.goalMode,
      weeklyWorkouts: raw.weeklyWorkouts,
      weeklyCardioSessions: raw.weeklyCardioSessions,
      dailySteps: raw.dailySteps,
      bmrKcal,
      tdeeKcal,
      selectedSuggestion,
      suggestions,
      nutritionGoals,
      updatedAt: raw.updatedAt,
    };
  }

  /**
   * Atualiza os dados do perfil e sincroniza o peso corporal com `nutrition_goals`.
   * Quando `applySuggestionToGoals` é true, aplica também a meta calórica e os g/kg
   * sugeridos para o objetivo selecionado em toda a aplicação.
   */
  updateProfile(input: UpdateUserProfileInput): UserProfile {
    const cur = this.profileRepo.getProfileRow();
    const curGoals = this.dietRepo.getGoals();
    const now = new Date().toISOString();

    const nextProfile = {
      name: input.name !== undefined ? input.name.trim() : cur.name,
      sex: input.sex ?? cur.sex,
      age: input.age ?? cur.age,
      heightCm: input.heightCm ?? cur.heightCm,
      activityFactor: input.activityFactor ?? cur.activityFactor,
      goalMode: input.goalMode ?? cur.goalMode,
      weeklyWorkouts: input.weeklyWorkouts ?? cur.weeklyWorkouts,
      weeklyCardioSessions: input.weeklyCardioSessions ?? cur.weeklyCardioSessions,
      dailySteps: input.dailySteps ?? cur.dailySteps,
      updatedAt: now,
    };

    const nextWeightKg = input.bodyWeightKg ?? curGoals.bodyWeightKg;
    let goalsPatch: UpdateNutritionGoalsInput | undefined;

    if (input.applySuggestionToGoals) {
      const bmr = calculateMifflinStJeorBmr(
        nextWeightKg,
        nextProfile.heightCm,
        nextProfile.age,
        nextProfile.sex
      );
      const tdee = calculateTdee(bmr, nextProfile.activityFactor);
      const suggestions = buildCalorieGoalSuggestions(bmr, tdee, nextWeightKg);
      const selected =
        suggestions.find((s) => s.mode === nextProfile.goalMode) ?? suggestions[0];

      goalsPatch = {
        bodyWeightKg: nextWeightKg,
        targetKcal: selected.suggestedKcal,
        proteinPerKg: selected.suggestedProteinPerKg,
        carbsPerKg: selected.suggestedCarbsPerKg,
        fatPerKg: selected.suggestedFatPerKg,
      };
    } else if (input.bodyWeightKg !== undefined) {
      goalsPatch = { bodyWeightKg: nextWeightKg };
    }

    this.profileRepo.saveProfileAndSyncGoals({
      profile: nextProfile,
      goalsPatch,
    });

    return this.getProfile();
  }

  getWeightHistory(): WeightHistoryResponse {
    const entries = this.profileRepo.listWeightLogs();
    return {
      entries,
      stats: computeWeightStats(entries),
    };
  }

  /**
   * Registra uma pesagem (ou observação sem peso) em uma data específica e,
   * quando `syncCurrentWeight` está ativo, sincroniza o peso mais recente da série
   * com `nutrition_goals.body_weight_kg`.
   */
  createWeightLog(input: CreateWeightLogInput): WeightHistoryResponse {
    const hasWeight = input.weightKg !== null && input.weightKg !== undefined;
    const cleanNotes = (input.notes ?? '').trim();
    if (!hasWeight && !cleanNotes) {
      throw badRequest('Informe o peso em kg ou uma observação para o registro.');
    }

    this.profileRepo.createWeightLogsBulk([
      {
        id: makeId('wlog'),
        logDate: input.logDate,
        weightKg: hasWeight ? Number(input.weightKg) : null,
        fasting: input.fasting ?? true,
        notes: cleanNotes,
        createdAt: new Date().toISOString(),
      },
    ]);

    const history = this.getWeightHistory();
    if (input.syncCurrentWeight !== false && history.stats.latestWeightKg !== null) {
      this.profileRepo.syncCurrentBodyWeight(history.stats.latestWeightKg);
    }
    return history;
  }

  /**
   * Importa em lote registros colados no formato `DD/MM - peso - observação`
   * (aceitando também linhas sem peso, como `21/12 - nao pesei...`), preservando
   * a ordem original das linhas no timestamp de criação.
   */
  importWeightLogsText(input: ImportWeightLogsTextInput): ImportWeightLogsResult {
    const { parsed, skippedLines } = parseWeightLogsBulkText(
      input.text,
      new Date(),
      input.defaultFasting ?? true
    );
    if (parsed.length === 0) {
      throw badRequest(
        'Nenhuma linha válida encontrada. Use o formato "DD/MM - 75.4" ou "DD/MM - 75.4 - observação".'
      );
    }

    const baseMs = Date.now();
    this.profileRepo.createWeightLogsBulk(
      parsed.map((item, idx) => ({
        id: makeId('wlog'),
        logDate: item.logDate,
        weightKg: item.weightKg,
        fasting: item.fasting,
        notes: item.notes,
        createdAt: new Date(baseMs + idx).toISOString(),
      }))
    );

    const history = this.getWeightHistory();
    if (input.syncCurrentWeight !== false && history.stats.latestWeightKg !== null) {
      this.profileRepo.syncCurrentBodyWeight(history.stats.latestWeightKg);
    }

    return {
      importedCount: parsed.length,
      skippedLines,
      history,
    };
  }

  updateWeightLog(id: string, patch: UpdateWeightLogInput): WeightHistoryResponse {
    const existing = this.profileRepo.getWeightLogById(id);
    if (!existing) throw notFound('Registro de peso não encontrado.');

    const nextWeight = patch.weightKg !== undefined ? patch.weightKg : existing.weightKg;
    const nextNotes = patch.notes !== undefined ? patch.notes.trim() : existing.notes;
    if (nextWeight === null && !nextNotes) {
      throw badRequest('Mantenha pelo menos o peso em kg ou uma observação.');
    }

    this.profileRepo.updateWeightLog(id, {
      logDate: patch.logDate,
      weightKg: patch.weightKg,
      fasting: patch.fasting,
      notes: nextNotes,
    });

    const history = this.getWeightHistory();
    if (patch.syncCurrentWeight && history.stats.latestWeightKg !== null) {
      this.profileRepo.syncCurrentBodyWeight(history.stats.latestWeightKg);
    }
    return history;
  }

  deleteWeightLog(id: string): WeightHistoryResponse {
    const ok = this.profileRepo.deleteWeightLog(id);
    if (!ok) throw notFound('Registro de peso não encontrado.');
    return this.getWeightHistory();
  }
}
