// Prueba de integración real de los reportes contra PostgreSQL.
// Requiere PostgreSQL disponible (backend/.env). Se ejecuta con: npm run test:integration
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { createApp } from '../../src/app';
import { pool } from '../../src/config/db';

// Identificador único para no chocar con cuentas existentes
const RUN_ID = String(Date.now()).slice(-8);

const ACCOUNT = {
  email: `it.reports.${RUN_ID}@example.com`,
  username: `it_reports_${RUN_ID}`,
  password: 'password123',
};

let server: Server | null = null;
let baseUrl = '';
let userId: number | null = null;
let projectId: number | null = null;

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
    await pool.query('DELETE FROM project WHERE user_id = $1', [userId]);
    await pool.query('DELETE FROM app_user WHERE id = $1', [userId]);
  }
  await pool.end();
  if (server) {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  }
});

// Inserta una sesión completada o ignorada para armar el reporte
const insertSession = async (values: {
  projectId: number | null;
  sessionType: string;
  status: string;
  plannedSeconds: number;
}) => {
  await pool.query(
    `INSERT INTO focus_session (
       user_id, project_id, session_type, status,
       planned_seconds, remaining_seconds, started_at, ends_at, ended_at
     )
     VALUES ($1, $2, $3, $4, $5, 0, now() - interval '30 minutes', now(), now())`,
    [userId, values.projectId, values.sessionType, values.status, values.plannedSeconds]
  );
};

test('el resumen suma solo pomodoros completados y agrupa por proyecto', async () => {
  const register = await postJson('/api/auth/register', ACCOUNT);
  assert.equal(register.status, 201);
  const token: string = register.body.data.token;
  userId = register.body.data.user.id;

  const project = await postJson('/api/projects', { name: 'Trabajo' }, token);
  assert.equal(project.status, 201);
  projectId = project.body.data.id;

  await insertSession({
    projectId,
    sessionType: 'pomodoro',
    status: 'completed',
    plannedSeconds: 1800,
  });
  await insertSession({
    projectId: null,
    sessionType: 'pomodoro',
    status: 'completed',
    plannedSeconds: 1500,
  });
  // Estas dos no deben contar en el reporte
  await insertSession({
    projectId,
    sessionType: 'pomodoro',
    status: 'skipped',
    plannedSeconds: 1800,
  });
  await insertSession({
    projectId,
    sessionType: 'short_break',
    status: 'completed',
    plannedSeconds: 300,
  });

  const summary = await request('/api/reports/summary?range=week', {
    headers: { Authorization: `Bearer ${token}`, 'X-Time-Zone': 'UTC' },
  });

  assert.equal(summary.status, 200);
  assert.deepEqual(summary.body.data.totals, {
    pomodoros: 2,
    focusSeconds: 3300,
    daysAccessed: 1,
    currentStreak: 1,
  });
  assert.equal(summary.body.data.projects.length, 2);
  assert.equal(summary.body.data.projects[0].projectId, projectId);
  assert.equal(summary.body.data.projects[0].projectName, 'Trabajo');
  assert.equal(summary.body.data.projects[0].focusSeconds, 1800);
  assert.equal(summary.body.data.projects[1].projectId, null);
  assert.equal(summary.body.data.projects[1].projectName, 'Sin proyecto');
  assert.equal(summary.body.data.buckets.length, 7);

  const bucketSum = summary.body.data.buckets.reduce(
    (sum: number, bucket: { pomodoros: number }) => sum + bucket.pomodoros,
    0
  );
  assert.equal(bucketSum, 2);
});

test('los cuatro rangos responden y rechazan un rango inválido', async () => {
  const register = await postJson('/api/auth/login', {
    identifier: ACCOUNT.username,
    password: ACCOUNT.password,
  });
  assert.equal(register.status, 200);
  const token: string = register.body.data.token;

  const bucketCounts: Record<string, number> = {
    week: 7,
    year: 12,
    five_years: 5,
  };

  for (const [range, expectedBuckets] of Object.entries(bucketCounts)) {
    const summary = await request(`/api/reports/summary?range=${range}`, {
      headers: { Authorization: `Bearer ${token}`, 'X-Time-Zone': 'UTC' },
    });
    assert.equal(summary.status, 200);
    assert.equal(summary.body.data.buckets.length, expectedBuckets);
  }

  // El mes se agrupa por semanas y puede tener entre 4 y 6 intervalos
  const monthSummary = await request('/api/reports/summary?range=month', {
    headers: { Authorization: `Bearer ${token}`, 'X-Time-Zone': 'UTC' },
  });
  assert.equal(monthSummary.status, 200);
  assert.ok(monthSummary.body.data.buckets.length >= 4);
  assert.ok(monthSummary.body.data.buckets.length <= 6);

  const invalid = await request('/api/reports/summary?range=decade', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(invalid.status, 400);
});
