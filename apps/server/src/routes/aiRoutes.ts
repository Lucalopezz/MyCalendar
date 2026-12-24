import type { AiController } from '../controllers/aiController.js';
import type { Router } from '../http/router.js';

/**
 * Registra as rotas somente-leitura (GET) pensadas para consulta externa
 * por assistentes de IA (Gemini, ChatGPT, Claude) em JSON e Markdown.
 */
export function registerAiRoutes(router: Router, ctrl: AiController): void {
  router.get('/api/ai', ctrl.getManifest);
  router.get('/api/ai.md', ctrl.getManifest);
  router.get('/api/ai/context', ctrl.getFullContext);
  router.get('/api/ai/context.md', ctrl.getFullContext);
  router.get('/api/ai/workouts', ctrl.getWorkouts);
  router.get('/api/ai/workouts.md', ctrl.getWorkouts);
  router.get('/api/ai/diet', ctrl.getDiet);
  router.get('/api/ai/diet.md', ctrl.getDiet);
  router.get('/api/ai/calendar', ctrl.getCalendar);
  router.get('/api/ai/calendar.md', ctrl.getCalendar);
}
