// Pruebas de los endpoints de tareas con datos inválidos (no necesitan base de datos)
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { createApp } from '../src/app';
import { AppError } from '../src/shared/utils/app_error';
import { classifyError } from '../src/shared/utils/http_response';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Levanta la aplicación en un puerto libre y devuelve su dirección
const startTestServer = async (): Promise<string> => {
  const server = createApp(async () => true).listen(0);
  openServers.push(server);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return `http://localhost:${port}`;
};

// Al terminar, cierra los servidores abiertos
after(async () => {
  await Promise.all(
    openServers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))
  );
});

describe('classifyError con AppError', () => {
  test('respeta el código y el mensaje de un AppError', () => {
    assert.deepEqual(classifyError(new AppError(404, 'Tarea no encontrada')), {
      statusCode: 404,
      message: 'Tarea no encontrada',
    });
  });
});

describe('endpoints de tareas con datos inválidos', () => {
  test('POST sin nombre responde 400 con el mensaje de validación', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '   ' }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      statusCode: 400,
      error: true,
      message: 'El nombre de la tarea es obligatorio',
    });
  });

  test('POST sin cuerpo responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`, { method: 'POST' });

    assert.equal(response.status, 400);
  });

  test('PATCH de completado con id que no es número responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/abc/complete`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCompleted: true }),
    });

    assert.equal(response.status, 400);
  });

  test('PATCH de completado con estado que no es booleano responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/1/complete`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCompleted: 'si' }),
    });

    assert.equal(response.status, 400);
  });

  test('PATCH de pomodoro con id cero responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/0/pomodoro`, { method: 'PATCH' });

    assert.equal(response.status, 400);
  });

  test('softDelete con id inválido responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/0/softDelete`, { method: 'PATCH' });

    assert.equal(response.status, 400);
  });
});
