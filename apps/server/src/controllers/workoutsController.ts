import {
  CreateExerciseSchema,
  CreateWorkoutFolderSchema,
  CreateWorkoutLayerSchema,
  CreateWorkoutPlanSchema,
  CreateWorkoutSessionSchema,
  UpdateExerciseSchema,
  UpdateMuscleTargetsSchema,
  UpdateWorkoutFolderSchema,
  UpdateWorkoutLayerSchema,
  UpdateWorkoutPlanSchema,
  UpdateWorkoutSessionSchema,
} from '@meu-espaco/shared';
import { z } from 'zod';
import type { RouteContext } from '../http/router.js';
import { parseBody, sendJson } from '../http/utils.js';
import type { WorkoutsService } from '../services/workoutsService.js';
import type { OnWriteHook } from './calendarController.js';

const DuplicatePlanSchema = z.object({
  name: z.string().trim().min(1).optional(),
});

export class WorkoutsController {
  constructor(
    private readonly service: WorkoutsService,
    private readonly onWrite: OnWriteHook
  ) {}

  listMuscleGroups = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listMuscleGroups());
  };

  updateMuscleTargets = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateMuscleTargetsSchema);
    const updated = this.service.updateMuscleTargets(body);
    this.onWrite('workouts', 'muscles-update');
    sendJson(res, 200, updated);
  };

  listExercises = ({ res, url }: RouteContext): void => {
    const search = url.searchParams.get('q') || undefined;
    const muscleId = url.searchParams.get('muscleId') || undefined;
    const performedOnly = url.searchParams.get('performedOnly') === 'true';
    sendJson(res, 200, this.service.listExercises({ search, muscleId, performedOnly }));
  };

  createExercise = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateExerciseSchema);
    const created = this.service.createExercise(body);
    this.onWrite('workouts', 'exercise-create');
    sendJson(res, 201, created);
  };

  updateExercise = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateExerciseSchema);
    const updated = this.service.updateExercise(params.id, body);
    this.onWrite('workouts', 'exercise-update');
    sendJson(res, 200, updated);
  };

  deleteExercise = ({ res, params }: RouteContext): void => {
    this.service.deleteExercise(params.id);
    this.onWrite('workouts', 'exercise-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  listFolders = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listFolders());
  };

  createFolder = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateWorkoutFolderSchema);
    const created = this.service.createFolder(body);
    this.onWrite('workouts', 'folder-create');
    sendJson(res, 201, created);
  };

  updateFolder = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateWorkoutFolderSchema);
    const updated = this.service.updateFolder(params.id, body);
    this.onWrite('workouts', 'folder-update');
    sendJson(res, 200, updated);
  };

  deleteFolder = ({ res, params }: RouteContext): void => {
    this.service.deleteFolder(params.id);
    this.onWrite('workouts', 'folder-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  listPlans = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listPlans());
  };

  getPlan = ({ res, params }: RouteContext): void => {
    sendJson(res, 200, this.service.getPlan(params.id));
  };

  getPlanVolume = ({ res, params, url }: RouteContext): void => {
    const layerIdParam = url.searchParams.get('layerId');
    const layerId =
      layerIdParam === null ? undefined : layerIdParam === 'base' || layerIdParam === '' ? null : layerIdParam;
    sendJson(res, 200, this.service.getPlanVolume(params.id, layerId));
  };

  createPlan = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateWorkoutPlanSchema);
    const created = this.service.createPlan(body);
    this.onWrite('workouts', 'plan-create');
    sendJson(res, 201, created);
  };

  updatePlan = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateWorkoutPlanSchema);
    const updated = this.service.updatePlan(params.id, body);
    this.onWrite('workouts', 'plan-update');
    sendJson(res, 200, updated);
  };

  duplicatePlan = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, DuplicatePlanSchema);
    const copy = this.service.duplicatePlan(params.id, body.name);
    this.onWrite('workouts', 'plan-duplicate');
    sendJson(res, 201, copy);
  };

  deletePlan = ({ res, params }: RouteContext): void => {
    this.service.deletePlan(params.id);
    this.onWrite('workouts', 'plan-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  createSession = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateWorkoutSessionSchema);
    const created = this.service.createSession(params.planId, body);
    this.onWrite('workouts', 'session-create');
    sendJson(res, 201, created);
  };

  updateSession = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateWorkoutSessionSchema);
    const updated = this.service.updateSession(params.sessionId, body);
    this.onWrite('workouts', 'session-update');
    sendJson(res, 200, updated);
  };

  deleteSession = ({ res, params }: RouteContext): void => {
    this.service.deleteSession(params.sessionId);
    this.onWrite('workouts', 'session-delete');
    sendJson(res, 200, { deleted: params.sessionId });
  };

  createLayer = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateWorkoutLayerSchema);
    const created = this.service.createLayer(params.planId, body);
    this.onWrite('workouts', 'layer-create');
    sendJson(res, 201, created);
  };

  updateLayer = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateWorkoutLayerSchema);
    const updated = this.service.updateLayer(params.layerId, body);
    this.onWrite('workouts', 'layer-update');
    sendJson(res, 200, updated);
  };

  deleteLayer = ({ res, params }: RouteContext): void => {
    this.service.deleteLayer(params.layerId);
    this.onWrite('workouts', 'layer-delete');
    sendJson(res, 200, { deleted: params.layerId });
  };
}
