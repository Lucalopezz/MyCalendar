import type { Exercise, MuscleGroup, WorkoutFolder } from '@meu-espaco/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/Toast';
import { WorkoutsModule } from '../../components/workouts/WorkoutsModule';
import type { WorkoutPlanWithVolume } from '../../lib/api';

const mockWorkoutsApi = vi.hoisted(() => ({
  listMuscles: vi.fn(),
  listExercises: vi.fn(),
  listFolders: vi.fn(),
  listPlans: vi.fn(),
  updatePlan: vi.fn(),
  createPlan: vi.fn(),
  duplicatePlan: vi.fn(),
  deletePlan: vi.fn(),
  createFolder: vi.fn(),
  updateFolder: vi.fn(),
  deleteFolder: vi.fn(),
  createLayer: vi.fn(),
  updateLayer: vi.fn(),
  deleteLayer: vi.fn(),
  createSession: vi.fn(),
  updateSession: vi.fn(),
  deleteSession: vi.fn(),
  updateMuscleTargets: vi.fn(),
  createExercise: vi.fn(),
  updateExercise: vi.fn(),
  deleteExercise: vi.fn(),
}));

const mockIntegrationApi = vi.hoisted(() => ({
  syncFromWorkoutPlan: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  workoutsApi: mockWorkoutsApi,
  integrationApi: mockIntegrationApi,
}));

const MUSCLES: MuscleGroup[] = [
  { id: 'peito', name: 'Peito', region: 'upper', minSets: 6, maxSets: 14, sortOrder: 0 },
  { id: 'triceps', name: 'Tríceps', region: 'upper', minSets: 4, maxSets: 12, sortOrder: 1 },
];

const BENCH: Exercise = {
  id: 'ex_bench',
  name: 'Supino Reto',
  primaryMuscleId: 'peito',
  secondaryMuscles: [{ muscleGroupId: 'triceps', factor: 0.5 }],
  equipment: 'Barra',
  baseLoadKg: null,
  defaultSets: 3,
  repRange: '6-10',
  notes: '',
  performed: true,
  isCustom: false,
};

const FOLDERS: WorkoutFolder[] = [
  {
    id: 'wf_1',
    name: 'Planilhas de Treino',
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

function makePlan(overrides: Partial<WorkoutPlanWithVolume>): WorkoutPlanWithVolume {
  const baseVol = {
    planId: overrides.id ?? 'wp_1',
    planName: overrides.name ?? 'Upper / Lower',
    sessionsPerWeek: 2,
    totalDirectSets: 6,
    byMuscle: [
      {
        muscleGroupId: 'peito',
        muscleName: 'Peito',
        region: 'upper' as const,
        directSets: 6,
        secondarySets: 0,
        totalSets: 6,
        minSets: 6,
        maxSets: 14,
        statusDirect: 'optimal' as const,
        statusTotal: 'optimal' as const,
      },
      {
        muscleGroupId: 'triceps',
        muscleName: 'Tríceps',
        region: 'upper' as const,
        directSets: 0,
        secondarySets: 3,
        totalSets: 3,
        minSets: 4,
        maxSets: 12,
        statusDirect: 'below' as const,
        statusTotal: 'below' as const,
      },
    ],
    bySession: [
      {
        sessionId: 'ws_1',
        sessionName: 'Upper A',
        frequencyPerWeek: 2,
        totalSets: 3,
        byMuscle: [],
      },
    ],
  };

  return {
    id: 'wp_1',
    name: 'Upper / Lower',
    subtitle: 'Rotina base',
    active: true,
    activeLayerId: null,
    activeLayerName: null,
    folderId: null,
    weekSchedule: { seg: 'ws_1', ter: null, qua: null, qui: 'ws_1', sex: null, sab: null, dom: null },
    sessions: [
      {
        id: 'ws_1',
        planId: 'wp_1',
        name: 'Upper A',
        subtitle: '',
        color: '#1a73e8',
        sortOrder: 0,
        exercises: [
          {
            id: 'wse_1',
            exerciseId: 'ex_bench',
            sets: 3,
            repRange: '6-10',
            baseLoadKg: null,
            restSeconds: 120,
            notes: '',
            sortOrder: 0,
            exercise: BENCH,
          },
        ],
      },
    ],
    layers: [
      {
        id: 'wpl_2',
        planId: 'wp_1',
        name: 'Camada 2 (+Volume)',
        description: '',
        sortOrder: 1,
        items: [
          {
            id: 'wli_1',
            sessionId: 'ws_1',
            action: 'add_sets',
            sessionExerciseId: 'wse_1',
            exerciseId: null,
            setsDelta: 1,
            repRange: '6-10',
            baseLoadKg: null,
            restSeconds: 120,
            notes: '',
            insertPosition: null,
            sortOrder: 0,
          },
        ],
      },
    ],
    volume: baseVol,
    baseVolume: baseVol,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Integration (web) — WorkoutsModule (pastas + pré-visualização + Marcar como ativo)', () => {
  beforeEach(() => {
    mockWorkoutsApi.listMuscles.mockResolvedValue(MUSCLES);
    mockWorkoutsApi.listExercises.mockResolvedValue([BENCH]);
    mockWorkoutsApi.listFolders.mockResolvedValue(FOLDERS);
    mockWorkoutsApi.listPlans.mockResolvedValue([
      makePlan({ id: 'wp_1', name: 'Upper / Lower', active: true, folderId: null }),
      makePlan({
        id: 'wp_2',
        name: 'Full Body 3x',
        active: false,
        folderId: 'wf_1',
        layers: [],
      }),
    ]);
    mockWorkoutsApi.updatePlan.mockResolvedValue({});
  });

  it('previews another volume layer without mutating API and activates only when clicking "Marcar como ativo"', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkoutsModule syncTick={0} />
      </ToastProvider>
    );

    // Plano ativo + camada base já está ativo -> não mostra botão "Marcar como ativo"
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Upper / Lower' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Marcar como ativo/i })).not.toBeInTheDocument();
    expect(screen.getByText('6 séries/sem')).toBeInTheDocument();

    // Clicar na Camada 2 apenas pré-visualiza (8 séries/sem) SEM chamar updatePlan
    await user.click(screen.getByRole('button', { name: /^Camada 2 \(\+Volume\)/i }));
    expect(mockWorkoutsApi.updatePlan).not.toHaveBeenCalled();
    expect(screen.getByText('8 séries/sem')).toBeInTheDocument();

    // Botão verde "Marcar como ativo" aparece e grava active + activeLayerId atomicamente
    const markActiveBtn = screen.getByRole('button', { name: /Marcar como ativo/i });
    await user.click(markActiveBtn);

    await waitFor(() => {
      expect(mockWorkoutsApi.updatePlan).toHaveBeenCalledWith('wp_1', {
        active: true,
        activeLayerId: 'wpl_2',
      });
    });
  });

  it('switches plans via folder tree without activating and moves plan between folders via header select', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkoutsModule syncTick={0} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Upper / Lower' })).toBeInTheDocument();
    });

    const sidebar = screen.getByRole('complementary');
    expect(within(sidebar).getByText('Planilhas de Treino')).toBeInTheDocument();

    // Selecionar outro plano dentro da pasta apenas visualiza (não chama API)
    await user.click(within(sidebar).getByText('Full Body 3x'));
    expect(mockWorkoutsApi.updatePlan).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Full Body 3x' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Marcar como ativo/i })).toBeInTheDocument();

    // Alterar pasta pelo seletor do cabeçalho chama updatePlan({ folderId: null })
    const folderSelect = screen.getByLabelText('Pasta do treino');
    await user.selectOptions(folderSelect, '');
    await waitFor(() => {
      expect(mockWorkoutsApi.updatePlan).toHaveBeenCalledWith('wp_2', { folderId: null });
    });
  });
});
