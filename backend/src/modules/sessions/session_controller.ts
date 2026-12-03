// Recibe las peticiones HTTP de sesiones del usuario autenticado y responde en JSON
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../../shared/middlewares/auth_middleware';
import sessionService from './session_service';

// Obtiene el userId adjuntado por authMiddleware
const getUserId = (req: Request): number => (req as AuthenticatedRequest).user.userId;

// Lee la zona horaria que envía el navegador para agrupar el conteo diario
const getTimeZone = (req: Request): string | undefined => req.get('X-Time-Zone');

const sessionController = {
  // Responde con la sesión activa, la última sesión y el conteo diario
  state: async (req: Request, res: Response) => {
    const state = await sessionService.getState(getUserId(req), getTimeZone(req));
    res.status(200).json({ status: 'ok', data: state });
  },

  // Inicia una sesión nueva
  start: async (req: Request, res: Response) => {
    const session = await sessionService.start(getUserId(req), req.body ?? {});
    res.status(201).json({ status: 'ok', data: session });
  },

  // Pausa una sesión
  pause: async (req: Request, res: Response) => {
    const session = await sessionService.pause(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', data: session });
  },

  // Reanuda una sesión
  resume: async (req: Request, res: Response) => {
    const session = await sessionService.resume(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', data: session });
  },

  // Completa una sesión
  complete: async (req: Request, res: Response) => {
    const session = await sessionService.complete(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', data: session });
  },

  // Salta una sesión
  skip: async (req: Request, res: Response) => {
    const session = await sessionService.skip(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', data: session });
  },

  // Cancela una sesión
  cancel: async (req: Request, res: Response) => {
    const session = await sessionService.cancel(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', data: session });
  },
};

export default sessionController;
