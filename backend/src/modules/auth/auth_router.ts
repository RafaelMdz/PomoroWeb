// Rutas REST del módulo auth (se montan bajo /api/auth)
import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth_middleware';
import authController from './auth_controller';

const authRouter = Router();

// Rutas públicas: crear cuenta e iniciar sesión
authRouter.post('/register', authController.register);
authRouter.post('/login', authController.login);

// Rutas protegidas: requieren un token JWT válido
authRouter.post('/logout', authMiddleware, authController.logout);
authRouter.delete('/account', authMiddleware, authController.deleteAccount);

export default authRouter;
