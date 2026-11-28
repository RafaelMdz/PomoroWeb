// Interfaz pública del módulo auth: lo único que otros módulos pueden importar
export { default as authService } from './auth_service';
export { default as authRouter } from './auth_router';
export { AuthError } from './auth_types';
export type {
  User,
  RegisterInput,
  LoginInput,
  AuthSession,
  AuthTokenPayload,
} from './auth_types';
