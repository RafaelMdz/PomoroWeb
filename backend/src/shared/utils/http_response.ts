// Funciones puras para construir respuestas JSON y clasificar errores
import { AppError } from './app_error';

// Forma de la respuesta cuando el sistema está disponible
export interface HealthSuccessBody {
  status: 'ok';
  message: string;
  timestamp: string;
}

// Forma de todas las respuestas de error
export interface ErrorBody {
  statusCode: number;
  error: true;
  message: string;
}

// Código HTTP y mensaje para un error
export interface ClassifiedError {
  statusCode: number;
  message: string;
}

// Arma la respuesta de disponibilidad con la fecha recibida
export const buildHealthSuccessResponse = (now: Date): HealthSuccessBody => ({
  status: 'ok',
  message: 'Servicio disponible',
  timestamp: now.toISOString(),
});

// Arma una respuesta de error con solo tres campos, para no filtrar detalles internos
export const buildErrorResponse = (statusCode: number, message: string): ErrorBody => ({
  statusCode,
  error: true,
  message,
});

// Decide el código y mensaje a enviar según el error: JSON mal formado es 400, cuerpo enorme es 413 y cualquier otro es 500
export const classifyError = (err: unknown): ClassifiedError => {
  if (err instanceof AppError) {
    return { statusCode: err.statusCode, message: err.message };
  }
  const errorType = (err as { type?: string })?.type;
  if (errorType === 'entity.parse.failed') {
    return { statusCode: 400, message: 'Formato de solicitud inválido' };
  }
  if (errorType === 'entity.too.large') {
    return { statusCode: 413, message: 'La solicitud es demasiado grande' };
  }
  return { statusCode: 500, message: 'Error interno del servidor' };
};

// Espera una promesa como máximo timeoutMs; si tarda más, la rechaza con error de tiempo agotado
export const withTimeout = <T>(operation: Promise<T>, timeoutMs: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Tiempo agotado')), timeoutMs);
  });

  // Al terminar (con éxito o error) se borra el temporizador para no dejarlo activo
  return Promise.race([operation, timeout]).finally(() => clearTimeout(timer));
};
