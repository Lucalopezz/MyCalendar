import type { IntegrationController } from '../controllers/integrationController.js';
import type { Router } from '../http/router.js';

export function registerIntegrationRoutes(router: Router, ctrl: IntegrationController): void {
  router.get('/api/integration/week', ctrl.getWeekOverview);
  router.post('/api/integration/week/sync-workout-plan', ctrl.syncFromWorkoutPlan);
  router.get('/api/integration/day/:dayKey', ctrl.getDay);
  router.put('/api/integration/day/:dayKey', ctrl.updateDay);
  router.patch('/api/integration/day/:dayKey', ctrl.updateDay);
}
