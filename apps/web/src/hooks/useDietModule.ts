import type {
  CreateDietProgressionInput,
  DietGoalType,
  DietTemplate,
  Food,
  NutritionGoals,
  Recipe,
  UpdateNutritionGoalsInput,
  UpsertDietMealInput,
} from '@meu-espaco/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SaveFoodPayload } from '../components/diet/FoodModal';
import type { PickedDietItem } from '../components/diet/FoodPickerModal';
import type { SaveRecipePayload } from '../components/diet/RecipeModal';
import { useToast } from '../components/ui/Toast';
import { dietApi } from '../lib/api';
import {
  computeSimulatedDayPreview,
  toUpsertMealsPayload,
  type DietTab,
} from '../lib/dietHelpers';

export interface UseDietModuleOptions {
  syncTick: number;
}

export interface SaveDietTemplatePayload {
  editingId: string | null;
  name: string;
  subtitle: string;
  goalType: DietGoalType;
  color: string;
}

/**
 * Hook que encapsula o estado, carregamento em tempo real, busca FTS5 com debounce
 * e todas as operações de escrita do módulo de Dieta & Nutrição.
 */
export function useDietModule({ syncTick }: UseDietModuleOptions) {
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
  const [altModal, setAltModal] = useState<{
    open: boolean;
    mealId: string | null;
    defaultName: string;
  }>({ open: false, mealId: null, defaultName: '' });
  const [progressionModalOpen, setProgressionModalOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [tplModal, setTplModal] = useState<{ open: boolean; editing: DietTemplate | null }>({
    open: false,
    editing: null,
  });
  const [mealModalOpen, setMealModalOpen] = useState(false);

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
      // ignore transient search errors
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

  const activeTpl = useMemo(
    () => templates.find((t) => t.id === selectedTplId) ?? templates[0] ?? null,
    [templates, selectedTplId]
  );

  const simulatedDayPreview = useMemo(
    () => computeSimulatedDayPreview(activeTpl, selectedAltByMeal),
    [activeTpl, selectedAltByMeal]
  );

  const saveTemplateMeals = useCallback(
    async (tpl: DietTemplate, nextMeals: UpsertDietMealInput[], toastMsg?: string) => {
      try {
        await dietApi.updateTemplate(tpl.id, { meals: nextMeals });
        await loadCore();
        if (toastMsg) toast(toastMsg);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadCore, toast]
  );

  const handleSetActiveDiet = useCallback(
    async (tplId: string) => {
      try {
        await dietApi.updateTemplate(tplId, { active: true });
        await loadCore();
        toast('Dieta definida como vigente');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadCore, toast]
  );

  const handleSelectRevision = useCallback(
    async (revisionId: string) => {
      if (!activeTpl) return;
      try {
        const updated = await dietApi.updateTemplate(activeTpl.id, {
          activeRevisionId: revisionId,
        });
        await loadCore();
        toast(`Etapa ativa: ${updated.currentStageLabel || 'Selecionada'}`);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activeTpl, loadCore, toast]
  );

  const handleCreateProgression = useCallback(
    async (payload: CreateDietProgressionInput) => {
      if (!activeTpl) return;
      try {
        await dietApi.createProgression(activeTpl.id, payload);
        await loadCore();
        toast(`Progressão "${payload.label}" registrada na timeline`);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activeTpl, loadCore, toast]
  );

  const handleRestoreRevision = useCallback(
    async (revisionId: string) => {
      if (!activeTpl) return;
      try {
        await dietApi.restoreRevision(activeTpl.id, revisionId);
        await loadCore();
        toast('Etapa restaurada e registrada na timeline');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activeTpl, loadCore, toast]
  );

  const handleDeleteRevision = useCallback(
    async (revisionId: string) => {
      if (!activeTpl) return;
      try {
        await dietApi.deleteRevision(activeTpl.id, revisionId);
        await loadCore();
        toast('Registro removido da timeline');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activeTpl, loadCore, toast]
  );

  const handleAddAlternative = useCallback(
    async (mealId: string, name: string, notes: string) => {
      if (!activeTpl || !name.trim()) return;
      const newAltId = `dma_${Math.random().toString(36).slice(2, 10)}`;
      const next = toUpsertMealsPayload(activeTpl).map((m) =>
        m.id === mealId
          ? {
              ...m,
              alternatives: [
                ...(m.alternatives ?? []),
                {
                  id: newAltId,
                  name: name.trim(),
                  notes: notes.trim(),
                  items: [],
                },
              ],
            }
          : m
      );
      setAltModal({ open: false, mealId: null, defaultName: '' });
      await saveTemplateMeals(activeTpl, next, 'Opção equivalente adicionada');
      setSelectedAltByMeal((prev) => ({ ...prev, [mealId]: newAltId }));
    },
    [activeTpl, saveTemplateMeals]
  );

  const handleDeleteAlternative = useCallback(
    async (mealId: string, alternativeId: string) => {
      if (!activeTpl) return;
      const next = toUpsertMealsPayload(activeTpl).map((m) =>
        m.id === mealId
          ? { ...m, alternatives: (m.alternatives ?? []).filter((a) => a.id !== alternativeId) }
          : m
      );
      setSelectedAltByMeal((prev) => ({
        ...prev,
        [mealId]: prev[mealId] === alternativeId ? null : prev[mealId],
      }));
      await saveTemplateMeals(activeTpl, next, 'Opção equivalente removida');
    },
    [activeTpl, saveTemplateMeals]
  );

  const handleAddMeal = useCallback(
    async (name: string, suggestedTime: string) => {
      if (!activeTpl || !name.trim()) return;
      const next = [
        ...toUpsertMealsPayload(activeTpl),
        {
          name: name.trim(),
          suggestedTime: suggestedTime.trim() || null,
          notes: '',
          items: [],
          alternatives: [],
        },
      ];
      setMealModalOpen(false);
      await saveTemplateMeals(activeTpl, next, 'Refeição adicionada');
    },
    [activeTpl, saveTemplateMeals]
  );

  const handleDeleteMeal = useCallback(
    async (mealId: string) => {
      if (!activeTpl) return;
      const next = toUpsertMealsPayload(activeTpl).filter((m) => m.id !== mealId);
      await saveTemplateMeals(activeTpl, next, 'Refeição removida');
    },
    [activeTpl, saveTemplateMeals]
  );

  const handlePickItemForMeal = useCallback(
    async (picked: PickedDietItem) => {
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

      const next = toUpsertMealsPayload(activeTpl).map((m) => {
        if (m.id !== mealId) return m;
        if (alternativeId) {
          return {
            ...m,
            alternatives: (m.alternatives ?? []).map((alt) =>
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
    },
    [activeTpl, pickerTarget, saveTemplateMeals]
  );

  const handleUpdateItemAmount = useCallback(
    async (mealId: string, itemId: string, val: number, alternativeId: string | null = null) => {
      if (!activeTpl || val <= 0) return;
      const updateList = <
        T extends {
          id?: string;
          itemType: 'food' | 'recipe';
          recipeId?: string | null;
          grams?: number;
          servings?: number | null;
        },
      >(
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

      const next = toUpsertMealsPayload(activeTpl).map((m) => {
        if (m.id !== mealId) return m;
        if (alternativeId) {
          return {
            ...m,
            alternatives: (m.alternatives ?? []).map((alt) =>
              alt.id === alternativeId ? { ...alt, items: updateList(alt.items) } : alt
            ),
          };
        }
        return { ...m, items: updateList(m.items) };
      });
      await saveTemplateMeals(activeTpl, next);
    },
    [activeTpl, recipes, saveTemplateMeals]
  );

  const handleDeleteMealItem = useCallback(
    async (mealId: string, itemId: string, alternativeId: string | null = null) => {
      if (!activeTpl) return;
      const next = toUpsertMealsPayload(activeTpl).map((m) => {
        if (m.id !== mealId) return m;
        if (alternativeId) {
          return {
            ...m,
            alternatives: (m.alternatives ?? []).map((alt) =>
              alt.id === alternativeId
                ? { ...alt, items: alt.items.filter((i) => i.id !== itemId) }
                : alt
            ),
          };
        }
        return { ...m, items: m.items.filter((i) => i.id !== itemId) };
      });
      await saveTemplateMeals(activeTpl, next, 'Item removido');
    },
    [activeTpl, saveTemplateMeals]
  );

  const handleSaveTemplate = useCallback(
    async (payload: SaveDietTemplatePayload) => {
      if (!payload.name.trim()) return;
      try {
        if (payload.editingId) {
          await dietApi.updateTemplate(payload.editingId, {
            name: payload.name.trim(),
            subtitle: payload.subtitle.trim(),
            goalType: payload.goalType,
            color: payload.color,
          });
          toast('Dieta atualizada');
        } else {
          const created = await dietApi.createTemplate({
            name: payload.name.trim(),
            subtitle: payload.subtitle.trim(),
            goalType: payload.goalType,
            color: payload.color,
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
    },
    [loadCore, toast]
  );

  const handleDuplicateTpl = useCallback(
    async (id: string) => {
      try {
        const copy = await dietApi.duplicateTemplate(id);
        await loadCore();
        setSelectedTplId(copy.id);
        toast(`Template "${copy.name}" duplicado`);
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadCore, toast]
  );

  const handleDeleteTpl = useCallback(
    async (id: string) => {
      try {
        await dietApi.deleteTemplate(id);
        await loadCore();
        toast('Template de dieta excluído');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadCore, toast]
  );

  const handleSaveGoals = useCallback(
    async (patch: UpdateNutritionGoalsInput) => {
      await dietApi.updateGoals(patch);
      await loadCore();
      toast('Metas nutricionais atualizadas');
    },
    [loadCore, toast]
  );

  const handleSaveFood = useCallback(
    async (payload: SaveFoodPayload) => {
      if (payload.id) {
        await dietApi.updateFood(payload.id, payload);
        toast('Alimento atualizado');
      } else {
        await dietApi.createFood(payload);
        toast('Alimento personalizado criado');
      }
      await Promise.all([loadCore(), loadFoods()]);
    },
    [loadCore, loadFoods, toast]
  );

  const handleDeleteFood = useCallback(
    async (id: string) => {
      await dietApi.deleteFood(id);
      await Promise.all([loadCore(), loadFoods()]);
      toast('Alimento excluído');
    },
    [loadCore, loadFoods, toast]
  );

  const handleSaveRecipe = useCallback(
    async (payload: SaveRecipePayload) => {
      if (payload.id) {
        await dietApi.updateRecipe(payload.id, payload);
        toast('Receita atualizada');
      } else {
        await dietApi.createRecipe(payload);
        toast('Receita criada');
      }
      await loadCore();
    },
    [loadCore, toast]
  );

  const handleDeleteRecipe = useCallback(
    async (id: string) => {
      await dietApi.deleteRecipe(id);
      await loadCore();
      toast('Receita excluída');
    },
    [loadCore, toast]
  );

  return {
    subTab,
    setSubTab,
    templates,
    selectedTplId,
    setSelectedTplId,
    activeTpl,
    goals,
    recipes,
    loading,
    simulatedDayPreview,
    foodSearch,
    setFoodSearch,
    foodCategory,
    setFoodCategory,
    foodSource,
    setFoodSource,
    foodCategories,
    foodsList,
    goalsOpen,
    setGoalsOpen,
    foodModal,
    setFoodModal,
    recipeModal,
    setRecipeModal,
    pickerTarget,
    setPickerTarget,
    selectedAltByMeal,
    setSelectedAltByMeal,
    altModal,
    setAltModal,
    progressionModalOpen,
    setProgressionModalOpen,
    timelineModalOpen,
    setTimelineModalOpen,
    tplModal,
    setTplModal,
    mealModalOpen,
    setMealModalOpen,
    handleSetActiveDiet,
    handleSelectRevision,
    handleCreateProgression,
    handleRestoreRevision,
    handleDeleteRevision,
    handleAddAlternative,
    handleDeleteAlternative,
    handleAddMeal,
    handleDeleteMeal,
    handlePickItemForMeal,
    handleUpdateItemAmount,
    handleDeleteMealItem,
    handleSaveTemplate,
    handleDuplicateTpl,
    handleDeleteTpl,
    handleSaveGoals,
    handleSaveFood,
    handleDeleteFood,
    handleSaveRecipe,
    handleDeleteRecipe,
  };
}
