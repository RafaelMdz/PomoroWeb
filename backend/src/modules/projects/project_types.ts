// Tipos y errores del módulo de proyectos
import { AppError } from '../../shared/utils/app_error';

// Proyecto tal como lo usa la aplicación
export interface Project {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

// Datos necesarios para crear un proyecto
export interface CreateProjectInput {
  name: string;
}

// Datos necesarios para renombrar un proyecto
export interface UpdateProjectInput {
  name: string;
}

// Fila tal como la devuelve PostgreSQL (uso interno del módulo)
export interface ProjectRow {
  id: string;
  name: string;
  created_at: Date;
  updated_at: Date;
}

// Error de negocio de proyectos (por ejemplo, nombre vacío o proyecto inexistente)
export class ProjectError extends AppError {
  constructor(statusCode: number, message: string) {
    super(statusCode, message);
    this.name = 'ProjectError';
  }
}
