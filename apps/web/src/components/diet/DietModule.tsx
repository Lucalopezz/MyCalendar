import type {
  CreateDietProgressionInput,
  DietGoalType,
  DietTemplate,
  Food,
  NutritionGoals,
  Recipe,
  UpsertDietMealInput,
} from '@meu-espaco/shared';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  History,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { dietApi } from '../../lib/api';
import { MobileCollapsibleToolbar } from '../ui/MobileCollapsibleToolbar';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { ConversionsTab } from './ConversionsTab';
import { DietProgressionModal } from './DietProgressionModal';
import { DietTimelineModal } from './DietTimelineModal';
import { FoodModal } from './FoodModal';
import { FoodPickerModal, getFoodSourceLabel, type PickedDietItem } from './FoodPickerModal';
import { GoalsModal } from './GoalsModal';
import { RecipeModal } from './RecipeModal';

interface DietModuleProps {
  syncTick: number;
}

type DietTab = 'templates' | 'compare' | 'conversions' | 'foods' | 'recipes';

const GOAL_LABELS: Record<DietGoalType, string> = {
  cutting: 'Cutting',
  reverse: 'Reverse Diet',
  maintenance: 'Manutenção',
  bulking: 'Bulking',
  custom: 'Personalizada',
};

export function DietModule({ syncTick }: DietModuleProps) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<DietTab>('templates');
  const [templates, setTemplates] = useState<DietTemplate[]>([]);
  const [selectedTplId, setSelectedTplId] = useState('');
  const [goals, setGoals] = useState<NutritionGoals | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  const [foodSearch, setFoodSearch] = useState('');
  const [foodCategory, setFoodCategory] = useState('');
  const [foodSource, setFoodSource] = useState<'' | 'taco' | 'custom'>('');
  const [foodCategories, setFoodCategories] = useState<string[]>([]);
  const [foodsList, setFoodsList] = useState<Food[]>([]);

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [foodModal, setFoodModal] = useState<{ open: boolean; food: Food | null }>({
    open: false,
    food: null,
  });
  const [recipeModal, setRecipeModal] = useState<{ open: boolean; recipe: Recipe | null }>({
    open: false,
    recipe: null,
  });
  const [pickerTarget, setPickerTarget] = useState<{
    mealId: string;
    alternativeId: string | null;
  } | null>(null);
  const [selectedAltByMeal, setSelectedAltByMeal] = useState<Record<string, string | null>>({});
  const [altModal, setAltModal] = useState<{ open: boolean; mealId: string | null }>({
    open: false,
    mealId: null,
  });
  const [altName, setAltName] = useState('');
  const [altNotes, setAltNotes] = useState('');
  const [progressionModalOpen, setProgressionModalOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);

  const [tplModal, setTplModal] = useState<{ open: boolean; editing: DietTemplate | null }>({
    open: false,
    editing: null,
  });
  const [tplName, setTplName] = useState('');
  const [tplSub, setTplSub] = useState('');
  const [tplGoal, setTplGoal] = useState<DietGoalType>('cutting');
  const [tplColor, setTplColor] = useState('#e67c00');

  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [mealName, setMealName] = useState('');
  const [mealTime, setMealTime] = useState('');

  const loadCore = useCallback(async () => {
    try {
      const [t, g, r, cats] = await Promise.all([
        dietApi.listTemplates(),
        dietApi.getGoals(),
        dietApi.listRecipes(),
        dietApi.listFoodCategories(),
      ]);
      setTemplates(t);
      setGoals(g);
      setRecipes(r);
      setFoodCategories(cats);
      setSelectedTplId((prev) =>
        prev && t.some((x) => x.id === prev)
          ? prev
          : (t.find((x) => x.active)?.id ?? t[0]?.id ?? '')
      );
    } catch (err) {
      toast(`Erro ao carregar dieta: ${(err as Error).message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadFoods = useCallback(async () => {
    try {
      const rows = await dietApi.searchFoods({
        q: foodSearch.trim() || undefined,
        category: foodCategory || undefined,
        source: foodSource || undefined,
        limit: 100,
      });
      setFoodsList(rows);
    } catch {
      // ignore
    }
  }, [foodSearch, foodCategory, foodSource]);

  useEffect(() => {
    void loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (syncTick > 0) void loadCore();
  }, [syncTick, loadCore]);

  useEffect(() => {
    const t = setTimeout(() => void loadFoods(), 120);
    return () => clearTimeout(t);
  }, [loadFoods]);

  const activeTpl = templates.find((t) => t.id === selectedTplId) ?? templates[0] ?? null;

  // Calcula uma prévia do dia caso o usuário selecione alguma refeição equivalente na tela.
  const simulatedDayPreview = useMemo(() => {
    if (!activeTpl) return null;
    let hasAltSelected = false;
    let kcal = 0;
    let proteinG = 0;
    let carbsG = 0;
    let fatG = 0;
    for (const meal of activeTpl.meals) {
      const selectedAltId = selectedAltByMeal[meal.id] ?? null;
      const alt = selectedAltId
        ? (meal.alternatives.find((a) => a.id === selectedAltId) ?? null)
        : null;
      if (alt) {
        hasAltSelected = true;
        kcal += alt.totals.kcal;
        proteinG += alt.totals.proteinG;
        carbsG += alt.totals.carbsG;
        fatG += alt.totals.fatG;
      } else {
        kcal += meal.totals.kcal;
        proteinG += meal.totals.proteinG;
        carbsG += meal.totals.carbsG;
        fatG += meal.totals.fatG;
      }
    }
    if (!hasAltSelected) return null;
    return {
      kcal: Math.round(kcal),
      proteinG: Math.round(proteinG * 10) / 10,
      carbsG: Math.round(carbsG * 10) / 10,
      fatG: Math.round(fatG * 10) / 10,
      diffKcal: Math.round(kcal - activeTpl.totals.kcal),
    };
  }, [activeTpl, selectedAltByMeal]);

  const saveTemplateMeals = async (
    tpl: DietTemplate,
    nextMeals: UpsertDietMealInput[],
    toastMsg?: string
  ) => {
    try {
      await dietApi.updateTemplate(tpl.id, { meals: nextMeals });
      await loadCore();
      if (toastMsg) toast(toastMsg);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const toMealPayload = (tpl: DietTemplate) =>
    tpl.meals.map((m) => ({
      id: m.id,
      name: m.name,
      suggestedTime: m.suggestedTime,
      notes: m.notes,
      items: m.items.map((i) => ({
        id: i.id,
        itemType: i.itemType,
        foodId: i.foodId,
        recipeId: i.recipeId,
        grams: i.grams,
        servings: i.servings,
        notes: i.notes,
      })),
      alternatives: (m.alternatives ?? []).map((alt) => ({
        id: alt.id,
        name: alt.name,
        notes: alt.notes,
        items: alt.items.map((ai) => ({
          id: ai.id,
          itemType: ai.itemType,
          foodId: ai.foodId,
          recipeId: ai.recipeId,
          grams: ai.grams,
          servings: ai.servings,
          notes: ai.notes,
        })),
      })),
    }));

  const handleSetActiveDiet = async (tplId: string) => {
    try {
      await dietApi.updateTemplate(tplId, { active: true });
      await loadCore();
      toast('Dieta definida como vigente');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleCreateProgression = async (payload: CreateDietProgressionInput) => {
    if (!activeTpl) return;
    try {
      await dietApi.createProgression(activeTpl.id, payload);
      await loadCore();
      toast(`Progressão "${payload.label}" registrada na timeline`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleRestoreRevision = async (revisionId: string) => {
    if (!activeTpl) return;
    try {
      await dietApi.restoreRevision(activeTpl.id, revisionId);
      await loadCore();
      toast('Etapa restaurada e registrada na timeline');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDeleteRevision = async (revisionId: string) => {
    if (!activeTpl) return;
    try {
      await dietApi.deleteRevision(activeTpl.id, revisionId);
      await loadCore();
      toast('Registro removido da timeline');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleAddAlternative = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTpl || !altModal.mealId || !altName.trim()) return;
    const targetMealId = altModal.mealId;
    const newAltId = `dma_${Math.random().toString(36).slice(2, 10)}`;
    const next = toMealPayload(activeTpl).map((m) =>
      m.id === targetMealId
        ? {
            ...m,
            alternatives: [
              ...m.alternatives,
              {
                id: newAltId,
                name: altName.trim(),
                notes: altNotes.trim(),
                items: [],
              },
            ],
          }
        : m
    );
    setAltModal({ open: false, mealId: null });
    setAltName('');
    setAltNotes('');
    await saveTemplateMeals(activeTpl, next, 'Opção equivalente adicionada');
    setSelectedAltByMeal((prev) => ({ ...prev, [targetMealId]: newAltId }));
  };

  const handleDeleteAlternative = async (mealId: string, alternativeId: string) => {
    if (!activeTpl) return;
    const next = toMealPayload(activeTpl).map((m) =>
      m.id === mealId
        ? { ...m, alternatives: m.alternatives.filter((a) => a.id !== alternativeId) }
        : m
    );
    setSelectedAltByMeal((prev) => ({
      ...prev,
      [mealId]: prev[mealId] === alternativeId ? null : prev[mealId],
    }));
    await saveTemplateMeals(activeTpl, next, 'Opção equivalente removida');
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTpl || !mealName.trim()) return;
    const next = [
      ...toMealPayload(activeTpl),
      {
        name: mealName.trim(),
        suggestedTime: mealTime.trim() || null,
        notes: '',
        items: [],
        alternatives: [],
      },
    ];
    setMealModalOpen(false);
    setMealName('');
    setMealTime('');
    await saveTemplateMeals(activeTpl, next, 'Refeição adicionada');
  };

  const handleDeleteMeal = async (mealId: string) => {
    if (!activeTpl) return;
    const next = toMealPayload(activeTpl).filter((m) => m.id !== mealId);
    await saveTemplateMeals(activeTpl, next, 'Refeição removida');
  };

  const handlePickItemForMeal = async (picked: PickedDietItem) => {
    if (!activeTpl || !pickerTarget) return;
    const { mealId, alternativeId } = pickerTarget;
    const newItem =
      picked.itemType === 'food'
        ? {
            itemType: 'food' as const,
            foodId: picked.food.id,
            recipeId: null,
            grams: picked.grams,
            servings: null,
            notes: '',
          }
        : {
            itemType: 'recipe' as const,
            foodId: null,
            recipeId: picked.recipe.id,
            grams: picked.grams,
            servings: picked.servings,
            notes: '',
          };

    const next = toMealPayload(activeTpl).map((m) => {
      if (m.id !== mealId) return m;
      if (alternativeId) {
        return {
          ...m,
          alternatives: m.alternatives.map((alt) =>
            alt.id === alternativeId ? { ...alt, items: [...alt.items, newItem] } : alt
          ),
        };
      }
      return { ...m, items: [...m.items, newItem] };
    });
    setPickerTarget(null);
    await saveTemplateMeals(
      activeTpl,
      next,
      alternativeId ? 'Item adicionado à opção equivalente' : 'Item adicionado à refeição'
    );
  };

  const handleUpdateItemAmount = async (
    mealId: string,
    itemId: string,
    val: number,
    alternativeId: string | null = null
  ) => {
    if (!activeTpl || val <= 0) return;
    const updateList = <T extends { id?: string; itemType: 'food' | 'recipe'; recipeId?: string | null; grams?: number; servings?: number | null }>(
      list: T[]
    ): T[] =>
      list.map((i) => {
        if (i.id !== itemId) return i;
        if (i.itemType === 'recipe') {
          const rec = recipes.find((r) => r.id === i.recipeId);
          const grams = rec ? Math.round((rec.totalGrams / rec.servings) * val) : (i.grams ?? 100);
          return { ...i, servings: val, grams };
        }
        return { ...i, grams: val };
      });

    const next = toMealPayload(activeTpl).map((m) => {
      if (m.id !== mealId) return m;
      if (alternativeId) {
        return {
          ...m,
          alternatives: m.alternatives.map((alt) =>
            alt.id === alternativeId ? { ...alt, items: updateList(alt.items) } : alt
          ),
        };
      }
      return { ...m, items: updateList(m.items) };
    });
    await saveTemplateMeals(activeTpl, next);
  };

  const handleDeleteMealItem = async (
    mealId: string,
    itemId: string,
    alternativeId: string | null = null
  ) => {
    if (!activeTpl) return;
    const next = toMealPayload(activeTpl).map((m) => {
      if (m.id !== mealId) return m;
      if (alternativeId) {
        return {
          ...m,
          alternatives: m.alternatives.map((alt) =>
            alt.id === alternativeId
              ? { ...alt, items: alt.items.filter((i) => i.id !== itemId) }
              : alt
          ),
        };
      }
      return { ...m, items: m.items.filter((i) => i.id !== itemId) };
    });
    await saveTemplateMeals(activeTpl, next, 'Item removido');
  };

  const openTplModal = (editing: DietTemplate | null) => {
    setTplModal({ open: true, editing });
    if (editing) {
      setTplName(editing.name);
      setTplSub(editing.subtitle);
      setTplGoal(editing.goalType);
      setTplColor(editing.color);
    } else {
      setTplName('');
      setTplSub('');
      setTplGoal('cutting');
      setTplColor('#e67c00');
    }
  };

  const handleSaveTplModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    try {
      if (tplModal.editing) {
        await dietApi.updateTemplate(tplModal.editing.id, {
          name: tplName.trim(),
          subtitle: tplSub.trim(),
          goalType: tplGoal,
          color: tplColor,
        });
        toast('Dieta atualizada');
      } else {
        const created = await dietApi.createTemplate({
          name: tplName.trim(),
          subtitle: tplSub.trim(),
          goalType: tplGoal,
          color: tplColor,
          meals: [
            { name: 'Refeição 1', suggestedTime: '07:10', items: [] },
            { name: 'Refeição 2', suggestedTime: '12:00', items: [] },
            { name: 'Refeição 3', suggestedTime: '15:00', items: [] },
            { name: 'Refeição 4', suggestedTime: '19:00', items: [] },
          ],
        });
        setSelectedTplId(created.id);
        toast(`Dieta "${created.name}" criada`);
      }
      setTplModal({ open: false, editing: null });
      await loadCore();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDuplicateTpl = async (id: string) => {
    try {
      const copy = await dietApi.duplicateTemplate(id);
      await loadCore();
      setSelectedTplId(copy.id);
      toast(`Template "${copy.name}" duplicado`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleDeleteTpl = async (id: string) => {
    try {
      await dietApi.deleteTemplate(id);
      await loadCore();
      toast('Template de dieta excluído');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-base text-[var(--text-secondary)]">
        Carregando módulo de dieta e Tabela TACO...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Sub-header (recolhível no celular) */}
      <MobileCollapsibleToolbar
        summaryLabel={`${
          subTab === 'templates'
            ? 'Dietas'
            : subTab === 'compare'
              ? 'Comparar'
              : subTab === 'conversions'
                ? 'Conversões'
                : subTab === 'foods'
                  ? 'Tabela TACO'
                  : `Receitas (${recipes.length})`
        } · Meta ${goals?.targetKcal ?? 2200} kcal`}
      >
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
          {(
            [
              ['templates', 'Dietas'],
              ['compare', 'Comparar'],
              ['conversions', 'Conversões'],
              ['foods', 'Tabela TACO'],
              ['recipes', `Receitas (${recipes.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSubTab(k)}
              className={`min-h-[36px] shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition cursor-pointer ${
                subTab === k
                  ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setGoalsOpen(true)}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>
            Meta: {goals?.targetKcal ?? 2200} kcal · {goals?.bodyWeightKg ?? 75} kg
          </span>
        </button>
      </MobileCollapsibleToolbar>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-7xl">
          {/* TAB 1: TEMPLATES & MEALS */}
          {subTab === 'templates' && (
            <div className="space-y-5">
              {/* Template selector bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTplId(tpl.id)}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition cursor-pointer ${
                        activeTpl?.id === tpl.id
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: tpl.color }}
                      />
                      <span>{tpl.name}</span>
                      <span className="text-xs font-normal opacity-80">
                        {tpl.totals.kcal} kcal
                      </span>
                      {tpl.active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                          <CheckCircle2 className="h-3 w-3" />
                          Vigente
                        </span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => openTplModal(null)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Nova dieta
                  </button>
                </div>

                {activeTpl && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!activeTpl.active && (
                      <button
                        type="button"
                        onClick={() => void handleSetActiveDiet(activeTpl.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--success)]/40 bg-[var(--success-soft)] px-3.5 py-2 text-sm font-semibold text-[var(--success)] hover:opacity-90 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Definir como vigente
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setProgressionModalOpen(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3 py-2 text-sm font-semibold text-[var(--primary)] hover:opacity-90 cursor-pointer"
                    >
                      <TrendingUp className="h-4 w-4" />
                      Nova progressão
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineModalOpen(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <History className="h-4 w-4" />
                      Timeline ({activeTpl.revisions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => openTplModal(activeTpl)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicateTpl(activeTpl.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Copy className="h-4 w-4" />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTpl(activeTpl.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                      title="Excluir dieta"
                    >
                      <Trash2 className="h-4.5 w-4.5" />
                    </button>
                  </div>
                )}
              </div>

              {activeTpl && goals && (
                <>
                  {/* Daily Macro KPIs vs Goals */}
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-xl font-bold text-[var(--text)]">
                            {activeTpl.name}
                          </h2>
                          {activeTpl.active && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--success)]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Vigente
                            </span>
                          )}
                          <span className="rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--warn)]">
                            {GOAL_LABELS[activeTpl.goalType]}
                          </span>
                          {activeTpl.currentStageLabel && (
                            <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                              Etapa: {activeTpl.currentStageLabel}
                            </span>
                          )}
                        </div>
                        {activeTpl.subtitle && (
                          <p className="mt-1 text-sm text-[var(--text-secondary)]">
                            {activeTpl.subtitle}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setMealModalOpen(true)}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        Nova refeição
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {[
                        {
                          label: 'Calorias',
                          val: `${activeTpl.totals.kcal}`,
                          unit: 'kcal',
                          target: `Meta ${goals.targetKcal}`,
                          sub: `${activeTpl.perKg.kcal} kcal/kg`,
                          pct: Math.min(100, (activeTpl.totals.kcal / goals.targetKcal) * 100),
                          color: 'var(--text)',
                        },
                        {
                          label: 'Proteína',
                          val: `${activeTpl.totals.proteinG}g`,
                          unit: '',
                          target: `Meta ${goals.targetProteinG ?? Math.round(goals.bodyWeightKg * goals.proteinPerKg)}g`,
                          sub: `${activeTpl.perKg.proteinG} g/kg`,
                          pct: Math.min(
                            100,
                            (activeTpl.totals.proteinG /
                              Math.max(
                                1,
                                goals.targetProteinG ?? goals.bodyWeightKg * goals.proteinPerKg
                              )) *
                              100
                          ),
                          color: '#1a73e8',
                        },
                        {
                          label: 'Carboidratos',
                          val: `${activeTpl.totals.carbsG}g`,
                          unit: '',
                          target: `Meta ${goals.targetCarbsG ?? Math.round(goals.bodyWeightKg * goals.carbsPerKg)}g`,
                          sub: `${activeTpl.perKg.carbsG} g/kg`,
                          pct: Math.min(
                            100,
                            (activeTpl.totals.carbsG /
                              Math.max(
                                1,
                                goals.targetCarbsG ?? goals.bodyWeightKg * goals.carbsPerKg
                              )) *
                              100
                          ),
                          color: '#c76b00',
                        },
                        {
                          label: 'Gorduras',
                          val: `${activeTpl.totals.fatG}g`,
                          unit: '',
                          target: `Meta ${goals.targetFatG ?? Math.round(goals.bodyWeightKg * goals.fatPerKg)}g`,
                          sub: `${activeTpl.perKg.fatG} g/kg`,
                          pct: Math.min(
                            100,
                            (activeTpl.totals.fatG /
                              Math.max(
                                1,
                                goals.targetFatG ?? goals.bodyWeightKg * goals.fatPerKg
                              )) *
                              100
                          ),
                          color: '#7c3aed',
                        },
                        {
                          label: 'Fibras',
                          val: `${activeTpl.totals.fiberG}g`,
                          unit: '',
                          target: `Meta ${goals.fiberG}g`,
                          sub: `${activeTpl.meals.length} refeições`,
                          pct: Math.min(
                            100,
                            (activeTpl.totals.fiberG / Math.max(1, goals.fiberG)) * 100
                          ),
                          color: '#0b8043',
                        },
                      ].map((k) => (
                        <div
                          key={k.label}
                          className="rounded-xl border border-[var(--border-light)] bg-[var(--bg)] p-3.5"
                        >
                          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                            <span className="font-medium">{k.label}</span>
                            <span>{k.target}</span>
                          </div>
                          <div className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--text)]">
                            {k.val}{' '}
                            {k.unit && (
                              <span className="text-sm font-medium text-[var(--text-muted)]">
                                {k.unit}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--border-light)]">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${k.pct.toFixed(1)}%`, background: k.color }}
                            />
                          </div>
                          <div className="mt-1.5 text-xs text-[var(--text-muted)]">{k.sub}</div>
                        </div>
                      ))}
                    </div>

                    {simulatedDayPreview && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3.5 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2 text-[var(--text)]">
                          <ArrowLeftRight className="h-4 w-4 text-[var(--primary)]" />
                          <span className="font-semibold">
                            Simulação com refeição(ões) equivalente(s):
                          </span>
                          <strong className="tabular-nums">
                            {simulatedDayPreview.kcal} kcal (
                            {simulatedDayPreview.diffKcal >= 0
                              ? `+${simulatedDayPreview.diffKcal}`
                              : simulatedDayPreview.diffKcal}{' '}
                            kcal)
                          </strong>
                          <span className="tabular-nums text-[var(--text-secondary)]">
                            · P {simulatedDayPreview.proteinG}g · C {simulatedDayPreview.carbsG}g · G{' '}
                            {simulatedDayPreview.fatG}g
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedAltByMeal({})}
                          className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                        >
                          Voltar p/ principal
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Meals Grid (Issue #7: Principal + Refeições equivalentes/substitutivas) */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {activeTpl.meals.map((meal) => {
                      const activeAltId = selectedAltByMeal[meal.id] ?? null;
                      const activeAlt = activeAltId
                        ? (meal.alternatives.find((a) => a.id === activeAltId) ?? null)
                        : null;
                      const shownItems = activeAlt ? activeAlt.items : meal.items;
                      const shownTotals = activeAlt ? activeAlt.totals : meal.totals;

                      return (
                        <div
                          key={meal.id}
                          className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2 border-b border-[var(--border-light)] p-4">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                {meal.suggestedTime && (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-soft)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--primary)]">
                                    <Clock className="h-3.5 w-3.5" />
                                    {meal.suggestedTime}
                                  </span>
                                )}
                                <h3 className="text-base font-bold text-[var(--text)]">
                                  {meal.name}
                                </h3>
                              </div>
                              <p className="mt-1 text-xs tabular-nums text-[var(--text-secondary)]">
                                <strong className="text-[var(--text)]">
                                  {shownTotals.kcal} kcal
                                </strong>{' '}
                                · P {shownTotals.proteinG}g · C {shownTotals.carbsG}g · G{' '}
                                {shownTotals.fatG}g
                                {activeAlt && (
                                  <span className="ml-1.5 rounded bg-[var(--warn-soft)] px-1.5 py-0.5 font-semibold text-[var(--warn)]">
                                    Δ{' '}
                                    {activeAlt.deltaFromPrimary.kcal >= 0
                                      ? `+${activeAlt.deltaFromPrimary.kcal}`
                                      : activeAlt.deltaFromPrimary.kcal}{' '}
                                    kcal vs principal
                                  </span>
                                )}
                              </p>
                              {(activeAlt ? activeAlt.notes : meal.notes) && (
                                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                  {activeAlt ? activeAlt.notes : meal.notes}
                                </p>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerTarget({
                                    mealId: meal.id,
                                    alternativeId: activeAlt?.id ?? null,
                                  })
                                }
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[var(--primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Item
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  activeAlt
                                    ? void handleDeleteAlternative(meal.id, activeAlt.id)
                                    : void handleDeleteMeal(meal.id)
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                                title={
                                  activeAlt ? 'Remover opção equivalente' : 'Remover refeição'
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Barra de opções: Principal + Equivalentes/Substitutivas */}
                          <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-light)] bg-[var(--bg-subtle)]/70 px-4 py-2 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedAltByMeal((prev) => ({ ...prev, [meal.id]: null }))
                              }
                              className={`min-h-[30px] rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                                !activeAlt
                                  ? 'bg-[var(--bg-elevated)] text-[var(--primary)] shadow-2xs'
                                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                              }`}
                            >
                              Principal
                            </button>
                            {meal.alternatives.map((alt) => {
                              const isSel = activeAlt?.id === alt.id;
                              return (
                                <button
                                  key={alt.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedAltByMeal((prev) => ({
                                      ...prev,
                                      [meal.id]: alt.id,
                                    }))
                                  }
                                  className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                                    isSel
                                      ? 'bg-[var(--primary)] text-white shadow-2xs'
                                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                                  }`}
                                >
                                  <ArrowLeftRight className="h-3 w-3" />
                                  <span>{alt.name}</span>
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => {
                                setAltName(`Opção ${meal.alternatives.length + 2}`);
                                setAltNotes('');
                                setAltModal({ open: true, mealId: meal.id });
                              }}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-dashed border-[var(--border)] px-2 py-1 font-medium text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Equivalente</span>
                            </button>
                          </div>

                          <div className="divide-y divide-[var(--border-light)] px-4 py-1">
                            {shownItems.length === 0 ? (
                              <div className="py-6 text-center text-sm text-[var(--text-muted)]">
                                {activeAlt
                                  ? 'Opção equivalente vazia — toque em "+ Item" para montar a substituição.'
                                  : 'Refeição vazia — toque em "+ Item" para buscar na TACO ou TBCA.'}
                              </div>
                            ) : (
                              shownItems.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                                >
                                  <div className="min-w-[160px] flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-medium text-[var(--text)]">
                                        {item.label}
                                      </span>
                                      {item.itemType === 'recipe' && (
                                        <span className="rounded-md bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                                          Receita
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                                      {item.nutrients.kcal} kcal · P {item.nutrients.proteinG}g · C{' '}
                                      {item.nutrients.carbsG}g · G {item.nutrients.fatG}g
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <input
                                      type="number"
                                      min={item.itemType === 'recipe' ? 0.25 : 1}
                                      step={item.itemType === 'recipe' ? 0.25 : 5}
                                      defaultValue={
                                        item.itemType === 'recipe'
                                          ? (item.servings ?? 1)
                                          : item.grams
                                      }
                                      onBlur={(e) => {
                                        const v = Number(e.target.value);
                                        const cur =
                                          item.itemType === 'recipe'
                                            ? (item.servings ?? 1)
                                            : item.grams;
                                        if (v > 0 && v !== cur) {
                                          void handleUpdateItemAmount(
                                            meal.id,
                                            item.id,
                                            v,
                                            activeAlt?.id ?? null
                                          );
                                        }
                                      }}
                                      className="min-h-[38px] w-18 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-center text-sm font-semibold tabular-nums text-[var(--text)]"
                                    />
                                    <span className="w-8 text-xs text-[var(--text-muted)]">
                                      {item.itemType === 'recipe' ? 'porç' : 'g'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleDeleteMealItem(
                                          meal.id,
                                          item.id,
                                          activeAlt?.id ?? null
                                        )
                                      }
                                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: COMPARE DIETS */}
          {subTab === 'compare' && goals && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[var(--text)]">
                  Comparação de estratégias alimentares
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Referência corporal: <strong>{goals.bodyWeightKg} kg</strong> · Meta:{' '}
                  <strong>{goals.targetKcal} kcal</strong>
                </p>
              </div>

              {/* Mobile comparison cards (< md) */}
              <div className="space-y-3 md:hidden">
                {templates.map((tpl) => {
                  const diff = tpl.totals.kcal - goals.targetKcal;
                  return (
                    <div
                      key={tpl.id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                      style={{ borderTopWidth: 4, borderTopColor: tpl.color }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-[var(--text)]">{tpl.name}</h3>
                          <p className="text-xs text-[var(--text-secondary)]">{tpl.subtitle}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                          {GOAL_LABELS[tpl.goalType]}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2.5 text-center tabular-nums">
                        <div className="rounded-xl bg-[var(--bg)] p-2.5">
                          <div className="text-lg font-bold text-[var(--text)]">
                            {tpl.totals.kcal} kcal
                          </div>
                          <div
                            className={`text-xs font-semibold ${
                              Math.abs(diff) <= 100
                                ? 'text-[var(--success)]'
                                : diff > 0
                                  ? 'text-[var(--danger)]'
                                  : 'text-[var(--warn)]'
                            }`}
                          >
                            {diff > 0 ? `+${diff}` : diff} kcal vs meta
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg)] p-2.5">
                          <div className="text-lg font-bold text-[#1a73e8]">
                            {tpl.totals.proteinG}g P
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {tpl.perKg.proteinG} g/kg
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg)] p-2.5">
                          <div className="text-lg font-bold text-[#c76b00]">
                            {tpl.totals.carbsG}g C
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {tpl.perKg.carbsG} g/kg
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg)] p-2.5">
                          <div className="text-lg font-bold text-[#7c3aed]">
                            {tpl.totals.fatG}g G
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {tpl.perKg.fatG} g/kg · Fibras {tpl.totals.fiberG}g
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop comparison table (md+) */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      <th className="px-5 py-3.5 font-semibold">Template de dieta</th>
                      <th className="px-4 py-3.5 font-semibold">Estratégia</th>
                      <th className="px-4 py-3.5 font-semibold">Calorias (Δ Meta)</th>
                      <th className="px-4 py-3.5 font-semibold">Proteína</th>
                      <th className="px-4 py-3.5 font-semibold">Carboidratos</th>
                      <th className="px-4 py-3.5 font-semibold">Gorduras</th>
                      <th className="px-4 py-3.5 font-semibold">Fibras</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-light)]">
                    {templates.map((tpl) => {
                      const diff = tpl.totals.kcal - goals.targetKcal;
                      return (
                        <tr key={tpl.id} className="hover:bg-[var(--bg-subtle)]/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{ background: tpl.color }}
                              />
                              <div>
                                <div className="flex items-center gap-2 font-semibold text-[var(--text)]">
                                  <span>{tpl.name}</span>
                                  {tpl.active && (
                                    <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                                      Vigente
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-[var(--text-muted)]">
                                  {tpl.subtitle}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                              {GOAL_LABELS[tpl.goalType]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <strong className="text-[var(--text)]">{tpl.totals.kcal} kcal</strong>
                            <span
                              className={`ml-1.5 text-xs font-semibold ${
                                Math.abs(diff) <= 100
                                  ? 'text-[var(--success)]'
                                  : diff > 0
                                    ? 'text-[var(--danger)]'
                                    : 'text-[var(--warn)]'
                              }`}
                            >
                              ({diff > 0 ? `+${diff}` : diff})
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <strong className="text-[#1a73e8]">{tpl.totals.proteinG}g</strong>
                            <span className="ml-1 text-xs text-[var(--text-muted)]">
                              ({tpl.perKg.proteinG}g/kg)
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <strong className="text-[#c76b00]">{tpl.totals.carbsG}g</strong>
                            <span className="ml-1 text-xs text-[var(--text-muted)]">
                              ({tpl.perKg.carbsG}g/kg)
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <strong className="text-[#7c3aed]">{tpl.totals.fatG}g</strong>
                            <span className="ml-1 text-xs text-[var(--text-muted)]">
                              ({tpl.perKg.fatG}g/kg)
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums text-[var(--text)]">
                            {tpl.totals.fiberG}g
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2.5: CONVERSIONS */}
          {subTab === 'conversions' && <ConversionsTab />}

          {/* TAB 3: TACO & CUSTOM FOODS */}
          {subTab === 'foods' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <div className="relative flex-1 sm:w-72 sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={foodSearch}
                      onChange={(e) => setFoodSearch(e.target.value)}
                      placeholder="Buscar na TACO / TBCA (sem acento)..."
                      className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                  <select
                    value={foodCategory}
                    onChange={(e) => setFoodCategory(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                  >
                    <option value="">Todas as categorias</option>
                    {foodCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={foodSource}
                    onChange={(e) => setFoodSource(e.target.value as '' | 'taco' | 'custom')}
                    className="min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                  >
                    <option value="">Todas as fontes</option>
                    <option value="taco">Tabela TACO (597)</option>
                    <option value="custom">TBCA / Complementares / Meus</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setFoodModal({ open: true, food: null })}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Novo alimento
                </button>
              </div>

              {/* Mobile food cards (< md) */}
              <div className="space-y-2.5 md:hidden">
                {foodsList.map((f) => {
                  const srcLabel = getFoodSourceLabel(f);
                  return (
                    <div
                      key={f.id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-base font-semibold text-[var(--text)]">{f.name}</h4>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                f.source === 'taco'
                                  ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                                  : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                              }`}
                            >
                              {srcLabel}
                            </span>
                            <span className="text-xs text-[var(--text-muted)]">{f.category}</span>
                          </div>
                        </div>
                        {f.source === 'custom' && (
                          <button
                            type="button"
                            onClick={() => setFoodModal({ open: true, food: f })}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl bg-[var(--bg)] p-2.5 text-center text-xs tabular-nums">
                        <div>
                          <strong className="block text-sm text-[var(--text)]">{f.kcal}</strong>
                          <span className="text-[var(--text-muted)]">kcal</span>
                        </div>
                        <div>
                          <strong className="block text-sm text-[#1a73e8]">{f.proteinG}g</strong>
                          <span className="text-[var(--text-muted)]">Prot</span>
                        </div>
                        <div>
                          <strong className="block text-sm text-[#c76b00]">{f.carbsG}g</strong>
                          <span className="text-[var(--text-muted)]">Carb</span>
                        </div>
                        <div>
                          <strong className="block text-sm text-[#7c3aed]">{f.fatG}g</strong>
                          <span className="text-[var(--text-muted)]">Gord</span>
                        </div>
                      </div>
                      {f.notes && <p className="mt-2 text-xs text-[var(--text-muted)]">{f.notes}</p>}
                    </div>
                  );
                })}
              </div>

              {/* Desktop food table (md+) */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      <th className="px-5 py-3.5 font-semibold">Alimento (por 100g)</th>
                      <th className="px-4 py-3.5 font-semibold">Fonte</th>
                      <th className="px-4 py-3.5 font-semibold">Kcal</th>
                      <th className="px-4 py-3.5 font-semibold">Prot</th>
                      <th className="px-4 py-3.5 font-semibold">Carb</th>
                      <th className="px-4 py-3.5 font-semibold">Gord</th>
                      <th className="px-4 py-3.5 font-semibold">Fibra</th>
                      <th className="px-4 py-3.5 text-right font-semibold">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-light)]">
                    {foodsList.map((f) => {
                      const srcLabel = getFoodSourceLabel(f);
                      return (
                        <tr key={f.id} className="hover:bg-[var(--bg-subtle)]/70">
                          <td className="px-5 py-3">
                            <div className="font-semibold text-[var(--text)]">{f.name}</div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {f.category}
                              {f.source === 'custom' && f.notes ? ` · ${f.notes}` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                                f.source === 'taco'
                                  ? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                                  : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                              }`}
                            >
                              {srcLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-bold tabular-nums text-[var(--text)]">
                            {f.kcal}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-[#1a73e8]">{f.proteinG}g</td>
                          <td className="px-4 py-3 tabular-nums text-[#c76b00]">{f.carbsG}g</td>
                          <td className="px-4 py-3 tabular-nums text-[#7c3aed]">{f.fatG}g</td>
                          <td className="px-4 py-3 tabular-nums text-[var(--text-secondary)]">
                            {f.fiberG}g
                          </td>
                          <td className="px-4 py-3 text-right">
                            {f.source === 'custom' ? (
                              <button
                                type="button"
                                onClick={() => setFoodModal({ open: true, food: f })}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Editar
                              </button>
                            ) : (
                              <span className="text-xs text-[var(--text-muted)]">Oficial</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: RECIPES / MARMITAS */}
          {subTab === 'recipes' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[var(--text)]">
                    Receitas e marmitas compostas
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Monte marmitas recorrentes uma vez e insira nas dietas com 1 toque.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRecipeModal({ open: true, recipe: null })}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Nova receita / marmita
                </button>
              </div>

              {recipes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] p-10 text-center">
                  <ChefHat className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
                  <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                    Nenhuma receita cadastrada
                  </h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Crie uma marmita ou preparação composta para reutilizar rapidamente nas suas refeições.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {recipes.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <ChefHat className="h-5 w-5 text-[var(--success)]" />
                          <div>
                            <h3 className="text-base font-bold text-[var(--text)]">{rec.name}</h3>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {rec.servings} porção(ões) · {rec.totalGrams}g total
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRecipeModal({ open: true, recipe: rec })}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="my-4 grid grid-cols-4 gap-2 rounded-xl bg-[var(--bg)] p-3 text-center text-xs tabular-nums">
                        <div>
                          <strong className="block text-sm text-[var(--text)]">
                            {rec.perServing.kcal}
                          </strong>
                          <span className="text-[var(--text-muted)]">kcal</span>
                        </div>
                        <div>
                          <strong className="block text-sm text-[#1a73e8]">
                            {rec.perServing.proteinG}g
                          </strong>
                          <span className="text-[var(--text-muted)]">Prot</span>
                        </div>
                        <div>
                          <strong className="block text-sm text-[#c76b00]">
                            {rec.perServing.carbsG}g
                          </strong>
                          <span className="text-[var(--text-muted)]">Carb</span>
                        </div>
                        <div>
                          <strong className="block text-sm text-[#7c3aed]">
                            {rec.perServing.fatG}g
                          </strong>
                          <span className="text-[var(--text-muted)]">Gord</span>
                        </div>
                      </div>

                      <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                        {rec.ingredients.map((ing) => (
                          <li key={ing.id} className="flex items-center justify-between gap-2">
                            <span className="truncate">{ing.foodName}</span>
                            <span className="shrink-0 tabular-nums text-xs text-[var(--text-muted)]">
                              {ing.grams}g
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <GoalsModal
        open={goalsOpen}
        goals={goals}
        onClose={() => setGoalsOpen(false)}
        onSave={async (patch) => {
          await dietApi.updateGoals(patch);
          await loadCore();
          toast('Metas nutricionais atualizadas');
        }}
      />

      <FoodModal
        open={foodModal.open}
        food={foodModal.food}
        onClose={() => setFoodModal({ open: false, food: null })}
        onSave={async (payload) => {
          if (payload.id) {
            await dietApi.updateFood(payload.id, payload);
            toast('Alimento atualizado');
          } else {
            await dietApi.createFood(payload);
            toast('Alimento personalizado criado');
          }
          await Promise.all([loadCore(), loadFoods()]);
        }}
        onDelete={async (id) => {
          await dietApi.deleteFood(id);
          await Promise.all([loadCore(), loadFoods()]);
          toast('Alimento excluído');
        }}
      />

      <RecipeModal
        open={recipeModal.open}
        recipe={recipeModal.recipe}
        onClose={() => setRecipeModal({ open: false, recipe: null })}
        onSave={async (payload) => {
          if (payload.id) {
            await dietApi.updateRecipe(payload.id, payload);
            toast('Receita atualizada');
          } else {
            await dietApi.createRecipe(payload);
            toast('Receita criada');
          }
          await loadCore();
        }}
        onDelete={async (id) => {
          await dietApi.deleteRecipe(id);
          await loadCore();
          toast('Receita excluída');
        }}
      />

      <FoodPickerModal
        open={Boolean(pickerTarget)}
        allowRecipes
        recipes={recipes}
        onClose={() => setPickerTarget(null)}
        onPick={(item) => void handlePickItemForMeal(item)}
      />

      <DietProgressionModal
        open={progressionModalOpen}
        template={activeTpl}
        onClose={() => setProgressionModalOpen(false)}
        onSave={handleCreateProgression}
      />

      <DietTimelineModal
        open={timelineModalOpen}
        template={activeTpl}
        onClose={() => setTimelineModalOpen(false)}
        onRestore={handleRestoreRevision}
        onDeleteRevision={handleDeleteRevision}
      />

      <Modal
        open={altModal.open}
        onOpenChange={(v) => !v && setAltModal({ open: false, mealId: null })}
        title="Nova refeição equivalente (substitutiva)"
        subtitle="Fica vinculada à mesma refeição sem somar em duplicidade nos totais diários."
      >
        <form onSubmit={handleAddAlternative} className="space-y-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Nome da opção equivalente</span>
            <input
              type="text"
              required
              autoFocus
              value={altName}
              onChange={(e) => setAltName(e.target.value)}
              placeholder="Ex.: Opção 2 — Tapioca com frango"
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Observações (opcional)</span>
            <input
              type="text"
              value={altNotes}
              onChange={(e) => setAltNotes(e.target.value)}
              placeholder="Ex.: Para dias fora de casa"
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAltModal({ open: false, mealId: null })}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
            >
              Criar equivalente
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={tplModal.open}
        onOpenChange={(v) => !v && setTplModal({ open: false, editing: null })}
        title={tplModal.editing ? 'Editar template de dieta' : 'Novo template de dieta'}
      >
        <form onSubmit={handleSaveTplModal} className="space-y-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Nome da dieta</span>
            <input
              type="text"
              required
              autoFocus
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Ex.: Cutting 2, Reverse Diet 1, Bulking..."
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Subtítulo / objetivo</span>
            <input
              type="text"
              value={tplSub}
              onChange={(e) => setTplSub(e.target.value)}
              placeholder="Ex.: +200 kcal em carboidratos nos dias de perna"
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
              <span>Estratégia</span>
              <select
                value={tplGoal}
                onChange={(e) => setTplGoal(e.target.value as DietGoalType)}
                className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
              >
                {Object.entries(GOAL_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
              <span>Cor</span>
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5">
                <input
                  type="color"
                  value={tplColor}
                  onChange={(e) => setTplColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-[var(--text-secondary)]">{tplColor}</span>
              </div>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTplModal({ open: false, editing: null })}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={mealModalOpen} onOpenChange={setMealModalOpen} title="Nova refeição">
        <form onSubmit={handleAddMeal} className="space-y-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Nome da refeição</span>
            <input
              type="text"
              required
              autoFocus
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="Ex.: Pré-treino, Pós-treino, Ceia..."
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            <span>Horário sugerido no calendário (opcional)</span>
            <input
              type="time"
              value={mealTime}
              onChange={(e) => setMealTime(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMealModalOpen(false)}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
            >
              <Utensils className="h-4 w-4" />
              Adicionar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
