import http from 'node:http';
import type { AppConfig } from './config.js';
import { AiController } from './controllers/aiController.js';
import { CalendarController } from './controllers/calendarController.js';
import { DietController } from './controllers/dietController.js';
import { IntegrationController } from './controllers/integrationController.js';
import { ProfileController } from './controllers/profileController.js';
import { WorkoutsController } from './controllers/workoutsController.js';
import { initDatabase, type DatabaseContext } from './db/index.js';
import { HttpError } from './http/errors.js';
import { Router } from './http/router.js';
import { SseHub } from './http/sse.js';
import { sendJson, sendNoContent, serveStaticSpa } from './http/utils.js';
import { CalendarRepository } from './repositories/calendarRepo.js';
import { DietRepository } from './repositories/dietRepo.js';
import { IntegrationRepository } from './repositories/integrationRepo.js';
import { ProfileRepository } from './repositories/profileRepo.js';
import { WorkoutsRepository } from './repositories/workoutsRepo.js';
import { registerAiRoutes } from './routes/aiRoutes.js';
import { registerCalendarRoutes } from './routes/calendarRoutes.js';
import { registerDietRoutes } from './routes/dietRoutes.js';
import { registerIntegrationRoutes } from './routes/integrationRoutes.js';
import { registerProfileRoutes } from './routes/profileRoutes.js';
import { registerWorkoutsRoutes } from './routes/workoutsRoutes.js';
import { AiService } from './services/aiService.js';
import { CalendarService } from './services/calendarService.js';
import { DietService } from './services/dietService.js';
import { IntegrationService } from './services/integrationService.js';
import { ProfileService } from './services/profileService.js';
import { WorkoutsService } from './services/workoutsService.js';

export interface AppInstance {
  server: http.Server;
  dbCtx: DatabaseContext;
  sse: SseHub;
  close: () => Promise<void>;
}

export function createApp(config: AppConfig): AppInstance {
  const dbCtx = initDatabase(config);
  const sse = new SseHub();

  const onWrite = (
    module: 'calendar' | 'workouts' | 'diet' | 'integration',
    source: string
  ): void => {
    dbCtx.backup.maybeBackup();
    sse.broadcast('state-updated', {
      module,
      source,
      updatedAt: new Date().toISOString(),
    });
  };

  // Wire repositories -> services -> controllers
  const calendarRepo = new CalendarRepository(dbCtx.db);
  const workoutsRepo = new WorkoutsRepository(dbCtx.db);
  const dietRepo = new DietRepository(dbCtx.db);
  const integrationRepo = new IntegrationRepository(dbCtx.db);
  const profileRepo = new ProfileRepository(dbCtx.db);

  const calendarService = new CalendarService(calendarRepo);
  const workoutsService = new WorkoutsService(workoutsRepo);
  const dietService = new DietService(dietRepo);
  const profileService = new ProfileService(profileRepo, dietRepo);
  const integrationService = new IntegrationService(
    integrationRepo,
    calendarService,
    workoutsService,
    dietService
  );
  const aiService = new AiService(
    calendarService,
    workoutsService,
    dietService,
    integrationService,
    profileService
  );

  const calendarCtrl = new CalendarController(calendarService, onWrite);
  const workoutsCtrl = new WorkoutsController(workoutsService, onWrite);
  const dietCtrl = new DietController(dietService, onWrite);
  const integrationCtrl = new IntegrationController(integrationService, onWrite);
  const profileCtrl = new ProfileController(profileService, onWrite);
  const aiCtrl = new AiController(aiService, config.aiReadToken);

  const router = new Router();

  router.get('/api/health', ({ res }) => {
    sendJson(res, 200, {
      ok: true,
      service: 'meu-espaco',
      version: '1.0.0',
      port: config.port,
      time: new Date().toISOString(),
    });
  });

  router.get('/api/events', ({ req, res }) => {
    sse.attach(req, res);
  });

  registerCalendarRoutes(router, calendarCtrl);
  registerWorkoutsRoutes(router, workoutsCtrl);
  registerDietRoutes(router, dietCtrl);
  registerIntegrationRoutes(router, integrationCtrl);
  registerProfileRoutes(router, profileCtrl);
  registerAiRoutes(router, aiCtrl);

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

      if (req.method === 'OPTIONS') {
        sendNoContent(res);
        return;
      }

      if (url.pathname.startsWith('/api/')) {
        const matched = await router.dispatch(req, res, url);
        if (!matched) {
          sendJson(res, 404, { error: `Endpoint não encontrado: ${req.method} ${url.pathname}` });
        }
        return;
      }

      serveStaticSpa(res, config.webDistDir, url.pathname);
    } catch (err) {
      if (!res.headersSent) {
        if (err instanceof HttpError) {
          sendJson(res, err.status, { error: err.message, ...(err.details ? { details: err.details } : {}) });
        } else {
          console.error('[server error]', err);
          const message = err instanceof Error ? err.message : 'Erro interno no servidor.';
          sendJson(res, 500, { error: message });
        }
      }
    }
  });

  const close = async (): Promise<void> => {
    sse.closeAll();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dbCtx.db.close();
  };

  return { server, dbCtx, sse, close };
}
