// Reglas de negocio y validación de cuentas de usuario
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import authRepository from './auth_repository';
import {
  AuthError,
  AuthSession,
  AuthTokenPayload,
  LoginInput,
  RegisterInput,
  User,
} from './auth_types';

// Coste de bcrypt: seguro y rápido para no bloquear el servidor bajo carga
const BCRYPT_SALT_ROUNDS = 10;

// Límites de longitud para validar entradas
const MIN_USERNAME_LENGTH = 3;
const MAX_USERNAME_LENGTH = 30;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

// Código de PostgreSQL cuando se viola un índice único (correo o usuario ya registrado)
const POSTGRES_UNIQUE_VIOLATION = '23505';

// Expresión simple para validar que el correo tenga texto@dominio.extension sin espacios
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Revisa que el id de usuario sea un entero positivo
const assertValidUserId = (userId: number): void => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AuthError(400, 'Identificador de usuario inválido');
  }
};

// Limpia el correo, lo pasa a minúsculas y verifica su formato
const cleanEmail = (email: unknown): string => {
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    throw new AuthError(400, 'El correo electrónico no es válido');
  }
  return email.trim().toLowerCase();
};

// Limpia el nombre de usuario y verifica su longitud
const cleanUsername = (username: unknown): string => {
  if (typeof username !== 'string') {
    throw new AuthError(400, 'El nombre de usuario es obligatorio');
  }
  const trimmed = username.trim();
  if (trimmed.length < MIN_USERNAME_LENGTH || trimmed.length > MAX_USERNAME_LENGTH) {
    throw new AuthError(
      400,
      `El nombre de usuario debe tener entre ${MIN_USERNAME_LENGTH} y ${MAX_USERNAME_LENGTH} caracteres`
    );
  }
  return trimmed;
};

// Verifica que la contraseña tenga una longitud segura para bcrypt
const validatePassword = (password: unknown): string => {
  if (
    typeof password !== 'string' ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new AuthError(
      400,
      `La contraseña debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres`
    );
  }
  return password;
};

// Firma un token JWT con los datos básicos del usuario
const signUserToken = (user: User): string => {
  const payload: AuthTokenPayload = {
    userId: user.id,
    email: user.email,
    username: user.username,
  };
  const options: SignOptions = {
    expiresIn: env.jwt.expiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.jwt.secret, options);
};

const authService = {
  // Crea una cuenta nueva, guarda la contraseña con hash y devuelve la sesión con su token
  register: async (input: RegisterInput): Promise<AuthSession> => {
    const email = cleanEmail(input.email);
    const username = cleanUsername(input.username);
    const password = validatePassword(input.password);

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    try {
      const user = await authRepository.createUser(email, username, passwordHash);
      return { user, token: signUserToken(user) };
    } catch (error) {
      if ((error as { code?: string })?.code === POSTGRES_UNIQUE_VIOLATION) {
        throw new AuthError(409, 'El correo o el nombre de usuario ya está registrado');
      }
      throw error;
    }
  },

  // Verifica las credenciales por correo o nombre de usuario y devuelve la sesión con su token
  login: async (input: LoginInput): Promise<AuthSession> => {
    const identifier = typeof input.identifier === 'string' ? input.identifier.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!identifier || !password) {
      throw new AuthError(400, 'Debes ingresar tu usuario o correo y tu contraseña');
    }

    const foundUser = await authRepository.findActiveByIdentifier(identifier);
    if (!foundUser) {
      throw new AuthError(401, 'Credenciales incorrectas');
    }

    const isPasswordValid = await bcrypt.compare(password, foundUser.passwordHash);
    if (!isPasswordValid) {
      throw new AuthError(401, 'Credenciales incorrectas');
    }

    const user: User = {
      id: foundUser.id,
      email: foundUser.email,
      username: foundUser.username,
      createdAt: foundUser.createdAt,
      updatedAt: foundUser.updatedAt,
    };

    return { user, token: signUserToken(user) };
  },

  // Elimina de forma lógica la cuenta del usuario y sus tareas asociadas
  deleteAccount: async (userId: number): Promise<void> => {
    assertValidUserId(userId);
    const deleted = await authRepository.softDeleteAccount(userId);
    if (!deleted) {
      throw new AuthError(404, 'Cuenta no encontrada');
    }
  },
};

export default authService;
