import { UpdateWeekDayIntegrationSchema, WeekDayKeySchema } from '@meu-espaco/shared';
import { z } from 'zod';
import { badRequest } from '../http/errors.js';
import type { RouteContext } from '../http/router.js';
import { parseBody, sendJson } from '../http/utils.js';
import type { IntegrationService } from '../services/integrationService.js';
import type { OnWriteHook } from './calendarController.js';

const SyncPlanSchema = z.object({
  planId: z.string().min(1),
});

export class IntegrationController {
  constructor(
    private readonly service: IntegrationService,
    private readonly onWrite: OnWriteHook
  ) {}

  getWeekOverview = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.getWeekOverview());
  };

  getDay = ({ res, params }: RouteContext): void => {
    const parsed = WeekDayKeySchema.safeParse(params.dayKey);
    if (!parsed.success) throw badRequest('Dia da semana inválido (use seg..dom).');
    sendJson(res, 200, this.service.getUnifiedDay(parsed.data));
  };

  updateDay = async ({ req, res, params }: RouteContext): Promise<void> => {
    const parsed = WeekDayKeySchema.safeParse(params.dayKey);
    if (!parsed.success) throw badRequest('Dia da semana inválido (use seg..dom).');
    const body = await parseBody(req, UpdateWeekDayIntegrationSchema);
    const updated = this.service.updateWeekDay(parsed.data, body);
    this.onWrite('integration', 'day-update');
    sendJson(res, 200, updated);
  };

  syncFromWorkoutPlan = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, SyncPlanSchema);
    const updated = this.service.syncWeekFromWorkoutPlan(body.planId);
    this.onWrite('integration', 'sync-workout-plan');
    sendJson(res, 200, updated);
  };
}
