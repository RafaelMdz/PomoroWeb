// Pruebas de los endpoints de proyectos: protección JWT, validaciones y respuestas
import { after, afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { projectService, Project, ProjectError } from '../src/modules/projects';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Guarda los métodos reales del servicio para restaurarlos después de cada prueba
const originalProjectService = { ...projectService };

afterEach(() => {
  Object.assign(projectService, originalProjectService);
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

// Proyecto de ejemplo para devolver en las pruebas simuladas
const buildFakeProject = (overrides: Partial<Project> = {}): Project => ({
  id: 5,
  name: 'Trabajo',
  createdAt: new Date('2026-12-02T00:00:00.000Z'),
  updatedAt: new Date('2026-12-02T00:00:00.000Z'),
  ...overrides,
});

// Al terminar, cierra los servidores abiertos
after(async () => {
  await Promise.all(
    openServers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))
  );
});

describe('protección JWT en /api/projects', () => {
  test('GET /api/projects sin token responde 401', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects`);

    assert.equal(response.status, 401);
  });

  test('POST /api/projects sin token responde 401', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Trabajo' }),
    });

    assert.equal(response.status, 401);
  });
});

describe('endpoints de proyectos', () => {
  test('GET lista los proyectos del usuario autenticado', async () => {
    let receivedUserId = 0;
    projectService.list = async (userId) => {
      receivedUserId = userId;
      return [buildFakeProject()];
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects`, {
      headers: buildAuthHeaders(21),
    });

    assert.equal(response.status, 200);
    assert.equal(receivedUserId, 21);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: [
        {
          id: 5,
          name: 'Trabajo',
          createdAt: '2026-12-02T00:00:00.000Z',
          updatedAt: '2026-12-02T00:00:00.000Z',
        },
      ],
    });
  });

  test('POST crea un proyecto y responde 201', async () => {
    let receivedUserId = 0;
    let receivedName = '';
    projectService.create = async (userId, input) => {
      receivedUserId = userId;
      receivedName = input.name;
      return buildFakeProject({ name: input.name });
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: buildAuthHeaders(22, true),
      body: JSON.stringify({ name: 'Estudio' }),
    });

    assert.equal(response.status, 201);
    assert.equal(receivedUserId, 22);
    assert.equal(receivedName, 'Estudio');
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        id: 5,
        name: 'Estudio',
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
    });
  });

  test('POST con nombre vacío responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ name: '   ' }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      statusCode: 400,
      error: true,
      message: 'El nombre del proyecto es obligatorio',
    });
  });

  test('PATCH actualiza el proyecto del usuario y responde 200', async () => {
    let receivedUserId = 0;
    let receivedProjectId = 0;
    projectService.update = async (userId, id, input) => {
      receivedUserId = userId;
      receivedProjectId = id;
      return buildFakeProject({ id, name: input.name });
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects/8`, {
      method: 'PATCH',
      headers: buildAuthHeaders(23, true),
      body: JSON.stringify({ name: 'Cliente' }),
    });

    assert.equal(response.status, 200);
    assert.equal(receivedUserId, 23);
    assert.equal(receivedProjectId, 8);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      data: {
        id: 8,
        name: 'Cliente',
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
    });
  });

  test('PATCH con id inválido responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects/abc`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ name: 'Nuevo' }),
    });

    assert.equal(response.status, 400);
  });

  test('DELETE archiva el proyecto y responde 200', async () => {
    let receivedUserId = 0;
    let receivedProjectId = 0;
    projectService.archive = async (userId, id) => {
      receivedUserId = userId;
      receivedProjectId = id;
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects/8`, {
      method: 'DELETE',
      headers: buildAuthHeaders(24),
    });

    assert.equal(response.status, 200);
    assert.equal(receivedUserId, 24);
    assert.equal(receivedProjectId, 8);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      message: 'Proyecto archivado',
    });
  });

  test('DELETE de un proyecto inexistente responde 404', async () => {
    projectService.archive = async () => {
      throw new ProjectError(404, 'Proyecto no encontrado');
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects/8`, {
      method: 'DELETE',
      headers: buildAuthHeaders(1),
    });

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      statusCode: 404,
      error: true,
      message: 'Proyecto no encontrado',
    });
  });

  test('POST con nombre duplicado responde 409', async () => {
    projectService.create = async () => {
      throw new ProjectError(409, 'Ya existe un proyecto con ese nombre');
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ name: 'Trabajo' }),
    });

    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
      statusCode: 409,
      error: true,
      message: 'Ya existe un proyecto con ese nombre',
    });
  });
});
