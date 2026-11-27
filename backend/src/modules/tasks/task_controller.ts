// Recibe las peticiones HTTP de tareas y responde en JSON
import type { Request, Response } from 'express';
import taskService from './task_service';

const taskController = {
  // Responde con la lista de tareas activas
  list: async (_req: Request, res: Response) => {
    const tasks = await taskService.list();
    res.status(200).json({ status: 'ok', data: tasks });
  },

  // Crea una tarea con los datos del cuerpo de la petición
  create: async (req: Request, res: Response) => {
    const task = await taskService.create(req.body ?? {});
    res.status(201).json({ status: 'ok', data: task });
  },

  // Marca o desmarca la tarea como terminada
  setCompleted: async (req: Request, res: Response) => {
    const task = await taskService.setCompleted(Number(req.params.id), req.body?.isCompleted);
    res.status(200).json({ status: 'ok', data: task });
  },

  // Suma un pomodoro completado a la tarea
  addPomodoro: async (req: Request, res: Response) => {
    const task = await taskService.addCompletedPomodoro(Number(req.params.id));
    res.status(200).json({ status: 'ok', data: task });
  },

  // Borra la tarea de forma lógica
  remove: async (req: Request, res: Response) => {
    await taskService.remove(Number(req.params.id));
    res.status(200).json({ status: 'ok', message: 'Tarea eliminada' });
  },
};

export default taskController;
