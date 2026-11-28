// Rutas REST del módulo tasks (se montan bajo /api/tasks y exigen sesión JWT válida)
import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth_middleware';
import taskController from './task_controller';

const taskRouter = Router();

// Todas las rutas de tareas requieren un usuario autenticado
taskRouter.use(authMiddleware);

taskRouter.get('/', taskController.list);
taskRouter.post('/', taskController.create);
taskRouter.patch('/:id', taskController.update);
taskRouter.patch('/:id/complete', taskController.setCompleted);
taskRouter.patch('/:id/pomodoro', taskController.addPomodoro);
taskRouter.patch('/:id/softDelete', taskController.remove);

export default taskRouter;
