// Rutas REST del módulo tasks (se montan bajo /api/tasks)
import { Router } from 'express';
import taskController from './task_controller';

const taskRouter = Router();

taskRouter.get('/', taskController.list);
taskRouter.post('/', taskController.create);
taskRouter.patch('/:id/complete', taskController.setCompleted);
taskRouter.patch('/:id/pomodoro', taskController.addPomodoro);
taskRouter.patch('/:id/softDelete', taskController.remove);

export default taskRouter;
