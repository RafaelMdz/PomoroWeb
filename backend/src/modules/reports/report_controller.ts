// Recibe la petición del reporte y responde en JSON
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../../shared/middlewares/auth_middleware';
import reportService from './report_service';

// Obtiene el userId adjuntado por authMiddleware
const getUserId = (req: Request): number => (req as AuthenticatedRequest).user.userId;

const reportController = {
  // Devuelve el resumen del rango pedido para el usuario autenticado
  summary: async (req: Request, res: Response) => {
    const report = await reportService.getSummary(getUserId(req), {
      range: req.query.range,
      offset: req.query.offset,
      timeZone: req.get('X-Time-Zone'),
    });
    res.status(200).json({ status: 'ok', data: report });
  },
};

export default reportController;
