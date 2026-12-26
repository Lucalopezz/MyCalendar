import type { DietController } from '../controllers/dietController.js';
import type { Router } from '../http/router.js';

export function registerDietRoutes(router: Router, ctrl: DietController): void {
  router.get('/api/diet/foods/categories', ctrl.listFoodCategories);
  router.get('/api/diet/foods', ctrl.searchFoods);
  router.post('/api/diet/foods', ctrl.createFood);
  router.patch('/api/diet/foods/:id', ctrl.updateFood);
  router.put('/api/diet/foods/:id', ctrl.updateFood);
  router.delete('/api/diet/foods/:id', ctrl.deleteFood);

  router.get('/api/diet/recipes', ctrl.listRecipes);
  router.post('/api/diet/recipes', ctrl.createRecipe);
  router.patch('/api/diet/recipes/:id', ctrl.updateRecipe);
  router.put('/api/diet/recipes/:id', ctrl.updateRecipe);
  router.delete('/api/diet/recipes/:id', ctrl.deleteRecipe);

  router.get('/api/diet/goals', ctrl.getGoals);
  router.put('/api/diet/goals', ctrl.updateGoals);
  router.patch('/api/diet/goals', ctrl.updateGoals);

  router.get('/api/diet/folders', ctrl.listFolders);
  router.post('/api/diet/folders', ctrl.createFolder);
  router.patch('/api/diet/folders/:id', ctrl.updateFolder);
  router.put('/api/diet/folders/:id', ctrl.updateFolder);
  router.delete('/api/diet/folders/:id', ctrl.deleteFolder);

  router.get('/api/diet/templates', ctrl.listTemplates);
  router.post('/api/diet/templates', ctrl.createTemplate);
  router.post('/api/diet/templates/:id/duplicate', ctrl.duplicateTemplate);
  router.post('/api/diet/templates/:id/progressions', ctrl.createProgression);
  router.post('/api/diet/templates/:id/revisions/:revisionId/restore', ctrl.restoreRevision);
  router.delete('/api/diet/templates/:id/revisions/:revisionId', ctrl.deleteRevision);
  router.get('/api/diet/templates/:id', ctrl.getTemplate);
  router.patch('/api/diet/templates/:id', ctrl.updateTemplate);
  router.put('/api/diet/templates/:id', ctrl.updateTemplate);
  router.delete('/api/diet/templates/:id', ctrl.deleteTemplate);
}
