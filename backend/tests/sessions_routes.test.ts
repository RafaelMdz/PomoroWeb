// Pruebas de los endpoints de sesiones: protección JWT, estado y acciones del temporizador
import { after, afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import {
  sessionService,
  FocusSession,
  SessionError,
  SessionState,
} from '../src/modules/sessions';

// Servidores abiertos por estas pruebas, para cerrarlos al final
const openServers: Server[] = [];

// Guarda los métodos reales del servicio para restaurarlos después de cada prueba
const originalSessionService = { ...sessionService };

afterEach(() => {
  Object.assign(sessionService, originalSessionService);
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

// Sesión de ejemplo para devolver en las pruebas simuladas
const buildFakeSession = (overrides: Partial<FocusSession> = {}): FocusSession => ({
  id: 1,
  sessionType: 'pomodoro',
  status: 'running',
  plannedSeconds: 1800,
  remainingSeconds: 1800,
  taskId: null,
  projectId: null,
  startedAt: new Date('2026-12-02T10:00:00.000Z'),
  endsAt: new Date('2026-12-02T10:30:00.000Z'),
  endedAt: null,
  ...overrides,
});

// Estado de ejemplo para el endpoint GET /state
const buildFakeState = (): SessionState => ({
  activeSession: buildFakeSession(),
  lastSession: buildFakeSession(),
  todayPomodoros: 3,
  durations: { pomodoro: 1800, shortBreak: 300, longBreak: 900 },
  serverTime: '2026-12-02T10:00:00.000Z',
});

// Al terminar, cierra los servidores abiertos
after(async () => {
  await Promise.all(
    openServers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))
  );
});

describe('protección JWT en /api/sessions', () => {
  test('GET /api/sessions/state sin token responde 401', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions/state`);

    assert.equal(response.status, 401);
  });

  test('POST /api/sessions sin token responde 401', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionType: 'pomodoro' }),
    });

    assert.equal(response.status, 401);
  });
});

describe('estado de sesiones', () => {
  test('GET /api/sessions/state devuelve el estado y pasa la zona horaria', async () => {
    let receivedUserId = 0;
    let receivedTimeZone: string | undefined;
    sessionService.getState = async (userId, timeZone) => {
      receivedUserId = userId;
      receivedTimeZone = timeZone;
      return buildFakeState();
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions/state`, {
      headers: {
        ...buildAuthHeaders(41),
        'X-Time-Zone': 'America/Mexico_City',
      },
    });

    assert.equal(response.status, 200);
    assert.equal(receivedUserId, 41);
    assert.equal(receivedTimeZone, 'America/Mexico_City');
    const body = await response.json();
    assert.equal(body.data.todayPomodoros, 3);
    assert.deepEqual(body.data.durations, {
      pomodoro: 1800,
      shortBreak: 300,
      longBreak: 900,
    });
  });
});

describe('acciones de sesiones', () => {
  test('POST /api/sessions inicia una sesión y responde 201', async () => {
    let receivedUserId = 0;
    let receivedSessionType = '';
    sessionService.start = async (userId, input) => {
      receivedUserId = userId;
      receivedSessionType = input.sessionType;
      return buildFakeSession();
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: buildAuthHeaders(42, true),
      body: JSON.stringify({ sessionType: 'pomodoro' }),
    });

    assert.equal(response.status, 201);
    assert.equal(receivedUserId, 42);
    assert.equal(receivedSessionType, 'pomodoro');
    const body = await response.json();
    assert.equal(body.data.status, 'running');
  });

  test('POST /api/sessions con tipo inválido responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: buildAuthHeaders(1, true),
      body: JSON.stringify({ sessionType: 'otro' }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      statusCode: 400,
      error: true,
      message: 'El tipo de sesión no es válido',
    });
  });

  test('las acciones pause, resume, complete, skip y cancel responden 200', async () => {
    const actions = ['pause', 'resume', 'complete', 'skip', 'cancel'];
    for (const action of actions) {
      sessionService[action] = async () => buildFakeSession({ status: 'paused' });
    }
    const baseUrl = await startTestServer();

    for (const action of actions) {
      const response = await fetch(`${baseUrl}/api/sessions/1/${action}`, {
        method: 'PATCH',
        headers: buildAuthHeaders(1),
      });

      assert.equal(response.status, 200, `acción ${action}`);
      const body = await response.json();
      assert.equal(body.data.id, 1);
    }
  });

  test('PATCH con id inválido responde 400', async () => {
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions/abc/pause`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1),
    });

    assert.equal(response.status, 400);
  });

  test('complete responde 409 cuando la sesión todavía está en curso', async () => {
    sessionService.complete = async () => {
      throw new SessionError(409, 'La sesión todavía está en curso');
    };
    const baseUrl = await startTestServer();

    const response = await fetch(`${baseUrl}/api/sessions/1/complete`, {
      method: 'PATCH',
      headers: buildAuthHeaders(1),
    });

    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), {
      statusCode: 409,
      error: true,
      message: 'La sesión todavía está en curso',
    });
  });
});
