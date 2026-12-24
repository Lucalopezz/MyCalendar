import type { CalendarController } from '../controllers/calendarController.js';
import type { Router } from '../http/router.js';

export function registerCalendarRoutes(router: Router, ctrl: CalendarController): void {
  router.get('/api/state', ctrl.getState);
  router.put('/api/state', ctrl.putState);
  router.get('/api/export/summary', ctrl.exportSummary);

  router.put('/api/settings', ctrl.updateSettings);
  router.patch('/api/settings', ctrl.updateSettings);

  router.put('/api/week', ctrl.updateWeekPlan);
  router.patch('/api/week', ctrl.updateWeekPlan);

  router.get('/api/routines', ctrl.listRoutines);
  router.post('/api/routines', ctrl.createRoutine);
  router.post('/api/routines/:id/duplicate', ctrl.duplicateRoutine);
  router.post('/api/routines/:id/blocks', ctrl.addBlock);
  router.patch('/api/routines/:id/blocks/:blockId', ctrl.updateBlock);
  router.put('/api/routines/:id/blocks/:blockId', ctrl.updateBlock);
  router.delete('/api/routines/:id/blocks/:blockId', ctrl.deleteBlock);
  router.get('/api/routines/:id', ctrl.getRoutine);
  router.patch('/api/routines/:id', ctrl.updateRoutine);
  router.put('/api/routines/:id', ctrl.updateRoutine);
  router.delete('/api/routines/:id', ctrl.deleteRoutine);

  router.get('/api/tasks', ctrl.listTasks);
  router.post('/api/tasks', ctrl.createTask);
  router.delete('/api/tasks/:id', ctrl.deleteTask);

  router.get('/api/categories', ctrl.listCategories);
  router.post('/api/categories', ctrl.createCategory);
}
