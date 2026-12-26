import type { CalendarState, UnifiedWeekOverview } from '@meu-espaco/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarModule } from '../../components/calendar/CalendarModule';
import { ToastProvider } from '../../components/ui/Toast';

const mockCalendarApi = vi.hoisted(() => ({
  getState: vi.fn(),
  putState: vi.fn(),
}));

const mockIntegrationApi = vi.hoisted(() => ({
  getWeekOverview: vi.fn(),
  updateDay: vi.fn(),
  syncFromWorkoutPlan: vi.fn(),
}));

const mockWorkoutsApi = vi.hoisted(() => ({
  listPlans: vi.fn(),
}));

const mockDietApi = vi.hoisted(() => ({
  listTemplates: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  calendarApi: mockCalendarApi,
  integrationApi: mockIntegrationApi,
  workoutsApi: mockWorkoutsApi,
  dietApi: mockDietApi,
}));

const INITIAL_STATE: CalendarState = {
  version: 2,
  updatedAt: '2026-04-01T00:00:00.000Z',
  settings: {
    startHour: 6,
    endHour: 22,
    wakeTime: '06:00',
    sleepTime: '22:00',
    snapMinutes: 15,
    hourHeight: 60,
  },
  categories: [
    { id: 'treino', name: 'Treino', color: '#22c55e' },
    { id: 'trabalho', name: 'Trabalho', color: '#1a73e8' },
  ],
  routines: [
    {
      id: 'r_treino',
      name: 'Dia de Treino',
      subtitle: 'Rotina padrão',
      color: '#22c55e',
      visible: true,
      dayType: 'training',
      defaultDietTemplateId: null,
      blocks: [
        {
          id: 'b1',
          title: 'Treino de Força',
          start: '07:00',
          end: '08:30',
          categoryId: 'treino',
          notes: '',
          optional: false,
        },
      ],
      stats: {
        totalMinutes: 90,
        optionalMinutes: 0,
        freeMinutes: 870,
        wakeMinutes: 960,
        gridMinutes: 960,
        byCategory: { treino: 90 },
      },
    },
    {
      id: 'r_descanso',
      name: 'Dia de Descanso',
      subtitle: 'Recuperação',
      color: '#64748b',
      visible: true,
      dayType: 'rest',
      defaultDietTemplateId: null,
      blocks: [],
      stats: {
        totalMinutes: 0,
        optionalMinutes: 0,
        freeMinutes: 960,
        wakeMinutes: 960,
        gridMinutes: 960,
        byCategory: {},
      },
    },
  ],
  taskBank: [
    {
      id: 'tb1',
      title: 'Cardio Leve',
      duration: 45,
      categoryId: 'treino',
      notes: '',
      optional: false,
    },
  ],
  weekPlan: {
    seg: 'r_treino',
    ter: 'r_descanso',
    qua: 'r_treino',
    qui: 'r_descanso',
    sex: 'r_treino',
    sab: 'r_descanso',
    dom: 'r_descanso',
  },
};

const WEEK_OVERVIEW: UnifiedWeekOverview = {
  days: [
    {
      dayKey: 'seg',
      dayLabel: 'Segunda',
      routineId: 'r_treino',
      routineName: 'Dia de Treino',
      routineColor: '#22c55e',
      dayType: 'training',
      workoutSessionId: null,
      workoutSessionName: null,
      workoutPlanName: null,
      dietTemplateId: null,
      dietTemplateName: null,
      dietKcal: null,
      dietSource: 'none',
    },
  ],
};

describe('Integration (web) — CalendarModule', () => {
  beforeEach(() => {
    mockCalendarApi.getState.mockResolvedValue(INITIAL_STATE);
    mockCalendarApi.putState.mockResolvedValue({});
    mockIntegrationApi.getWeekOverview.mockResolvedValue(WEEK_OVERVIEW);
    mockWorkoutsApi.listPlans.mockResolvedValue([]);
    mockDietApi.listTemplates.mockResolvedValue([]);
  });

  it('loads calendar state, switches between Comparar, Semana and Resumo views, and renders routine blocks', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <CalendarModule isDark={false} syncTick={0} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Dia de Treino').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Treino de Força')).toBeInTheDocument();
    expect(screen.getByText('Cardio Leve')).toBeInTheDocument();

    // Alterna para visão de Resumo
    await user.click(screen.getByRole('button', { name: 'Resumo' }));
    expect(screen.getAllByText(/1h30/i).length).toBeGreaterThan(0);

    // Alterna para visão Semanal
    await user.click(screen.getByRole('button', { name: 'Semana' }));
    expect(screen.getAllByText(/Seg/i).length).toBeGreaterThan(0);
  });
});
