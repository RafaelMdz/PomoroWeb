// Recibe las peticiones HTTP de autenticación y responde en JSON
import type { Request, Response } from 'express';
import authService from './auth_service';
import type { AuthenticatedRequest } from '../../shared/middlewares/auth_middleware';

const authController = {
  // Crea la cuenta y devuelve el usuario con su token
  register: async (req: Request, res: Response) => {
    const session = await authService.register(req.body ?? {});
    res.status(201).json({ status: 'ok', data: session });
  },

  // Inicia sesión y devuelve el usuario con su token
  login: async (req: Request, res: Response) => {
    const session = await authService.login(req.body ?? {});
    res.status(200).json({ status: 'ok', data: session });
  },

  // Confirma el cierre de sesión; el frontend borra el token de su lado
  logout: async (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', message: 'Sesión cerrada' });
  },

  // Elimina la cuenta del usuario autenticado y todas sus tareas
  deleteAccount: async (req: Request, res: Response) => {
    const { userId } = (req as AuthenticatedRequest).user;
    await authService.deleteAccount(userId);
    res.status(200).json({ status: 'ok', message: 'Cuenta eliminada' });
  },
};

export default authController;
