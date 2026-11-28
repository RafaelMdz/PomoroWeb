// Pruebas del middleware de autenticación JWT
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import express, { Application } from 'express';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import {
  authMiddleware,
  AuthenticatedRequest,
} from '../src/shared/middlewares/auth_middleware';
import { errorMiddleware } from '../src/shared/middlewares/error_middleware';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Crea una app de prueba con una ruta protegida por authMiddleware
const createProtectedTestApp = (): Application => {
  const app = express();
  app.get('/privado', authMiddleware, (req, res) => {
    const { user } = req as AuthenticatedRequest;
    res.status(200).json({ status: 'ok', data: user });
  });
  app.use(errorMiddleware);
  return app;
};

// Levanta la app en un puerto libre y devuelve su dirección
const startTestServer = async (): Promise<string> => {
  const server = createProtectedTestApp().listen(0);
  openServers.push(server);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return `http://localhost:${port}`;
};

after(async () => {
  await Promise.all(
    openServers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))
  );
});

describe('authMiddleware', () => {
  test('responde 401 cuando falta el encabezado Authorization', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/privado`);

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      statusCode: 401,
      error: true,
      message: 'Sesión no válida o expirada',
    });
  });

  test('responde 401 cuando el encabezado no tiene el prefijo Bearer', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/privado`, {
      headers: { Authorization: 'Basic abc123' },
    });

    assert.equal(response.status, 401);
  });

  test('responde 401 cuando el token está mal formado o firmado con otra clave', async () => {
    const baseUrl = await startTestServer();
    const forgedToken = jwt.sign(
      { userId: 1, email: 'ana@correo.com', username: 'ana' },
      'otra_clave_secreta_distinta_de_32_caracteres'
    );

    const response = await fetch(`${baseUrl}/privado`, {
      headers: { Authorization: `Bearer ${forgedToken}` },
    });

    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      statusCode: 401,
      error: true,
      message: 'Sesión no válida o expirada',
    });
  });

  test('responde 401 cuando el token ya expiró', async () => {
    const baseUrl = await startTestServer();
    const expiredToken = jwt.sign(
      { userId: 1, email: 'ana@correo.com', username: 'ana' },
      env.jwt.secret,
      { expiresIn: -10 }
    );

    const response = await fetch(`${baseUrl}/privado`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });

    assert.equal(response.status, 401);
  });

  test('responde 401 cuando el contenido del token no incluye un userId válido', async () => {
    const baseUrl = await startTestServer();
    const incompleteToken = jwt.sign({ userId: 0, email: 'ana@correo.com' }, env.jwt.secret);

    const response = await fetch(`${baseUrl}/privado`, {
      headers: { Authorization: `Bearer ${incompleteToken}` },
    });

    assert.equal(response.status, 401);
  });

  test('adjunta req.user y deja pasar la petición cuando el token es válido', async () => {
    const baseUrl = await startTestServer();
    const validToken = jwt.sign(
      { userId: 42, email: 'ana@correo.com', username: 'ana_dev' },
      env.jwt.secret,
      { expiresIn: '1h' }
    );

    const response = await fetch(`${baseUrl}/privado`, {
      headers: { Authorization: `Bearer ${validToken}` },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        userId: 42,
        email: 'ana@correo.com',
        username: 'ana_dev',
      },
    });
  });
});
