import {
  CreateBlockSchema,
  CreateCategorySchema,
  CreateRoutineSchema,
  CreateTaskSchema,
  DuplicateRoutineSchema,
  PutStateSchema,
  UpdateBlockSchema,
  UpdateRoutineSchema,
  UpdateSettingsSchema,
  WeekPlanSchema,
} from '@meu-espaco/shared';
import type { RouteContext } from '../http/router.js';
import { parseBody, sendJson, sendText } from '../http/utils.js';
import type { CalendarService } from '../services/calendarService.js';

export type OnWriteHook = (
  module: 'calendar' | 'workouts' | 'diet' | 'integration',
  source: string
) => void;

export class CalendarController {
  constructor(
    private readonly service: CalendarService,
    private readonly onWrite: OnWriteHook
  ) {}

  getState = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.getState());
  };

  putState = async ({ req, res, url }: RouteContext): Promise<void> => {
    const body = await parseBody(req, PutStateSchema);
    const saved = this.service.replaceState(body);
    this.onWrite('calendar', url.searchParams.get('source') || 'ui');
    sendJson(res, 200, saved);
  };

  exportSummary = ({ res }: RouteContext): void => {
    sendText(res, 200, this.service.buildMarkdownSummary(), 'text/markdown; charset=utf-8');
  };

  updateSettings = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateSettingsSchema);
    const updated = this.service.updateSettings(body);
    this.onWrite('calendar', 'settings');
    sendJson(res, 200, updated);
  };

  updateWeekPlan = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, WeekPlanSchema);
    const updated = this.service.updateWeekPlan(body);
    this.onWrite('calendar', 'week');
    sendJson(res, 200, updated);
  };

  listRoutines = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listRoutines());
  };

  getRoutine = ({ res, params }: RouteContext): void => {
    sendJson(res, 200, this.service.getRoutine(params.id));
  };

  createRoutine = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateRoutineSchema);
    const created = this.service.createRoutine(body);
    this.onWrite('calendar', 'routine-create');
    sendJson(res, 201, created);
  };

  updateRoutine = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateRoutineSchema);
    const updated = this.service.updateRoutine(params.id, body);
    this.onWrite('calendar', 'routine-update');
    sendJson(res, 200, updated);
  };

  duplicateRoutine = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, DuplicateRoutineSchema);
    const copy = this.service.duplicateRoutine(params.id, body);
    this.onWrite('calendar', 'routine-duplicate');
    sendJson(res, 201, copy);
  };

  deleteRoutine = ({ res, params }: RouteContext): void => {
    const deleted = this.service.deleteRoutine(params.id);
    this.onWrite('calendar', 'routine-delete');
    sendJson(res, 200, { deleted });
  };

  addBlock = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateBlockSchema);
    const created = this.service.addBlock(params.id, body);
    this.onWrite('calendar', 'block-create');
    sendJson(res, 201, created);
  };

  updateBlock = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateBlockSchema);
    const updated = this.service.updateBlock(params.id, params.blockId, body);
    this.onWrite('calendar', 'block-update');
    sendJson(res, 200, updated);
  };

  deleteBlock = ({ res, params }: RouteContext): void => {
    const deleted = this.service.deleteBlock(params.id, params.blockId);
    this.onWrite('calendar', 'block-delete');
    sendJson(res, 200, { deleted });
  };

  listTasks = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listTasks());
  };

  createTask = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateTaskSchema);
    const created = this.service.createTask(body);
    this.onWrite('calendar', 'task-create');
    sendJson(res, 201, created);
  };

  deleteTask = ({ res, params }: RouteContext): void => {
    const deleted = this.service.deleteTask(params.id);
    this.onWrite('calendar', 'task-delete');
    sendJson(res, 200, { deleted });
  };

  listCategories = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listCategories());
  };

  createCategory = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateCategorySchema);
    const created = this.service.createCategory(body);
    this.onWrite('calendar', 'category-create');
    sendJson(res, 201, created);
  };
}
