// Rutas REST del módulo projects (se montan bajo /api/projects y exigen sesión JWT válida)
import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth_middleware';
import projectController from './project_controller';

const projectRouter = Router();

// Todas las rutas de proyectos requieren un usuario autenticado
projectRouter.use(authMiddleware);

projectRouter.get('/', projectController.list);
projectRouter.post('/', projectController.create);
projectRouter.patch('/:id', projectController.update);
projectRouter.delete('/:id', projectController.archive);

export default projectRouter;
