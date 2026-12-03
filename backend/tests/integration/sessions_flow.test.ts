// Prueba de integración real de las sesiones de la Etapa 3.
// Requiere PostgreSQL disponible (backend/.env). Se ejecuta con: npm run test:integration
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { createApp } from '../../src/app';
import { pool } from '../../src/config/db';

// Identificador único para no chocar con cuentas existentes
const RUN_ID = String(Date.now()).slice(-8);

const ACCOUNT = {
  email: `it.sessions.${RUN_ID}@example.com`,
  username: `it_sessions_${RUN_ID}`,
  password: 'password123',
};

let server: Server | null = null;
let baseUrl = '';
let userId: number | null = null;
let taskId: number | null = null;

// Envía una petición a la API de prueba y devuelve el código y el cuerpo JSON
const request = async (path: string, options: RequestInit = {}) => {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
};

// Envía JSON por POST con token opcional
const postJson = (path: string, body: unknown, token?: string) =>
  request(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

before(async () => {
  await pool.query('SELECT 1');

  server = createApp(async () => true).listen(0);
  await new Promise<void>((resolve) => server!.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseUrl = `http://localhost:${port}`;
});

after(async () => {
  if (userId) {
    await pool.query('DELETE FROM focus_session WHERE user_id = $1', [userId]);
    await pool.query('DELETE FROM task WHERE user_id = $1', [userId]);
    await pool.query('DELETE FROM app_user WHERE id = $1', [userId]);
  }
  await pool.end();
  if (server) {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  }
});

test('inicia una sesión de cada tipo contra PostgreSQL', async () => {
  const register = await postJson('/api/auth/register', ACCOUNT);
  assert.equal(register.status, 201);
  const token: string = register.body.data.token;
  userId = register.body.data.user.id;

  // Tarea real para probar el pomodoro con taskId, como lo envía el frontend
  const task = await postJson('/api/tasks', { title: 'Tarea de la prueba' }, token);
  assert.equal(task.status, 201);
  taskId = task.body.data.id;

  const cancelSession = async (id: number) => {
    const cancelled = await request(`/api/sessions/${id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(cancelled.status, 200);
  };

  const expectedDurations = {
    pomodoro: 30 * 60,
    short_break: 5 * 60,
    long_break: 15 * 60,
  };

  for (const sessionType of Object.keys(expectedDurations)) {
    const body =
      sessionType === 'pomodoro' ? { sessionType, taskId } : { sessionType };
    const started = await postJson('/api/sessions', body, token);

    assert.equal(started.status, 201);
    assert.equal(started.body.data.sessionType, sessionType);
    assert.equal(started.body.data.status, 'running');
    assert.equal(started.body.data.plannedSeconds, expectedDurations[sessionType]);

    if (sessionType === 'pomodoro') {
      assert.equal(started.body.data.taskId, taskId);
    }

    // Cancela la sesión para poder iniciar la siguiente
    await cancelSession(started.body.data.id);
  }
});
