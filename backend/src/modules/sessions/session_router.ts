// Rutas REST del módulo sessions (se montan bajo /api/sessions y exigen sesión JWT válida)
import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth_middleware';
import sessionController from './session_controller';

const sessionRouter = Router();

// Todas las rutas de sesiones requieren un usuario autenticado
sessionRouter.use(authMiddleware);

sessionRouter.get('/state', sessionController.state);
sessionRouter.post('/', sessionController.start);
sessionRouter.patch('/:id/pause', sessionController.pause);
sessionRouter.patch('/:id/resume', sessionController.resume);
sessionRouter.patch('/:id/complete', sessionController.complete);
sessionRouter.patch('/:id/skip', sessionController.skip);
sessionRouter.patch('/:id/cancel', sessionController.cancel);

export default sessionRouter;
