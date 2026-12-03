// Recibe las peticiones HTTP de proyectos del usuario autenticado y responde en JSON
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../../shared/middlewares/auth_middleware';
import projectService from './project_service';

// Obtiene el userId adjuntado por authMiddleware
const getUserId = (req: Request): number => (req as AuthenticatedRequest).user.userId;

const projectController = {
  // Responde con la lista de proyectos activos del usuario
  list: async (req: Request, res: Response) => {
    const projects = await projectService.list(getUserId(req));
    res.status(200).json({ status: 'ok', data: projects });
  },

  // Crea un proyecto del usuario con los datos del cuerpo de la petición
  create: async (req: Request, res: Response) => {
    const project = await projectService.create(getUserId(req), req.body ?? {});
    res.status(201).json({ status: 'ok', data: project });
  },

  // Renombra un proyecto del usuario
  update: async (req: Request, res: Response) => {
    const project = await projectService.update(
      getUserId(req),
      Number(req.params.id),
      req.body ?? {}
    );
    res.status(200).json({ status: 'ok', data: project });
  },

  // Archiva un proyecto del usuario
  archive: async (req: Request, res: Response) => {
    await projectService.archive(getUserId(req), Number(req.params.id));
    res.status(200).json({ status: 'ok', message: 'Proyecto archivado' });
  },
};

export default projectController;
