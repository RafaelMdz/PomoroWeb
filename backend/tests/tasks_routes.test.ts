// Pruebas de los endpoints de tareas: protección JWT, validaciones, edición y límite JSON
import { after, afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { taskService, Task } from '../src/modules/tasks';
import { ProjectError } from '../src/modules/projects';
import { AppError } from '../src/shared/utils/app_error';
import { classifyError } from '../src/shared/utils/http_response';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Guarda los métodos reales del servicio para restaurarlos después de cada prueba
const originalTaskService = { ...taskService };

afterEach(() => {
  Object.assign(taskService, originalTaskService);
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

// Construye los encabezados con un token JWT válido para el userId indicado
const buildAuthHeaders = (userId = 1, includeJson = false): Record<string, string> => {
  const token = jwt.sign(
    { userId, email: 'ana@correo.com', username: 'ana_dev' },
    env.jwt.secret,
    { expiresIn: '1h' }
  );
  return {
    Authorization: `Bearer ${token}`,
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
  };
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

describe('protección JWT en /api/tasks', () => {
  test('GET /api/tasks sin token responde 401', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`);

    assert.equal(response.status, 401);
  });

  test('PATCH /api/tasks/:id sin token responde 401', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Nuevo', estimatedPomodoros: 2 }),
    });

    assert.equal(response.status, 401);
  });
});

describe('edición de tarea PATCH /api/tasks/:id', () => {
  test('responde 400 si el nombre o los pomodoros estimados son inválidos', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/5`, {
      method: 'PATCH',
      headers: buildAuthHeaders(10, true),
      body: JSON.stringify({ title: 'Valido', estimatedPomodoros: 0 }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      statusCode: 400,
      error: true,
      message: 'Los pomodoros estimados deben ser un número entero de al menos 1',
    });
  });

  test('edita la tarea del usuario autenticado y responde 200', async () => {
    let receivedUserId = 0;
    let receivedTaskId = 0;
    const fakeUpdatedTask: Task = {
      id: 12,
      title: 'Tarea editada',
      estimatedPomodoros: 5,
      completedPomodoros: 2,
      isCompleted: false,
      project: null,
      createdAt: new Date('2026-11-27T00:00:00.000Z'),
      updatedAt: new Date('2026-11-27T01:00:00.000Z'),
    };
    taskService.update = async (userId, id) => {
      receivedUserId = userId;
      receivedTaskId = id;
      return fakeUpdatedTask;
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/12`, {
      method: 'PATCH',
      headers: buildAuthHeaders(33, true),
      body: JSON.stringify({ title: 'Tarea editada', estimatedPomodoros: 5 }),
    });

    assert.equal(response.status, 200);
    assert.equal(receivedUserId, 33);
    assert.equal(receivedTaskId, 12);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        id: 12,
        title: 'Tarea editada',
        estimatedPomodoros: 5,
        completedPomodoros: 2,
        isCompleted: false,
        project: null,
        createdAt: '2026-11-27T00:00:00.000Z',
        updatedAt: '2026-11-27T01:00:00.000Z',
      },
    });
  });
});

describe('creación de tarea con proyecto', () => {
  test('POST /api/tasks envía el projectId y devuelve la tarea con su proyecto', async () => {
    let receivedUserId = 0;
    let receivedProjectId: unknown;
    const fakeCreatedTask: Task = {
      id: 20,
      title: 'Leer',
      estimatedPomodoros: 2,
      completedPomodoros: 0,
      isCompleted: false,
      project: { id: 3, name: 'Trabajo' },
      createdAt: new Date('2026-12-02T00:00:00.000Z'),
      updatedAt: new Date('2026-12-02T00:00:00.000Z'),
    };
    taskService.create = async (userId, input) => {
      receivedUserId = userId;
      receivedProjectId = input.projectId;
      return fakeCreatedTask;
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: buildAuthHeaders(31, true),
      body: JSON.stringify({ title: 'Leer', estimatedPomodoros: 2, projectId: 3 }),
    });

    assert.equal(response.status, 201);
    assert.equal(receivedUserId, 31);
    assert.equal(receivedProjectId, 3);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        id: 20,
        title: 'Leer',
        estimatedPomodoros: 2,
        completedPomodoros: 0,
        isCompleted: false,
        project: { id: 3, name: 'Trabajo' },
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
    });
  });

  test('POST /api/tasks con un proyecto ajeno responde 404', async () => {
    taskService.create = async () => {
      throw new ProjectError(404, 'Proyecto no encontrado');
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ title: 'Leer', projectId: 99 }),
    });

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      statusCode: 404,
      error: true,
      message: 'Proyecto no encontrado',
    });
  });
});

describe('endpoints de tareas con datos inválidos', () => {
  test('POST sin nombre responde 400 con el mensaje de validación', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: buildAuthHeaders(1, true),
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

    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: buildAuthHeaders(1),
    });

    assert.equal(response.status, 400);
  });

  test('PATCH de completado con id que no es número responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/abc/complete`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ isCompleted: true }),
    });

    assert.equal(response.status, 400);
  });

  test('PATCH de completado con estado que no es booleano responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/1/complete`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ isCompleted: 'si' }),
    });

    assert.equal(response.status, 400);
  });

  test('PATCH de pomodoro con id cero responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/0/pomodoro`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1),
    });

    assert.equal(response.status, 400);
  });

  test('softDelete con id inválido responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks/0/softDelete`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1),
    });

    assert.equal(response.status, 400);
  });
});

// Prueba del límite de tamaño del cuerpo JSON configurado en la aplicación
describe('límite del cuerpo JSON', () => {
  test('un cuerpo mayor a 16kb responde 413', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ title: 'a'.repeat(17 * 1024) }),
    });

    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), {
      statusCode: 413,
      error: true,
      message: 'La solicitud es demasiado grande',
    });
  });
});
