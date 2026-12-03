// Pruebas del servicio de sesiones: inicio, pausa, reanudación, cierre y estado
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import sessionRepository from '../src/modules/sessions/session_repository';
import {
  sessionService,
  FocusSession,
  SessionError,
} from '../src/modules/sessions';
import { taskService, Task } from '../src/modules/tasks';

// Guarda los métodos reales para restaurarlos después de cada prueba
const originalSessionRepository = { ...sessionRepository };
const originalTaskService = { ...taskService };

beforeEach(() => {
  sessionRepository.findActiveByUserId = async () => null;
  sessionRepository.findLastByUserId = async () => null;
  sessionRepository.countCompletedPomodorosToday = async () => 0;
});

afterEach(() => {
  Object.assign(sessionRepository, originalSessionRepository);
  Object.assign(taskService, originalTaskService);
});

// Comprueba que el error sea un SessionError con el código HTTP esperado
const isSessionErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof SessionError && error.statusCode === statusCode;

// Fechas relativas al momento actual para probar vencimientos sin depender del reloj
const pastDate = () => new Date(Date.now() - 1000);
const futureDate = () => new Date(Date.now() + 60000);

// Sesión de ejemplo para devolver en las pruebas simuladas
const buildFakeSession = (overrides: Partial<FocusSession> = {}): FocusSession => ({
  id: 1,
  sessionType: 'pomodoro',
  status: 'running',
  plannedSeconds: 1800,
  remainingSeconds: 1800,
  taskId: null,
  projectId: null,
  startedAt: new Date(),
  endsAt: futureDate(),
  endedAt: null,
  ...overrides,
});

// Tarea de ejemplo para la validación de la tarea activa
const buildFakeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 10,
  title: 'Estudiar',
  estimatedPomodoros: 1,
  completedPomodoros: 0,
  isCompleted: false,
  project: { id: 3, name: 'Trabajo' },
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('inicio de sesiones', () => {
  test('start rechaza un userId inválido con 400', async () => {
    await assert.rejects(
      sessionService.start(0, { sessionType: 'pomodoro' }),
      isSessionErrorWithStatus(400)
    );
  });

  test('start rechaza un tipo de sesión inválido con 400', async () => {
    await assert.rejects(
      sessionService.start(1, { sessionType: 'otro' }),
      isSessionErrorWithStatus(400)
    );
  });

  test('start crea un pomodoro sin tarea con 30 minutos', async () => {
    let receivedArgs: unknown[] = [];
    sessionRepository.create = async (...args) => {
      receivedArgs = args;
      return buildFakeSession();
    };

    const session = await sessionService.start(1, { sessionType: 'pomodoro' });

    assert.deepEqual(receivedArgs, [1, 'pomodoro', 1800, null, null]);
    assert.equal(session.plannedSeconds, 1800);
  });

  test('start asocia la tarea y su proyecto', async () => {
    let receivedTaskId = 0;
    let receivedArgs: unknown[] = [];
    taskService.getById = async (_userId, taskId) => {
      receivedTaskId = taskId;
      return buildFakeTask({ id: taskId });
    };
    sessionRepository.create = async (...args) => {
      receivedArgs = args;
      return buildFakeSession({ taskId: 10, projectId: 3 });
    };

    const session = await sessionService.start(1, {
      sessionType: 'pomodoro',
      taskId: 10,
    });

    assert.equal(receivedTaskId, 10);
    assert.deepEqual(receivedArgs, [1, 'pomodoro', 1800, 10, 3]);
    assert.equal(session.taskId, 10);
  });

  test('start rechaza una tarea inválida con 400', async () => {
    await assert.rejects(
      sessionService.start(1, { sessionType: 'pomodoro', taskId: 0 }),
      isSessionErrorWithStatus(400)
    );
  });

  test('start rechaza si ya hay una sesión en curso', async () => {
    sessionRepository.findActiveByUserId = async () =>
      buildFakeSession({ status: 'running', endsAt: futureDate() });

    await assert.rejects(
      sessionService.start(1, { sessionType: 'pomodoro' }),
      isSessionErrorWithStatus(409)
    );
  });

  test('start rechaza si hay una sesión pausada', async () => {
    sessionRepository.findActiveByUserId = async () =>
      buildFakeSession({ status: 'paused', endsAt: null });

    await assert.rejects(
      sessionService.start(1, { sessionType: 'pomodoro' }),
      isSessionErrorWithStatus(409)
    );
  });

  test('start completa una sesión vencida antes de crear otra', async () => {
    const staleSession = buildFakeSession({ id: 7, status: 'running', endsAt: pastDate() });
    let completedId = 0;
    sessionRepository.findActiveByUserId = async () => staleSession;
    sessionRepository.completeDueById = async (_userId, id) => {
      completedId = id;
      return buildFakeSession({ id, status: 'completed', endedAt: pastDate() });
    };
    sessionRepository.create = async () => buildFakeSession({ id: 8, sessionType: 'short_break' });

    const session = await sessionService.start(1, { sessionType: 'short_break' });

    assert.equal(completedId, 7);
    assert.equal(session.id, 8);
  });
});

describe('pausa, reanudación y cierre', () => {
  test('pause devuelve la sesión pausada', async () => {
    const pausedSession = buildFakeSession({
      status: 'paused',
      remainingSeconds: 900,
      endsAt: null,
    });
    sessionRepository.pause = async () => pausedSession;

    const session = await sessionService.pause(1, 1);

    assert.equal(session.status, 'paused');
    assert.equal(session.remainingSeconds, 900);
  });

  test('pause devuelve 404 si la sesión no existe', async () => {
    sessionRepository.pause = async () => null;
    sessionRepository.findById = async () => null;

    await assert.rejects(sessionService.pause(1, 1), isSessionErrorWithStatus(404));
  });

  test('resume devuelve la sesión en curso', async () => {
    sessionRepository.resume = async () => buildFakeSession({ status: 'running' });

    const session = await sessionService.resume(1, 1);

    assert.equal(session.status, 'running');
  });

  test('complete completa una sesión vencida', async () => {
    sessionRepository.findById = async () =>
      buildFakeSession({ status: 'running', endsAt: pastDate() });
    sessionRepository.complete = async () =>
      buildFakeSession({ status: 'completed', endedAt: pastDate() });

    const session = await sessionService.complete(1, 1);

    assert.equal(session.status, 'completed');
  });

  test('complete rechaza una sesión que todavía está en curso', async () => {
    sessionRepository.findById = async () =>
      buildFakeSession({ status: 'running', endsAt: futureDate() });

    await assert.rejects(sessionService.complete(1, 1), isSessionErrorWithStatus(409));
  });

  test('complete rechaza una sesión pausada', async () => {
    sessionRepository.findById = async () =>
      buildFakeSession({ status: 'paused', endsAt: null });

    await assert.rejects(sessionService.complete(1, 1), isSessionErrorWithStatus(409));
  });

  test('complete es idempotente si la sesión ya está completada', async () => {
    const completedSession = buildFakeSession({ status: 'completed', endedAt: pastDate() });
    let completeWasCalled = false;
    sessionRepository.findById = async () => completedSession;
    sessionRepository.complete = async () => {
      completeWasCalled = true;
      return completedSession;
    };

    const session = await sessionService.complete(1, 1);

    assert.equal(session.status, 'completed');
    assert.equal(completeWasCalled, false);
  });

  test('skip y cancel no completan la sesión', async () => {
    sessionRepository.skip = async () => buildFakeSession({ status: 'skipped' });
    sessionRepository.cancel = async () => buildFakeSession({ status: 'cancelled' });

    const skipped = await sessionService.skip(1, 1);
    const cancelled = await sessionService.cancel(1, 1);

    assert.equal(skipped.status, 'skipped');
    assert.equal(cancelled.status, 'cancelled');
  });
});

describe('estado de las sesiones', () => {
  test('getState devuelve sesión activa, última sesión, conteo y duraciones', async () => {
    const activeSession = buildFakeSession({ status: 'running' });
    let receivedTimeZone = '';
    sessionRepository.findActiveByUserId = async () => activeSession;
    sessionRepository.findLastByUserId = async () => activeSession;
    sessionRepository.countCompletedPomodorosToday = async (_userId, timeZone) => {
      receivedTimeZone = timeZone;
      return 4;
    };

    const state = await sessionService.getState(1, 'America/Mexico_City');

    assert.equal(state.todayPomodoros, 4);
    assert.equal(state.activeSession?.id, activeSession.id);
    assert.deepEqual(state.durations, {
      pomodoro: 1800,
      shortBreak: 300,
      longBreak: 900,
    });
    assert.equal(receivedTimeZone, 'America/Mexico_City');
    assert.equal(typeof state.serverTime, 'string');
  });

  test('getState usa UTC si la zona horaria es inválida', async () => {
    let receivedTimeZone = '';
    sessionRepository.countCompletedPomodorosToday = async (_userId, timeZone) => {
      receivedTimeZone = timeZone;
      return 0;
    };

    await sessionService.getState(1, 'No/Existe');

    assert.equal(receivedTimeZone, 'UTC');
  });
});
