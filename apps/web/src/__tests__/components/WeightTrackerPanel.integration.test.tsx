import type { WeightHistoryResponse } from '@meu-espaco/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WeightTrackerPanel } from '../../components/profile/WeightTrackerPanel';
import { ToastProvider } from '../../components/ui/Toast';

const mockProfileApi = vi.hoisted(() => ({
  listWeights: vi.fn(),
  createWeight: vi.fn(),
  importWeights: vi.fn(),
  deleteWeight: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  profileApi: mockProfileApi,
}));

const INITIAL_HISTORY: WeightHistoryResponse = {
  entries: [
    {
      id: 'w1',
      logDate: '2026-04-01',
      weightKg: 75.4,
      fasting: true,
      notes: 'Início do protocolo',
      createdAt: '2026-04-01T07:00:00.000Z',
    },
    {
      id: 'w2',
      logDate: '2026-04-08',
      weightKg: 75.0,
      fasting: true,
      notes: '',
      createdAt: '2026-04-08T07:00:00.000Z',
    },
  ],
  stats: {
    latestWeightKg: 75.0,
    latestDate: '2026-04-08',
    rollingAvg7d: 75.0,
    prevAvg7d: 75.4,
    weeklyDeltaKg: -0.4,
    totalDeltaKg: -0.4,
    minWeightKg: 75.0,
    maxWeightKg: 75.4,
    totalEntries: 2,
    weighedEntries: 2,
  },
};

describe('Integration (web) — WeightTrackerPanel', () => {
  beforeEach(() => {
    mockProfileApi.listWeights.mockResolvedValue(INITIAL_HISTORY);
    mockProfileApi.createWeight.mockResolvedValue({
      entries: [
        ...INITIAL_HISTORY.entries,
        {
          id: 'w3',
          logDate: '2026-04-09',
          weightKg: 74.6,
          fasting: true,
          notes: 'Treino intenso ontem',
          createdAt: '2026-04-09T07:00:00.000Z',
        },
      ],
      stats: {
        ...INITIAL_HISTORY.stats,
        latestWeightKg: 74.6,
        latestDate: '2026-04-09',
        minWeightKg: 74.6,
        totalDeltaKg: -0.8,
        totalEntries: 3,
        weighedEntries: 3,
      },
    });
  });

  it('loads weight history, parses comma decimal weight and syncs latest weight on submit', async () => {
    const user = userEvent.setup();
    const onWeightSynced = vi.fn();

    render(
      <ToastProvider>
        <WeightTrackerPanel onWeightSynced={onWeightSynced} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Início do protocolo')).toBeInTheDocument();
    });

    const weightInput = screen.getByLabelText(/Peso \(kg/i);
    const notesInput = screen.getByLabelText(/Descrição do dia anterior/i);

    await user.type(weightInput, '74,6');
    await user.type(notesInput, 'Treino intenso ontem');
    await user.click(screen.getByRole('button', { name: /Registrar/i }));

    await waitFor(() => {
      expect(mockProfileApi.createWeight).toHaveBeenCalledWith(
        expect.objectContaining({
          weightKg: 74.6,
          fasting: true,
          notes: 'Treino intenso ontem',
          syncCurrentWeight: true,
        })
      );
    });
    expect(onWeightSynced).toHaveBeenCalledWith(74.6);
  });

  it('prevents submission when both weight and notes are empty', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <WeightTrackerPanel />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Registrar/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Registrar/i }));
    expect(mockProfileApi.createWeight).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Informe o peso em kg ou uma descrição do dia anterior/i)
    ).toBeInTheDocument();
  });
});
