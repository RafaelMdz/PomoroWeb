// Interfaz pública del módulo tasks: lo único que otros módulos pueden importar
export { default as taskService } from './task_service';
export { default as taskRouter } from './task_router';
export { TaskError } from './task_types';
export type { Task, CreateTaskInput, UpdateTaskInput } from './task_types';
