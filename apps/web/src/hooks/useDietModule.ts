import type {
  CreateDietProgressionInput,
  DietFolder,
  DietGoalType,
  DietTemplate,
  Food,
  NutritionGoals,
  Recipe,
  UpdateNutritionGoalsInput,
  UpsertDietMealInput,
} from '@meu-espaco/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SaveFoodPayload } from '../components/diet/FoodModal';
import type { PickedDietItem } from '../components/diet/FoodPickerModal';
import type { SaveRecipePayload } from '../components/diet/RecipeModal';
import type { FolderModalEditingFolder, SaveFolderPayload } from '../components/ui/FolderModal';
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
  folderId: string | null;
}

/**
 * Resolve qual revisão (etapa) está salva como ativa em um template de dieta,
 * caindo para a última revisão registrada quando `activeRevisionId` ainda não foi gravado.
 */
function getPersistedActiveRevisionId(tpl: DietTemplate | null): string | null {
  if (!tpl || tpl.revisions.length === 0) return null;
  if (tpl.activeRevisionId && tpl.revisions.some((r) => r.id === tpl.activeRevisionId)) {
    return tpl.activeRevisionId;
  }
  return tpl.revisions[tpl.revisions.length - 1]?.id ?? null;
}

/**
 * Hook que encapsula o estado, pastas de organização, pré-visualização local de etapas
 * (sem alterar a dieta ativa até clicar em "Marcar como ativo"), busca FTS5 com debounce
 * e todas as operações de escrita do módulo de Dieta & Nutrição.
 */
export function useDietModule({ syncTick }: UseDietModuleOptions) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<DietTab>('templates');
  const [folders, setFolders] = useState<DietFolder[]>([]);
  const [templates, setTemplates] = useState<DietTemplate[]>([]);
  const [selectedTplId, setSelectedTplId] = useState('');
  const [viewedRevisionId, setViewedRevisionId] = useState<string | null>(null);
  const [goals, setGoals] = useState<NutritionGoals | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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
  const [tplModal, setTplModal] = useState<{
    open: boolean;
    editing: DietTemplate | null;
    defaultFolderId: string | null;
  }>({
    open: false,
    editing: null,
    defaultFolderId: null,
  });
  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    editing: FolderModalEditingFolder | null;
  }>({ open: false, editing: null });
  const [mealModalOpen, setMealModalOpen] = useState(false);

  const initializedSelectionRef = useRef(false);

  const loadCore = useCallback(async () => {
    try {
      const [f, t, g, r, cats] = await Promise.all([
        dietApi.listFolders(),
        dietApi.listTemplates(),
        dietApi.getGoals(),
        dietApi.listRecipes(),
        dietApi.listFoodCategories(),
      ]);
      setFolders(f);
      setTemplates(t);
      setGoals(g);
      setRecipes(r);
      setFoodCategories(cats);

      const defaultTpl = t.find((x) => x.active) ?? t[0] ?? null;
      setSelectedTplId((prev) => {
        if (prev && t.some((x) => x.id === prev)) return prev;
        if (defaultTpl) {
          setViewedRevisionId(getPersistedActiveRevisionId(defaultTpl));
        }
        return defaultTpl?.id ?? '';
      });
      initializedSelectionRef.current = true;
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

  const persistedActiveRevisionId = useMemo(
    () => getPersistedActiveRevisionId(activeTpl),
    [activeTpl]
  );

  const resolvedViewedRevisionId = useMemo(() => {
    if (!activeTpl || activeTpl.revisions.length === 0) return null;
    if (viewedRevisionId && activeTpl.revisions.some((r) => r.id === viewedRevisionId)) {
      return viewedRevisionId;
    }
    return persistedActiveRevisionId;
  }, [activeTpl, viewedRevisionId, persistedActiveRevisionId]);

  const isPreviewingOtherStage = useMemo(
    () =>
      Boolean(
        activeTpl &&
          activeTpl.revisions.length > 0 &&
          resolvedViewedRevisionId !== persistedActiveRevisionId
      ),
    [activeTpl, resolvedViewedRevisionId, persistedActiveRevisionId]
  );

  const isCurrentSelectionActive = useMemo(
    () => Boolean(activeTpl?.active && !isPreviewingOtherStage),
    [activeTpl, isPreviewingOtherStage]
  );

  const displayedTpl = useMemo(() => {
    if (!activeTpl) return null;
    if (!isPreviewingOtherStage || !resolvedViewedRevisionId) return activeTpl;
    const rev = activeTpl.revisions.find((r) => r.id === resolvedViewedRevisionId);
    if (!rev) return activeTpl;
    return {
      ...activeTpl,
      meals: rev.meals,
      totals: rev.totals,
      perKg: rev.perKg,
      currentStageLabel: rev.label,
    };
  }, [activeTpl, isPreviewingOtherStage, resolvedViewedRevisionId]);

  const simulatedDayPreview = useMemo(
    () => computeSimulatedDayPreview(displayedTpl, selectedAltByMeal),
    [displayedTpl, selectedAltByMeal]
  );

  /**
   * Seleciona um template de dieta apenas para visualização (sem marcá-lo como ativo),
   * posicionando a prévia na etapa salva daquela dieta.
   */
  const selectTemplate = useCallback(
    (tplId: string) => {
      setSelectedTplId(tplId);
      setSelectedAltByMeal({});
      const target = templates.find((t) => t.id === tplId) ?? null;
      setViewedRevisionId(getPersistedActiveRevisionId(target));
    },
    [templates]
  );

  /**
   * Seleciona uma etapa/progressão da dieta apenas para pré-visualização local,
   * sem gravar alterações no banco até o usuário clicar em "Marcar como ativo".
   */
  const selectViewedRevision = useCallback((revisionId: string) => {
    setViewedRevisionId(revisionId);
    setSelectedAltByMeal({});
  }, []);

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

  /**
   * Marca explicitamente a dieta e a etapa atualmente visualizadas como ativas
   * (vigentes) no banco de dados.
   */
  const handleMarkAsActive = useCallback(async () => {
    if (!activeTpl) return;
    try {
      const updated = await dietApi.updateTemplate(activeTpl.id, {
        active: true,
        ...(resolvedViewedRevisionId && resolvedViewedRevisionId !== activeTpl.activeRevisionId
          ? { activeRevisionId: resolvedViewedRevisionId }
          : {}),
      });
      setViewedRevisionId(getPersistedActiveRevisionId(updated));
      await loadCore();
      const stageSuffix = updated.currentStageLabel ? ` (${updated.currentStageLabel})` : '';
      toast(`Ativa: ${updated.name}${stageSuffix}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }, [activeTpl, loadCore, resolvedViewedRevisionId, toast]);

  const handleCreateProgression = useCallback(
    async (payload: CreateDietProgressionInput) => {
      if (!activeTpl) return;
      try {
        const updated = await dietApi.createProgression(activeTpl.id, payload);
        setViewedRevisionId(getPersistedActiveRevisionId(updated));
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
        const updated = await dietApi.restoreRevision(activeTpl.id, revisionId);
        setViewedRevisionId(getPersistedActiveRevisionId(updated));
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
        const updated = await dietApi.deleteRevision(activeTpl.id, revisionId);
        if (viewedRevisionId === revisionId) {
          setViewedRevisionId(getPersistedActiveRevisionId(updated));
        }
        await loadCore();
        toast('Registro removido da timeline');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [activeTpl, loadCore, toast, viewedRevisionId]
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
            folderId: payload.folderId,
          });
          toast('Dieta atualizada');
        } else {
          const created = await dietApi.createTemplate({
            name: payload.name.trim(),
            subtitle: payload.subtitle.trim(),
            goalType: payload.goalType,
            color: payload.color,
            folderId: payload.folderId,
            meals: [
              { name: 'Refeição 1', suggestedTime: '07:10', items: [] },
              { name: 'Refeição 2', suggestedTime: '12:00', items: [] },
              { name: 'Refeição 3', suggestedTime: '15:00', items: [] },
              { name: 'Refeição 4', suggestedTime: '19:00', items: [] },
            ],
          });
          setSelectedTplId(created.id);
          setViewedRevisionId(getPersistedActiveRevisionId(created));
          setSelectedAltByMeal({});
          toast(`Dieta "${created.name}" criada`);
        }
        setTplModal({ open: false, editing: null, defaultFolderId: null });
        await loadCore();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadCore, toast]
  );

  const handleMoveTemplateToFolder = useCallback(
    async (templateId: string, folderId: string | null) => {
      try {
        await dietApi.updateTemplate(templateId, { folderId });
        await loadCore();
        const folderName = folderId
          ? (folders.find((f) => f.id === folderId)?.name ?? 'pasta')
          : null;
        toast(folderName ? `Movida para "${folderName}"` : 'Removida da pasta');
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [folders, loadCore, toast]
  );

  const handleSaveFolder = useCallback(
    async (payload: SaveFolderPayload) => {
      try {
        if (payload.editingId) {
          await dietApi.updateFolder(payload.editingId, { name: payload.name });
          toast('Pasta renomeada');
        } else {
          await dietApi.createFolder({ name: payload.name });
          toast(`Pasta "${payload.name}" criada`);
        }
        await loadCore();
      } catch (err) {
        toast((err as Error).message, 'error');
      }
    },
    [loadCore, toast]
  );

  const handleDeleteFolder = useCallback(
    async (folderId: string) => {
      try {
        await dietApi.deleteFolder(folderId);
        await loadCore();
        toast('Pasta excluída (dietas mantidas fora de pastas)');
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
        setViewedRevisionId(getPersistedActiveRevisionId(copy));
        setSelectedAltByMeal({});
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
    folders,
    templates,
    selectedTplId,
    selectTemplate,
    activeTpl,
    displayedTpl,
    persistedActiveRevisionId,
    viewedRevisionId: resolvedViewedRevisionId,
    selectViewedRevision,
    isPreviewingOtherStage,
    isCurrentSelectionActive,
    goals,
    recipes,
    loading,
    sidebarOpen,
    setSidebarOpen,
    mobileSidebarOpen,
    setMobileSidebarOpen,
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
    folderModal,
    setFolderModal,
    mealModalOpen,
    setMealModalOpen,
    handleMarkAsActive,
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
    handleMoveTemplateToFolder,
    handleSaveFolder,
    handleDeleteFolder,
    handleDuplicateTpl,
    handleDeleteTpl,
    handleSaveGoals,
    handleSaveFood,
    handleDeleteFood,
    handleSaveRecipe,
    handleDeleteRecipe,
  };
}
