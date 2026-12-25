import type { ProfileController } from '../controllers/profileController.js';
import type { Router } from '../http/router.js';

/**
 * Registra as rotas de perfil corporal, cálculo energético (Mifflin-St Jeor)
 * e monitoramento diário de peso (com importação em lote).
 */
export function registerProfileRoutes(router: Router, ctrl: ProfileController): void {
  router.get('/api/profile', ctrl.getProfile);
  router.put('/api/profile', ctrl.updateProfile);
  router.patch('/api/profile', ctrl.updateProfile);

  router.get('/api/profile/weights', ctrl.listWeightLogs);
  router.post('/api/profile/weights', ctrl.createWeightLog);
  router.post('/api/profile/weights/import', ctrl.importWeightLogs);
  router.patch('/api/profile/weights/:id', ctrl.updateWeightLog);
  router.put('/api/profile/weights/:id', ctrl.updateWeightLog);
  router.delete('/api/profile/weights/:id', ctrl.deleteWeightLog);
}
