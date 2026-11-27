// Reglas de negocio y validación de las tareas
import taskRepository from './task_repository';
import { CreateTaskInput, Task, TaskError } from './task_types';

// Revisa que el id sea un número entero positivo
const assertValidId = (id: number): void => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new TaskError(400, 'Identificador de tarea inválido');
  }
};

// Revisa que el nombre no esté vacío y devuelve el nombre sin espacios sobrantes
const cleanTitle = (title: unknown): string => {
  if (typeof title !== 'string' || title.trim().length === 0) {
    throw new TaskError(400, 'El nombre de la tarea es obligatorio');
  }
  return title.trim();
};

// Revisa que los pomodoros estimados sean un entero de al menos 1
const assertValidEstimate = (estimate: unknown): number => {
  if (typeof estimate !== 'number' || !Number.isInteger(estimate) || estimate < 1) {
    throw new TaskError(400, 'Los pomodoros estimados deben ser un número entero de al menos 1');
  }
  return estimate;
};

// Si la tarea no existe (o ya fue borrada) lanza error 404
const ensureTaskFound = (task: Task | null): Task => {
  if (!task) {
    throw new TaskError(404, 'Tarea no encontrada');
  }
  return task;
};

const taskService = {
  // Devuelve todas las tareas activas
  list: async (): Promise<Task[]> => taskRepository.findAll(),

  // Crea una tarea validando el nombre y los pomodoros estimados (por defecto 1)
  create: async (input: CreateTaskInput): Promise<Task> => {
    const title = cleanTitle(input.title);
    const estimatedPomodoros =
      input.estimatedPomodoros === undefined ? 1 : assertValidEstimate(input.estimatedPomodoros);

    return taskRepository.create(title, estimatedPomodoros);
  },

  // Marca o desmarca una tarea como terminada
  setCompleted: async (id: number, isCompleted: unknown): Promise<Task> => {
    assertValidId(id);
    if (typeof isCompleted !== 'boolean') {
      throw new TaskError(400, 'El estado de la tarea debe ser verdadero o falso');
    }
    return ensureTaskFound(await taskRepository.setCompleted(id, isCompleted));
  },

  // Suma un pomodoro completado a la tarea
  addCompletedPomodoro: async (id: number): Promise<Task> => {
    assertValidId(id);
    return ensureTaskFound(await taskRepository.incrementCompletedPomodoros(id));
  },

  // Borra la tarea de forma lógica
  remove: async (id: number): Promise<void> => {
    assertValidId(id);
    const removed = await taskRepository.softDelete(id);
    if (!removed) {
      throw new TaskError(404, 'Tarea no encontrada');
    }
  },
};

export default taskService;
