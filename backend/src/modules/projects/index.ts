// Interfaz pública del módulo projects: lo único que otros módulos pueden importar
export { default as projectService } from './project_service';
export { default as projectRouter } from './project_router';
export { ProjectError } from './project_types';
export type { Project, CreateProjectInput, UpdateProjectInput } from './project_types';
