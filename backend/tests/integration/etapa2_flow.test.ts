// Prueba de integración real de la Etapa 2: cuentas, tareas y aislamiento entre usuarios.
// Requiere PostgreSQL disponible (backend/.env). Se ejecuta con: npm run test:integration
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { createApp } from '../../src/app';
import { pool } from '../../src/config/db';

// Identificador único para no chocar con cuentas que ya existan
const RUN_ID = String(Date.now()).slice(-8);

const FIRST_ACCOUNT = {
  email: `it.${RUN_ID}.a@example.com`,
  username: `it_${RUN_ID}_a`,
  password: 'password123',
};

const SECOND_ACCOUNT = {
  email: `it.${RUN_ID}.b@example.com`,
  username: `it_${RUN_ID}_b`,
  password: 'password123',
};

// Servidor de prueba y usuarios creados (para borrarlos al final)
let server: Server | null = null;
let baseUrl = '';
const createdUserIds: number[] = [];

// Envía una petición a la API de prueba y devuelve el código y el cuerpo JSON
const request = async (path: string, options: RequestInit = {}) => {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
};

// Envía JSON por POST, con token opcional
const postJson = (path: string, body: unknown, token?: string) =>
  request(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

// Envía JSON por PATCH con token obligatorio
const patchJson = (path: string, body: unknown, token: string) =>
  request(path, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

// Petición con token sin cuerpo (GET, DELETE o PATCH de acciones)
const requestWithToken = (path: string, method: string, token: string) =>
  request(path, { method, headers: { Authorization: `Bearer ${token}` } });

before(async () => {
  // Falla rápido y con mensaje claro si la base de datos no está disponible
  await pool.query('SELECT 1');

  server = createApp(async () => true).listen(0);
  await new Promise<void>((resolve) => server!.once('listening', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseUrl = `http://localhost:${port}`;
});

after(async () => {
  // Borra de verdad las filas creadas por esta prueba (tareas primero por la clave foránea)
  if (createdUserIds.length > 0) {
    await pool.query('DELETE FROM task WHERE user_id = ANY($1::bigint[])', [createdUserIds]);
    await pool.query('DELETE FROM app_user WHERE id = ANY($1::bigint[])', [createdUserIds]);
  }
  await pool.end();
  if (server) {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  }
});

test('flujo completo de cuentas, edición de tareas y aislamiento entre usuarios', async () => {
  // 1. Registro de dos cuentas distintas
  const firstRegister = await postJson('/api/auth/register', FIRST_ACCOUNT);
  assert.equal(firstRegister.status, 201);
  const firstToken: string = firstRegister.body.data.token;
  createdUserIds.push(firstRegister.body.data.user.id);

  const secondRegister = await postJson('/api/auth/register', SECOND_ACCOUNT);
  assert.equal(secondRegister.status, 201);
  const secondToken: string = secondRegister.body.data.token;
  createdUserIds.push(secondRegister.body.data.user.id);

  // 2. Inicio de sesión con correo y con nombre de usuario
  const loginByEmail = await postJson('/api/auth/login', {
    identifier: FIRST_ACCOUNT.email,
    password: FIRST_ACCOUNT.password,
  });
  assert.equal(loginByEmail.status, 200);

  const loginByUsername = await postJson('/api/auth/login', {
    identifier: FIRST_ACCOUNT.username,
    password: FIRST_ACCOUNT.password,
  });
  assert.equal(loginByUsername.status, 200);

  // 3. Creación de una tarea para cada usuario
  const firstTask = await postJson(
    '/api/tasks',
    { title: 'Tarea del primer usuario', estimatedPomodoros: 2 },
    firstToken
  );
  assert.equal(firstTask.status, 201);
  const firstTaskId: number = firstTask.body.data.id;
  assert.equal(firstTask.body.data.estimatedPomodoros, 2);

  const secondTask = await postJson(
    '/api/tasks',
    { title: 'Tarea del segundo usuario', estimatedPomodoros: 1 },
    secondToken
  );
  assert.equal(secondTask.status, 201);

  // 4. Edición del nombre y los pomodoros estimados
  const editedTask = await patchJson(
    `/api/tasks/${firstTaskId}`,
    { title: 'Tarea editada', estimatedPomodoros: 5 },
    firstToken
  );
  assert.equal(editedTask.status, 200);
  assert.equal(editedTask.body.data.title, 'Tarea editada');
  assert.equal(editedTask.body.data.estimatedPomodoros, 5);

  // 5. Completar y sumar un pomodoro
  const completedTask = await patchJson(
    `/api/tasks/${firstTaskId}/complete`,
    { isCompleted: true },
    firstToken
  );
  assert.equal(completedTask.status, 200);
  assert.equal(completedTask.body.data.isCompleted, true);

  const pomodoroTask = await requestWithToken(
    `/api/tasks/${firstTaskId}/pomodoro`,
    'PATCH',
    firstToken
  );
  assert.equal(pomodoroTask.status, 200);
  assert.equal(pomodoroTask.body.data.completedPomodoros, 1);

  // 6. Cada usuario solo ve y edita sus propias tareas
  const firstList = await requestWithToken('/api/tasks', 'GET', firstToken);
  assert.equal(firstList.status, 200);
  assert.equal(firstList.body.data.length, 1);
  assert.equal(firstList.body.data[0].id, firstTaskId);

  const secondList = await requestWithToken('/api/tasks', 'GET', secondToken);
  assert.equal(secondList.status, 200);
  assert.equal(secondList.body.data.length, 1);
  assert.equal(secondList.body.data[0].title, 'Tarea del segundo usuario');

  const foreignEdit = await patchJson(
    `/api/tasks/${firstTaskId}`,
    { title: 'Intento ajeno', estimatedPomodoros: 1 },
    secondToken
  );
  assert.equal(foreignEdit.status, 404);

  // 7. Eliminar la cuenta desactiva también sus tareas, sin afectar al otro usuario
  const deletedAccount = await requestWithToken('/api/auth/account', 'DELETE', firstToken);
  assert.equal(deletedAccount.status, 200);

  const firstListAfterDelete = await requestWithToken('/api/tasks', 'GET', firstToken);
  assert.equal(firstListAfterDelete.status, 200);
  assert.equal(firstListAfterDelete.body.data.length, 0);

  const secondListAfterDelete = await requestWithToken('/api/tasks', 'GET', secondToken);
  assert.equal(secondListAfterDelete.status, 200);
  assert.equal(secondListAfterDelete.body.data.length, 1);

  // 8. La cuenta eliminada ya no puede iniciar sesión
  const deletedLogin = await postJson('/api/auth/login', {
    identifier: FIRST_ACCOUNT.email,
    password: FIRST_ACCOUNT.password,
  });
  assert.equal(deletedLogin.status, 401);
});
