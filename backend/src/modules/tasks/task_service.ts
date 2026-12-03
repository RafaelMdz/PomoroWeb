// Reglas de negocio y validación de las tareas por usuario
import { projectService } from '../projects';
import taskRepository from './task_repository';
import { CreateTaskInput, Task, TaskError, UpdateTaskInput } from './task_types';

// Revisa que el id de la tarea sea un número entero positivo
const assertValidId = (id: number): void => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new TaskError(400, 'Identificador de tarea inválido');
  }
};

// Revisa que el id del usuario sea un número entero positivo
const assertValidUserId = (userId: number): void => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new TaskError(400, 'Identificador de usuario inválido');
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

// Valida el proyecto opcional: undefined = no cambiar, null = quitar, número = asignar
const cleanProjectId = (projectId: unknown): number | null | undefined => {
  if (projectId === undefined) {
    return undefined;
  }
  if (projectId === null) {
    return null;
  }
  if (typeof projectId !== 'number' || !Number.isInteger(projectId) || projectId <= 0) {
    throw new TaskError(400, 'El proyecto seleccionado no es válido');
  }
  return projectId;
};

// Si la tarea no existe (o pertenece a otro usuario o fue borrada) lanza error 404
const ensureTaskFound = (task: Task | null): Task => {
  if (!task) {
    throw new TaskError(404, 'Tarea no encontrada');
  }
  return task;
};

const taskService = {
  // Devuelve todas las tareas activas del usuario
  list: async (userId: number): Promise<Task[]> => {
    assertValidUserId(userId);
    return taskRepository.findAll(userId);
  },

  // Crea una tarea del usuario validando nombre, pomodoros y proyecto opcional
  create: async (userId: number, input: CreateTaskInput): Promise<Task> => {
    assertValidUserId(userId);
    const title = cleanTitle(input?.title);
    const estimatedPomodoros =
      input?.estimatedPomodoros === undefined ? 1 : assertValidEstimate(input.estimatedPomodoros);
    const projectId = cleanProjectId(input?.projectId) ?? null;

    if (projectId !== null) {
      await projectService.getById(userId, projectId);
    }

    return taskRepository.create(userId, title, estimatedPomodoros, projectId);
  },

  // Modifica el nombre, los pomodoros estimados y el proyecto de una tarea activa del usuario
  update: async (userId: number, id: number, input: UpdateTaskInput): Promise<Task> => {
    assertValidUserId(userId);
    assertValidId(id);
    const title = cleanTitle(input?.title);
    const estimatedPomodoros = assertValidEstimate(input?.estimatedPomodoros);
    const projectId = cleanProjectId(input?.projectId);
    const hasProjectId = input?.projectId !== undefined;

    if (projectId !== undefined && projectId !== null) {
      await projectService.getById(userId, projectId);
    }

    return ensureTaskFound(
      await taskRepository.update(
        userId,
        id,
        title,
        estimatedPomodoros,
        projectId ?? null,
        hasProjectId
      )
    );
  },

  // Marca o desmarca una tarea del usuario como terminada
  setCompleted: async (userId: number, id: number, isCompleted: unknown): Promise<Task> => {
    assertValidUserId(userId);
    assertValidId(id);
    if (typeof isCompleted !== 'boolean') {
      throw new TaskError(400, 'El estado de la tarea debe ser verdadero o falso');
    }
    return ensureTaskFound(await taskRepository.setCompleted(userId, id, isCompleted));
  },

  // Suma un pomodoro completado a una tarea del usuario
  addCompletedPomodoro: async (userId: number, id: number): Promise<Task> => {
    assertValidUserId(userId);
    assertValidId(id);
    return ensureTaskFound(await taskRepository.incrementCompletedPomodoros(userId, id));
  },

  // Borra de forma lógica una tarea del usuario
  remove: async (userId: number, id: number): Promise<void> => {
    assertValidUserId(userId);
    assertValidId(id);
    const removed = await taskRepository.softDelete(userId, id);
    if (!removed) {
      throw new TaskError(404, 'Tarea no encontrada');
    }
  },
};

export default taskService;
