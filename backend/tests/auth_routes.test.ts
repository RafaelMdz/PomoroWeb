// Pruebas de los endpoints del módulo auth (validaciones y conexión con el servicio)
import { after, afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { authService, AuthError } from '../src/modules/auth';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Guarda los métodos reales del servicio para restaurarlos después de cada prueba
const originalAuthService = { ...authService };

afterEach(() => {
  Object.assign(authService, originalAuthService);
});

after(async () => {
  await Promise.all(
    openServers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))
  );
});

// Levanta la aplicación en un puerto libre y devuelve su dirección
const startTestServer = async (): Promise<string> => {
  const server = createApp(async () => true).listen(0);
  openServers.push(server);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return `http://localhost:${port}`;
};

// Construye un token válido para las rutas protegidas
const buildValidToken = (userId = 42): string =>
  jwt.sign({ userId, email: 'ana@correo.com', username: 'ana_dev' }, env.jwt.secret, {
    expiresIn: '1h',
  });

// Usuario de ejemplo devuelto por el servicio cuando se simula una sesión exitosa
const buildFakeUser = () => ({
  id: 5,
  email: 'ana@correo.com',
  username: 'ana_dev',
  createdAt: new Date('2026-11-27T00:00:00.000Z'),
  updatedAt: new Date('2026-11-27T00:00:00.000Z'),
});

describe('POST /api/auth/register', () => {
  test('rechaza un correo inválido con 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sin-arroba', username: 'ana_dev', password: 'password123' }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      statusCode: 400,
      error: true,
      message: 'El correo electrónico no es válido',
    });
  });

  test('rechaza una contraseña corta con 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@correo.com', username: 'ana_dev', password: 'corta' }),
    });

    assert.equal(response.status, 400);
  });

  test('responde 201 con usuario y token cuando el registro es válido', async () => {
    authService.register = async () => ({ user: buildFakeUser(), token: 'token-de-prueba' });
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ana@correo.com',
        username: 'ana_dev',
        password: 'password123',
      }),
    });

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        user: {
          id: 5,
          email: 'ana@correo.com',
          username: 'ana_dev',
          createdAt: '2026-11-27T00:00:00.000Z',
          updatedAt: '2026-11-27T00:00:00.000Z',
        },
        token: 'token-de-prueba',
      },
    });
  });

  test('responde 409 cuando el correo o el usuario ya existen', async () => {
    authService.register = async () => {
      throw new AuthError(409, 'El correo o el nombre de usuario ya está registrado');
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ana@correo.com',
        username: 'ana_dev',
        password: 'password123',
      }),
    });

    assert.equal(response.status, 409);
  });
});

describe('POST /api/auth/login', () => {
  test('rechaza credenciales vacías con 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '', password: '' }),
    });

    assert.equal(response.status, 400);
  });

  test('responde 200 con usuario y token cuando las credenciales son válidas', async () => {
    authService.login = async () => ({ user: buildFakeUser(), token: 'token-de-prueba' });
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'ana_dev', password: 'password123' }),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        user: {
          id: 5,
          email: 'ana@correo.com',
          username: 'ana_dev',
          createdAt: '2026-11-27T00:00:00.000Z',
          updatedAt: '2026-11-27T00:00:00.000Z',
        },
        token: 'token-de-prueba',
      },
    });
  });
});

describe('POST /api/auth/logout', () => {
  test('responde 401 sin token', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });

    assert.equal(response.status, 401);
  });

  test('responde 200 y confirma el cierre de sesión con token válido', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${buildValidToken()}` },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', message: 'Sesión cerrada' });
  });
});

describe('DELETE /api/auth/account', () => {
  test('responde 401 sin token', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/account`, { method: 'DELETE' });

    assert.equal(response.status, 401);
  });

  test('elimina la cuenta del usuario del token y responde 200', async () => {
    let deletedUserId = 0;
    authService.deleteAccount = async (userId) => {
      deletedUserId = userId;
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/auth/account`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${buildValidToken(42)}` },
    });

    assert.equal(response.status, 200);
    assert.equal(deletedUserId, 42);
    assert.deepEqual(await response.json(), { status: 'ok', message: 'Cuenta eliminada' });
  });
});
