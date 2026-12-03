// Crea la aplicación Express con sus middlewares y rutas
import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env';
import { HEALTH_CHECK_TIMEOUT_MS } from './config/db';
import {
  buildErrorResponse,
  buildHealthSuccessResponse,
  withTimeout,
} from './shared/utils/http_response';
import { errorMiddleware, notFoundMiddleware } from './shared/middlewares/error_middleware';
import { taskRouter } from './modules/tasks';
import { authRouter } from './modules/auth';
import { projectRouter } from './modules/projects';
import { sessionRouter } from './modules/sessions';
import { reportRouter } from './modules/reports';

// Tamaño máximo del cuerpo JSON: evita que una petición enorme consuma memoria
const JSON_BODY_LIMIT = '16kb';

// dbChecker dice si la base de datos responde; healthTimeoutMs es el tiempo máximo de espera
export const createApp = (
  dbChecker: () => Promise<boolean>,
  healthTimeoutMs: number = HEALTH_CHECK_TIMEOUT_MS
): Application => {
  const app = express();

  // Permite peticiones solo desde el frontend configurado
  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Time-Zone'],
    })
  );
  // Convierte el cuerpo de las peticiones de JSON a objetos, con un límite de tamaño
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  // Responde 200 si la base de datos está disponible, o 503 si no lo está o tarda demasiado
  app.get('/api/health', async (_req: Request, res: Response) => {
    const isHealthy = await withTimeout(dbChecker(), healthTimeoutMs).catch(() => false);

    if (isHealthy) {
      res.status(200).json(buildHealthSuccessResponse(new Date()));
      return;
    }
    res.status(503).json(buildErrorResponse(503, 'Servicio no disponible'));
  });

  // Rutas de los módulos de autenticación, tareas, proyectos, sesiones y reportes
  app.use('/api/auth', authRouter);
  app.use('/api/tasks', taskRouter);
  app.use('/api/projects', projectRouter);
  app.use('/api/sessions', sessionRouter);
  app.use('/api/reports', reportRouter);

  // Estos dos deben ir al final: el 404 atrapa rutas inexistentes y el de errores atrapa los fallos
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};
