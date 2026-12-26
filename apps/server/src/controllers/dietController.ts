import {
  CreateDietFolderSchema,
  CreateDietProgressionSchema,
  CreateDietTemplateSchema,
  CreateFoodSchema,
  CreateRecipeSchema,
  RestoreDietRevisionSchema,
  UpdateDietFolderSchema,
  UpdateDietTemplateSchema,
  UpdateFoodSchema,
  UpdateNutritionGoalsSchema,
  UpdateRecipeSchema,
  type FoodSource,
} from '@meu-espaco/shared';
import { z } from 'zod';
import type { RouteContext } from '../http/router.js';
import { parseBody, sendJson } from '../http/utils.js';
import type { DietService } from '../services/dietService.js';
import type { OnWriteHook } from './calendarController.js';

const DuplicateTemplateSchema = z.object({
  name: z.string().trim().min(1).optional(),
});

export class DietController {
  constructor(
    private readonly service: DietService,
    private readonly onWrite: OnWriteHook
  ) {}

  searchFoods = ({ res, url }: RouteContext): void => {
    const query = url.searchParams.get('q') || undefined;
    const category = url.searchParams.get('category') || undefined;
    const sourceRaw = url.searchParams.get('source');
    const source = sourceRaw === 'taco' || sourceRaw === 'custom' ? (sourceRaw as FoodSource) : undefined;
    const limitRaw = Number(url.searchParams.get('limit') || 60);
    const limit = Number.isFinite(limitRaw) ? limitRaw : 60;
    sendJson(res, 200, this.service.searchFoods({ query, category, source, limit }));
  };

  listFoodCategories = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listFoodCategories());
  };

  createFood = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateFoodSchema);
    const created = this.service.createFood(body);
    this.onWrite('diet', 'food-create');
    sendJson(res, 201, created);
  };

  updateFood = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateFoodSchema);
    const updated = this.service.updateFood(params.id, body);
    this.onWrite('diet', 'food-update');
    sendJson(res, 200, updated);
  };

  deleteFood = ({ res, params }: RouteContext): void => {
    this.service.deleteFood(params.id);
    this.onWrite('diet', 'food-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  listRecipes = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listRecipes());
  };

  createRecipe = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateRecipeSchema);
    const created = this.service.createRecipe(body);
    this.onWrite('diet', 'recipe-create');
    sendJson(res, 201, created);
  };

  updateRecipe = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateRecipeSchema);
    const updated = this.service.updateRecipe(params.id, body);
    this.onWrite('diet', 'recipe-update');
    sendJson(res, 200, updated);
  };

  deleteRecipe = ({ res, params }: RouteContext): void => {
    this.service.deleteRecipe(params.id);
    this.onWrite('diet', 'recipe-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  getGoals = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.getGoals());
  };

  updateGoals = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateNutritionGoalsSchema);
    const updated = this.service.updateGoals(body);
    this.onWrite('diet', 'goals-update');
    sendJson(res, 200, updated);
  };

  listFolders = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listFolders());
  };

  createFolder = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateDietFolderSchema);
    const created = this.service.createFolder(body);
    this.onWrite('diet', 'folder-create');
    sendJson(res, 201, created);
  };

  updateFolder = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateDietFolderSchema);
    const updated = this.service.updateFolder(params.id, body);
    this.onWrite('diet', 'folder-update');
    sendJson(res, 200, updated);
  };

  deleteFolder = ({ res, params }: RouteContext): void => {
    this.service.deleteFolder(params.id);
    this.onWrite('diet', 'folder-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  listTemplates = ({ res }: RouteContext): void => {
    sendJson(res, 200, this.service.listTemplates());
  };

  getTemplate = ({ res, params }: RouteContext): void => {
    sendJson(res, 200, this.service.getTemplate(params.id));
  };

  createTemplate = async ({ req, res }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateDietTemplateSchema);
    const created = this.service.createTemplate(body);
    this.onWrite('diet', 'template-create');
    sendJson(res, 201, created);
  };

  updateTemplate = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, UpdateDietTemplateSchema);
    const updated = this.service.updateTemplate(params.id, body);
    this.onWrite('diet', 'template-update');
    sendJson(res, 200, updated);
  };

  duplicateTemplate = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, DuplicateTemplateSchema);
    const copy = this.service.duplicateTemplate(params.id, body.name);
    this.onWrite('diet', 'template-duplicate');
    sendJson(res, 201, copy);
  };

  deleteTemplate = ({ res, params }: RouteContext): void => {
    this.service.deleteTemplate(params.id);
    this.onWrite('diet', 'template-delete');
    sendJson(res, 200, { deleted: params.id });
  };

  createProgression = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, CreateDietProgressionSchema);
    const updated = this.service.createProgression(params.id, body);
    this.onWrite('diet', 'template-progression');
    sendJson(res, 201, updated);
  };

  restoreRevision = async ({ req, res, params }: RouteContext): Promise<void> => {
    const body = await parseBody(req, RestoreDietRevisionSchema);
    const updated = this.service.restoreRevision(params.id, params.revisionId, body);
    this.onWrite('diet', 'template-restore-revision');
    sendJson(res, 200, updated);
  };

  deleteRevision = ({ res, params }: RouteContext): void => {
    const updated = this.service.deleteRevision(params.id, params.revisionId);
    this.onWrite('diet', 'template-delete-revision');
    sendJson(res, 200, updated);
  };
}
