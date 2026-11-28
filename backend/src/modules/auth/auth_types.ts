// Tipos y errores del módulo de autenticación
import { AppError } from '../../shared/utils/app_error';

// Datos públicos de un usuario (nunca incluye el hash de la contraseña)
export interface User {
  id: number;
  email: string;
  username: string;
  createdAt: Date;
  updatedAt: Date;
}

// Usuario con su hash de contraseña (solo para verificar el inicio de sesión dentro del módulo)
export interface UserWithPassword extends User {
  passwordHash: string;
}

// Datos necesarios para crear una cuenta nueva
export interface RegisterInput {
  email: string;
  username: string;
  password: string;
}

// Datos necesarios para iniciar sesión (identifier puede ser el correo o el nombre de usuario)
export interface LoginInput {
  identifier: string;
  password: string;
}

// Respuesta de registro o inicio de sesión exitoso
export interface AuthSession {
  user: User;
  token: string;
}

// Contenido guardado dentro del token JWT
export interface AuthTokenPayload {
  userId: number;
  email: string;
  username: string;
}

// Fila tal como la devuelve PostgreSQL para la tabla app_user (uso interno del módulo)
export interface UserRow {
  id: string;
  email: string;
  username: string;
  password_hash?: string;
  created_at: Date;
  updated_at: Date;
}

// Error de negocio de autenticación (credenciales inválidas, cuenta duplicada, etc.)
export class AuthError extends AppError {
  constructor(statusCode: number, message: string) {
    super(statusCode, message);
    this.name = 'AuthError';
  }
}
