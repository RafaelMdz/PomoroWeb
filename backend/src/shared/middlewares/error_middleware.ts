// Middlewares de Express para rutas inexistentes y errores no controlados
import type { NextFunction, Request, Response } from 'express';
import { buildErrorResponse, classifyError } from '../utils/http_response';

// Se ejecuta cuando ninguna ruta coincidió: responde 404
export const notFoundMiddleware = (_req: Request, res: Response) => {
  res.status(404).json(buildErrorResponse(404, 'Recurso no encontrado'));
};

// Atrapa cualquier error de la aplicación y responde con el código y mensaje correctos
export const errorMiddleware = (err: unknown, _req: Request, res: Response, next: NextFunction) => {
  // Si la respuesta ya se envió, no se puede responder de nuevo: se pasa el error a Express
  if (res.headersSent) {
    return next(err);
  }

  // Registra el error en la consola sin mostrar detalles al cliente
  console.error('Request error occurred');
  const { statusCode, message } = classifyError(err);
  res.status(statusCode).json(buildErrorResponse(statusCode, message));
};
