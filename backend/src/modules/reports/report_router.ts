// Rutas REST del módulo reports (se montan bajo /api/reports y exigen sesión JWT válida)
import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth_middleware';
import reportController from './report_controller';

const reportRouter = Router();

// Todas las rutas de reportes requieren un usuario autenticado
reportRouter.use(authMiddleware);

reportRouter.get('/summary', reportController.summary);

export default reportRouter;
