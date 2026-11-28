// Pruebas del servicio de autenticación (validaciones y reglas de negocio, sin base de datos real)
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import authRepository from '../src/modules/auth/auth_repository';
import { authService, AuthError } from '../src/modules/auth';
import type { UserWithPassword } from '../src/modules/auth/auth_types';

// Guarda los métodos reales del repositorio para restaurarlos después de cada prueba
const originalRepository = { ...authRepository };

afterEach(() => {
  Object.assign(authRepository, originalRepository);
});

// Comprueba que el error sea un AuthError con el código HTTP esperado
const isAuthErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof AuthError && error.statusCode === statusCode;

describe('validación de registro (register)', () => {
  test('rechaza un correo sin formato válido con 400', async () => {
    await assert.rejects(
      authService.register({ email: 'correo-invalido', username: 'ana', password: 'password123' }),
      isAuthErrorWithStatus(400)
    );
  });

  test('rechaza un nombre de usuario vacío o muy corto con 400', async () => {
    await assert.rejects(
      authService.register({ email: 'ana@correo.com', username: '  a ', password: 'password123' }),
      isAuthErrorWithStatus(400)
    );
  });

  test('rechaza una contraseña de menos de 8 caracteres con 400', async () => {
    await assert.rejects(
      authService.register({ email: 'ana@correo.com', username: 'ana_1', password: '1234567' }),
      isAuthErrorWithStatus(400)
    );
  });

  test('rechaza un nombre de usuario de más de 30 caracteres con 400', async () => {
    await assert.rejects(
      authService.register({
        email: 'ana@correo.com',
        username: 'a'.repeat(31),
        password: 'password123',
      }),
      isAuthErrorWithStatus(400)
    );
  });

  test('rechaza una contraseña de más de 72 caracteres con 400', async () => {
    await assert.rejects(
      authService.register({
        email: 'ana@correo.com',
        username: 'ana_dev',
        password: 'a'.repeat(73),
      }),
      isAuthErrorWithStatus(400)
    );
  });

  test('normaliza el correo a minúsculas, guarda un hash y devuelve usuario + token válido', async () => {
    let savedEmail = '';
    let savedUsername = '';
    let savedHash = '';

    authRepository.createUser = async (email, username, passwordHash) => {
      savedEmail = email;
      savedUsername = username;
      savedHash = passwordHash;
      return {
        id: 7,
        email,
        username,
        createdAt: new Date('2026-11-27T00:00:00.000Z'),
        updatedAt: new Date('2026-11-27T00:00:00.000Z'),
      };
    };

    const result = await authService.register({
      email: '  Ana@Correo.COM ',
      username: '  ana_dev ',
      password: 'miPasswordSegura',
    });

    assert.equal(savedEmail, 'ana@correo.com');
    assert.equal(savedUsername, 'ana_dev');
    assert.notEqual(savedHash, 'miPasswordSegura');
    assert.equal(await bcrypt.compare('miPasswordSegura', savedHash), true);
    assert.equal(result.user.id, 7);
    assert.equal(result.user.email, 'ana@correo.com');
    assert.equal(result.user.username, 'ana_dev');

    const decoded = jwt.verify(result.token, env.jwt.secret) as {
      userId: number;
      email: string;
      username: string;
    };
    assert.equal(decoded.userId, 7);
    assert.equal(decoded.email, 'ana@correo.com');
    assert.equal(decoded.username, 'ana_dev');
  });

  test('convierte un duplicado de PostgreSQL (23505) en AuthError 409', async () => {
    authRepository.createUser = async () => {
      throw Object.assign(new Error('duplicate key value'), { code: '23505' });
    };

    await assert.rejects(
      authService.register({ email: 'ana@correo.com', username: 'ana_dev', password: 'password123' }),
      isAuthErrorWithStatus(409)
    );
  });
});

describe('inicio de sesión (login)', () => {
  test('rechaza credenciales vacías con 400', async () => {
    await assert.rejects(
      authService.login({ identifier: '   ', password: 'password123' }),
      isAuthErrorWithStatus(400)
    );
    await assert.rejects(
      authService.login({ identifier: 'ana@correo.com', password: '' }),
      isAuthErrorWithStatus(400)
    );
  });

  test('rechaza con 401 si el usuario no existe', async () => {
    authRepository.findActiveByIdentifier = async () => null;

    await assert.rejects(
      authService.login({ identifier: 'nadie@correo.com', password: 'password123' }),
      isAuthErrorWithStatus(401)
    );
  });

  test('rechaza un identificador que no es texto con 400', async () => {
    await assert.rejects(
      authService.login({ identifier: 123456 as unknown as string, password: 'password123' }),
      isAuthErrorWithStatus(400)
    );
  });

  test('rechaza con 401 si la contraseña no coincide', async () => {
    const passwordHash = await bcrypt.hash('passwordCorrecta', 10);
    const activeUser: UserWithPassword = {
      id: 3,
      email: 'ana@correo.com',
      username: 'ana_dev',
      passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    authRepository.findActiveByIdentifier = async () => activeUser;

    await assert.rejects(
      authService.login({ identifier: 'ana_dev', password: 'otraPassword' }),
      isAuthErrorWithStatus(401)
    );
  });

  test('devuelve usuario sin passwordHash y un token JWT válido cuando las credenciales coinciden', async () => {
    const passwordHash = await bcrypt.hash('passwordCorrecta', 10);
    authRepository.findActiveByIdentifier = async () => ({
      id: 3,
      email: 'ana@correo.com',
      username: 'ana_dev',
      passwordHash,
      createdAt: new Date('2026-11-27T00:00:00.000Z'),
      updatedAt: new Date('2026-11-27T00:00:00.000Z'),
    });

    const result = await authService.login({
      identifier: '  ANA_DEV ',
      password: 'passwordCorrecta',
    });

    assert.equal(result.user.id, 3);
    assert.equal(result.user.username, 'ana_dev');
    assert.equal('passwordHash' in result.user, false);
    const decoded = jwt.verify(result.token, env.jwt.secret) as { userId: number };
    assert.equal(decoded.userId, 3);
  });
});

describe('eliminación de cuenta (deleteAccount)', () => {
  test('rechaza un userId inválido con 400', async () => {
    await assert.rejects(authService.deleteAccount(0), isAuthErrorWithStatus(400));
    await assert.rejects(authService.deleteAccount(-5), isAuthErrorWithStatus(400));
    await assert.rejects(authService.deleteAccount(1.5), isAuthErrorWithStatus(400));
  });

  test('lanza 404 si la cuenta no existe o ya estaba eliminada', async () => {
    authRepository.softDeleteAccount = async () => false;

    await assert.rejects(authService.deleteAccount(99), isAuthErrorWithStatus(404));
  });

  test('completa sin error cuando la cuenta activa se desactiva', async () => {
    let deletedUserId = 0;
    authRepository.softDeleteAccount = async (userId) => {
      deletedUserId = userId;
      return true;
    };

    await authService.deleteAccount(12);

    assert.equal(deletedUserId, 12);
  });
});
