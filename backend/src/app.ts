import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env';

const app: Application = express();

// Middlewares globales
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
  })
);
app.use(express.json());

// Ruta base de verificación (Healthcheck)
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    message: 'API Pomodoro funcionando correctamente',
    timestamp: new Date().toISOString(),
  });
});

// Aquí se registrarán las rutas de los módulos en las siguientes etapas

export default app;
