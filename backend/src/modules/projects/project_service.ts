// Reglas de negocio y validación de proyectos por usuario
import projectRepository from './project_repository';
import {
  CreateProjectInput,
  Project,
  ProjectError,
  UpdateProjectInput,
} from './project_types';

// Límite del nombre para mantener el proyecto legible en la interfaz
const MAX_PROJECT_NAME_LENGTH = 60;

// Código de PostgreSQL cuando se viola un índice único
const POSTGRES_UNIQUE_VIOLATION = '23505';

// Revisa que el id del usuario sea un entero positivo
const assertValidUserId = (userId: number): void => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new ProjectError(400, 'Identificador de usuario inválido');
  }
};

// Revisa que el id del proyecto sea un entero positivo
const assertValidId = (id: number): void => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new ProjectError(400, 'Identificador de proyecto inválido');
  }
};

// Revisa que el nombre no esté vacío y devuelve el nombre sin espacios sobrantes
const cleanName = (name: unknown): string => {
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new ProjectError(400, 'El nombre del proyecto es obligatorio');
  }
  const trimmed = name.trim();
  if (trimmed.length > MAX_PROJECT_NAME_LENGTH) {
    throw new ProjectError(
      400,
      `El nombre del proyecto no puede superar los ${MAX_PROJECT_NAME_LENGTH} caracteres`
    );
  }
  return trimmed;
};

// Detecta si el error viene de un nombre de proyecto duplicado
const isUniqueViolation = (error: unknown): boolean =>
  (error as { code?: string })?.code === POSTGRES_UNIQUE_VIOLATION;

// Traduce el duplicado a un error de negocio con mensaje claro
const translateUniqueViolation = (error: unknown): never => {
  if (isUniqueViolation(error)) {
    throw new ProjectError(409, 'Ya existe un proyecto con ese nombre');
  }
  throw error;
};

const projectService = {
  // Devuelve todos los proyectos activos del usuario
  list: async (userId: number): Promise<Project[]> => {
    assertValidUserId(userId);
    return projectRepository.findAll(userId);
  },

  // Busca un proyecto activo del usuario y lanza 404 si no existe
  getById: async (userId: number, id: number): Promise<Project> => {
    assertValidUserId(userId);
    assertValidId(id);
    const project = await projectRepository.findById(userId, id);
    if (!project) {
      throw new ProjectError(404, 'Proyecto no encontrado');
    }
    return project;
  },

  // Crea un proyecto del usuario validando el nombre
  create: async (userId: number, input: CreateProjectInput): Promise<Project> => {
    assertValidUserId(userId);
    const name = cleanName(input?.name);

    try {
      return await projectRepository.create(userId, name);
    } catch (error) {
      return translateUniqueViolation(error);
    }
  },

  // Renombra un proyecto activo del usuario
  update: async (userId: number, id: number, input: UpdateProjectInput): Promise<Project> => {
    assertValidUserId(userId);
    assertValidId(id);
    const name = cleanName(input?.name);

    try {
      const project = await projectRepository.update(userId, id, name);
      if (!project) {
        throw new ProjectError(404, 'Proyecto no encontrado');
      }
      return project;
    } catch (error) {
      return translateUniqueViolation(error);
    }
  },

  // Archiva un proyecto del usuario y desasigna sus tareas activas
  archive: async (userId: number, id: number): Promise<void> => {
    assertValidUserId(userId);
    assertValidId(id);
    const archived = await projectRepository.archive(userId, id);
    if (!archived) {
      throw new ProjectError(404, 'Proyecto no encontrado');
    }
  },
};

export default projectService;
