import type { WorkoutsController } from '../controllers/workoutsController.js';
import type { Router } from '../http/router.js';

export function registerWorkoutsRoutes(router: Router, ctrl: WorkoutsController): void {
  router.get('/api/workouts/muscles', ctrl.listMuscleGroups);
  router.put('/api/workouts/muscles/targets', ctrl.updateMuscleTargets);

  router.get('/api/workouts/exercises', ctrl.listExercises);
  router.post('/api/workouts/exercises', ctrl.createExercise);
  router.patch('/api/workouts/exercises/:id', ctrl.updateExercise);
  router.put('/api/workouts/exercises/:id', ctrl.updateExercise);
  router.delete('/api/workouts/exercises/:id', ctrl.deleteExercise);

  router.get('/api/workouts/folders', ctrl.listFolders);
  router.post('/api/workouts/folders', ctrl.createFolder);
  router.patch('/api/workouts/folders/:id', ctrl.updateFolder);
  router.put('/api/workouts/folders/:id', ctrl.updateFolder);
  router.delete('/api/workouts/folders/:id', ctrl.deleteFolder);

  router.get('/api/workouts/plans', ctrl.listPlans);
  router.post('/api/workouts/plans', ctrl.createPlan);
  router.get('/api/workouts/plans/:id/volume', ctrl.getPlanVolume);
  router.post('/api/workouts/plans/:id/duplicate', ctrl.duplicatePlan);
  router.post('/api/workouts/plans/:planId/sessions', ctrl.createSession);
  router.post('/api/workouts/plans/:planId/layers', ctrl.createLayer);
  router.get('/api/workouts/plans/:id', ctrl.getPlan);
  router.patch('/api/workouts/plans/:id', ctrl.updatePlan);
  router.put('/api/workouts/plans/:id', ctrl.updatePlan);
  router.delete('/api/workouts/plans/:id', ctrl.deletePlan);

  router.patch('/api/workouts/sessions/:sessionId', ctrl.updateSession);
  router.put('/api/workouts/sessions/:sessionId', ctrl.updateSession);
  router.delete('/api/workouts/sessions/:sessionId', ctrl.deleteSession);

  router.patch('/api/workouts/layers/:layerId', ctrl.updateLayer);
  router.put('/api/workouts/layers/:layerId', ctrl.updateLayer);
  router.delete('/api/workouts/layers/:layerId', ctrl.deleteLayer);
}
