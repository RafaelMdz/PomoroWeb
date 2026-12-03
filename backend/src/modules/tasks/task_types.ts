// Tipos y errores del módulo de tareas
import { AppError } from '../../shared/utils/app_error';

// Tarea tal como la usa la aplicación
export interface Task {
  id: number;
  title: string;
  estimatedPomodoros: number;
  completedPomodoros: number;
  isCompleted: boolean;
  project: { id: number; name: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

// Datos necesarios para crear una tarea (los pomodoros estimados son opcionales)
export interface CreateTaskInput {
  title: string;
  estimatedPomodoros?: number;
  projectId?: number | null;
}

// Datos necesarios para editar el nombre, los pomodoros estimados y el proyecto de una tarea
export interface UpdateTaskInput {
  title: string;
  estimatedPomodoros: number;
  projectId?: number | null;
}

// Fila tal como la devuelve PostgreSQL (uso interno del módulo)
export interface TaskRow {
  id: string;
  title: string;
  estimated_pomodoros: number;
  completed_pomodoros: number;
  is_completed: boolean;
  project_id: string | null;
  project_name: string | null;
  created_at: Date;
  updated_at: Date;
}

// Error de negocio de tareas (por ejemplo, nombre vacío o tarea inexistente)
export class TaskError extends AppError {
  constructor(statusCode: number, message: string) {
    super(statusCode, message);
    this.name = 'TaskError';
  }
}
