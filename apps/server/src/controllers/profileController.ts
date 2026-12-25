import {
  CreateWeightLogSchema,
  ImportWeightLogsTextSchema,
  UpdateUserProfileSchema,
  UpdateWeightLogSchema,
} from '@meu-espaco/shared';
import type { RouteContext } from '../http/router.js';
import { parseBody, sendJson } from '../http/utils.js';
import type { ProfileService } from '../services/profileService.js';
import type { OnWriteHook } from './calendarController.js';

export class ProfileController {
  constructor(
    private readonly service: ProfileService,
    private readonly onWrite: OnWriteHook
  ) {}

  getProfile = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.getProfile());
  };

  updateProfile = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateUserProfileSchema);
    const updated = this.service.updateProfile(body);
    // Dispara atualização no módulo de dieta/integração pois peso e metas são compartilhados.
    this.onWrite('integration', 'profile-update');
    sendJson(res, 200, updated);
  };

  listWeightLogs = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.getWeightHistory());
  };

  createWeightLog = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateWeightLogSchema);
    const history = this.service.createWeightLog(body);
    this.onWrite('integration', 'weight-log-create');
    sendJson(res, 201, history);
  };

  importWeightLogs = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, ImportWeightLogsTextSchema);
    const result = this.service.importWeightLogsText(body);
    this.onWrite('integration', 'weight-log-import');
    sendJson(res, 201, result);
  };

  updateWeightLog = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateWeightLogSchema);
    const history = this.service.updateWeightLog(params.id, body);
    this.onWrite('integration', 'weight-log-update');
    sendJson(res, 200, history);
  };

  deleteWeightLog = ({ res, params }: RouteContext): void => {
    const history = this.service.deleteWeightLog(params.id);
    this.onWrite('integration', 'weight-log-delete');
    sendJson(res, 200, history);
  };
}
