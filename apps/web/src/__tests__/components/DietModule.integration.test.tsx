import type { DietFolder, DietMeal, DietTemplate, NutritionGoals } from '@meu-espaco/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DietModule } from '../../components/diet/DietModule';
import { ToastProvider } from '../../components/ui/Toast';

const mockDietApi = vi.hoisted(() => ({
  listFolders: vi.fn(),
  listTemplates: vi.fn(),
  getGoals: vi.fn(),
  listRecipes: vi.fn(),
  listFoodCategories: vi.fn(),
  searchFoods: vi.fn(),
  updateTemplate: vi.fn(),
  createTemplate: vi.fn(),
  duplicateTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  createFolder: vi.fn(),
  updateFolder: vi.fn(),
  deleteFolder: vi.fn(),
  createProgression: vi.fn(),
  restoreRevision: vi.fn(),
  deleteRevision: vi.fn(),
  updateGoals: vi.fn(),
  createFood: vi.fn(),
  updateFood: vi.fn(),
  deleteFood: vi.fn(),
  createRecipe: vi.fn(),
  updateRecipe: vi.fn(),
  deleteRecipe: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  dietApi: mockDietApi,
}));

const GOALS: NutritionGoals = {
  bodyWeightKg: 75,
  targetKcal: 2200,
  proteinPerKg: 2,
  carbsPerKg: 3,
  fatPerKg: 0.8,
  fiberG: 30,
  targetProteinG: 150,
  targetCarbsG: 225,
  targetFatG: 60,
};

const FOLDERS: DietFolder[] = [
  {
    id: 'df_1',
    name: 'Protocolos de Cutting',
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

function makeMeal(kcal: number): DietMeal {
  return {
    id: 'm1',
    templateId: 'dt_1',
    name: 'Almoço',
    suggestedTime: '12:00',
    notes: '',
    sortOrder: 0,
    totals: { kcal, proteinG: 50, carbsG: 80, fatG: 10, fiberG: 8 },
    items: [
      {
        id: 'i1',
        itemType: 'food',
        foodId: 'f1',
        recipeId: null,
        grams: 200,
        servings: null,
        notes: '',
        sortOrder: 0,
        label: 'Arroz cozido',
        nutrients: { kcal, proteinG: 50, carbsG: 80, fatG: 10, fiberG: 8 },
      },
    ],
    alternatives: [
      {
        id: 'alt_1',
        mealId: 'm1',
        name: 'Opção Macarrão',
        notes: '',
        sortOrder: 0,
        totals: { kcal: kcal + 50, proteinG: 50, carbsG: 90, fatG: 10, fiberG: 8 },
        deltaFromPrimary: { kcal: 50, proteinG: 0, carbsG: 10, fatG: 0, fiberG: 0 },
        items: [
          {
            id: 'ai1',
            itemType: 'food',
            foodId: 'f2',
            recipeId: null,
            grams: 200,
            servings: null,
            notes: '',
            sortOrder: 0,
            label: 'Macarrão cozido',
            nutrients: { kcal: kcal + 50, proteinG: 50, carbsG: 90, fatG: 10, fiberG: 8 },
          },
        ],
      },
    ],
  };
}

const ACTIVE_DIET: DietTemplate = {
  id: 'dt_1',
  name: 'Dieta Cutting Base',
  subtitle: 'Protocolo inicial',
  goalType: 'cutting',
  color: '#e67c00',
  active: true,
  visible: true,
  notes: '',
  currentStageLabel: 'Aumento 1',
  activeRevisionId: 'rev_2',
  folderId: 'df_1',
  meals: [makeMeal(2000)],
  totals: { kcal: 2000, proteinG: 160, carbsG: 220, fatG: 50, fiberG: 28 },
  perKg: { kcal: 26.7, proteinG: 2.1, carbsG: 2.9, fatG: 0.7 },
  revisions: [
    {
      id: 'rev_1',
      templateId: 'dt_1',
      versionNumber: 1,
      label: 'Fase Base',
      notes: '',
      totals: { kcal: 1850, proteinG: 155, carbsG: 190, fatG: 48, fiberG: 26 },
      perKg: { kcal: 24.7, proteinG: 2.1, carbsG: 2.5, fatG: 0.6 },
      deltaFromPrevious: null,
      meals: [makeMeal(1850)],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'rev_2',
      templateId: 'dt_1',
      versionNumber: 2,
      label: 'Aumento 1',
      notes: '',
      totals: { kcal: 2000, proteinG: 160, carbsG: 220, fatG: 50, fiberG: 28 },
      perKg: { kcal: 26.7, proteinG: 2.1, carbsG: 2.9, fatG: 0.7 },
      deltaFromPrevious: { kcal: 150, proteinG: 5, carbsG: 30, fatG: 2, fiberG: 2 },
      meals: [makeMeal(2000)],
      createdAt: '2026-01-02T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

describe('Integration (web) — DietModule (pastas + pré-visualização de etapa + Marcar como ativo)', () => {
  beforeEach(() => {
    mockDietApi.listFolders.mockResolvedValue(FOLDERS);
    mockDietApi.listTemplates.mockResolvedValue([ACTIVE_DIET]);
    mockDietApi.getGoals.mockResolvedValue(GOALS);
    mockDietApi.listRecipes.mockResolvedValue([]);
    mockDietApi.listFoodCategories.mockResolvedValue(['Cereais']);
    mockDietApi.searchFoods.mockResolvedValue([]);
    mockDietApi.updateTemplate.mockResolvedValue({
      ...ACTIVE_DIET,
      activeRevisionId: 'rev_1',
      currentStageLabel: 'Fase Base',
    });
  });

  it('previews a non-active stage in read-only mode without calling API, allows simulating alternatives, and activates via button', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <DietModule syncTick={0} />
      </ToastProvider>
    );

    // Dieta e etapa ativas já selecionadas -> botão "Nova refeição" visível e sem "Marcar como ativo"
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Dieta Cutting Base' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Marcar como ativo/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nova refeição/i })).toBeInTheDocument();

    // Clicar em "1. Fase Base" apenas pré-visualiza em modo leitura SEM chamar API
    await user.click(screen.getByRole('button', { name: /1\. Fase Base/i }));
    expect(mockDietApi.updateTemplate).not.toHaveBeenCalled();
    expect(screen.getByText(/Pré-visualizando a etapa/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nova refeição/i })).not.toBeInTheDocument();

    // Mesmo em modo leitura, o usuário consegue simular refeição equivalente
    await user.click(screen.getByRole('button', { name: /Opção Macarrão/i }));
    expect(screen.getByText(/Simulação com refeição\(ões\) equivalente\(s\)/i)).toBeInTheDocument();

    // Clicar em "Marcar como ativo" persiste active + activeRevisionId atomicamente
    await user.click(screen.getByRole('button', { name: /Marcar como ativo/i }));
    await waitFor(() => {
      expect(mockDietApi.updateTemplate).toHaveBeenCalledWith('dt_1', {
        active: true,
        activeRevisionId: 'rev_1',
      });
    });
  });
});
