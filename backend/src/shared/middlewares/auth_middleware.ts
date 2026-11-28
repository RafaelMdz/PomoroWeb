// Middleware que verifica el token JWT en cada petición protegida (en memoria, sin consultar la BD)
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { buildErrorResponse } from '../utils/http_response';

// Prefijo estándar del encabezado Authorization: Bearer <token>
const BEARER_PREFIX = 'Bearer ';

// Mensaje único de error 401 para no revelar por qué falló el token
const UNAUTHORIZED_MESSAGE = 'Sesión no válida o expirada';

// Datos del usuario autenticado extraídos del token JWT
export interface AuthenticatedUser {
  userId: number;
  email: string;
  username: string;
}

// Petición de Express que ya pasó por authMiddleware y lleva los datos del usuario
export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

// Extrae el token después de "Bearer "; devuelve null si el encabezado no existe o no cumple el formato
const extractBearerToken = (authorizationHeader: string | undefined): string | null => {
  if (!authorizationHeader || !authorizationHeader.startsWith(BEARER_PREFIX)) {
    return null;
  }
  const token = authorizationHeader.slice(BEARER_PREFIX.length).trim();
  return token.length > 0 ? token : null;
};

// Revisa que el contenido decodificado del token tenga un userId entero positivo, email y username
const isValidUserPayload = (decoded: unknown): decoded is AuthenticatedUser => {
  if (!decoded || typeof decoded !== 'object') {
    return false;
  }
  const candidate = decoded as Record<string, unknown>;
  return (
    typeof candidate.userId === 'number' &&
    Number.isInteger(candidate.userId) &&
    candidate.userId > 0 &&
    typeof candidate.email === 'string' &&
    candidate.email.length > 0 &&
    typeof candidate.username === 'string' &&
    candidate.username.length > 0
  );
};

// Verifica la firma y vigencia del JWT; si es válido adjunta req.user, si no responde 401
export const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json(buildErrorResponse(401, UNAUTHORIZED_MESSAGE));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (!isValidUserPayload(decoded)) {
      res.status(401).json(buildErrorResponse(401, UNAUTHORIZED_MESSAGE));
      return;
    }

    (req as AuthenticatedRequest).user = {
      userId: decoded.userId,
      email: decoded.email,
      username: decoded.username,
    };
    next();
  } catch {
    res.status(401).json(buildErrorResponse(401, UNAUTHORIZED_MESSAGE));
  }
};
