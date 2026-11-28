// Recibe las peticiones HTTP de tareas del usuario autenticado y responde en JSON
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../../shared/middlewares/auth_middleware';
import taskService from './task_service';

// Obtiene el userId adjuntado por authMiddleware
const getUserId = (req: Request): number => (req as AuthenticatedRequest).user.userId;

const taskController = {
  // Responde con la lista de tareas activas del usuario
  list: async (req: Request, res: Response) => {
    const tasks = await taskService.list(getUserId(req));
    res.status(200).json({ status: 'ok', data: tasks });
  },

  // Crea una tarea del usuario con los datos del cuerpo de la petición
  create: async (req: Request, res: Response) => {
    const task = await taskService.create(getUserId(req), req.body ?? {});
    res.status(201).json({ status: 'ok', data: task });
  },

  // Edita el nombre y los pomodoros estimados de una tarea del usuario
  update: async (req: Request, res: Response) => {
    const task = await taskService.update(getUserId(req), Number(req.params.id), req.body ?? {});
    res.status(200).json({ status: 'ok', data: task });
  },

  // Marca o desmarca la tarea del usuario como terminada
  setCompleted: async (req: Request, res: Response) => {
    const task = await taskService.setCompleted(
      getUserId(req),
      Number(req.params.id),
      req.body?.isCompleted
    );
    res.status(200).json({ status: 'ok', data: task });
  },

  // Suma un pomodoro completado a la tarea del usuario
  addPomodoro: async (req: Request, res: Response) => {
    const task = await taskService.addCompletedPomodoro(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', data: task });
  },

  // Borra la tarea del usuario de forma lógica
  remove: async (req: Request, res: Response) => {
    await taskService.remove(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', message: 'Tarea eliminada' });
  },
};

export default taskController;
