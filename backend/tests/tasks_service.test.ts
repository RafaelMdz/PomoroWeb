// Pruebas del servicio de tareas: validaciones, edición y aislamiento por usuario
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import taskRepository from '../src/modules/tasks/task_repository';
import { taskService, TaskError, Task } from '../src/modules/tasks';

// Guarda los métodos reales del repositorio para restaurarlos después de cada prueba
const originalRepository = { ...taskRepository };

afterEach(() => {
  Object.assign(taskRepository, originalRepository);
});

// Comprueba que el error sea un TaskError con el código HTTP esperado
const isTaskErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof TaskError && error.statusCode === statusCode;

// Tarea de ejemplo para devolver en las pruebas simuladas
const buildFakeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 10,
  title: 'Estudiar SQL',
  estimatedPomodoros: 3,
  completedPomodoros: 1,
  isCompleted: false,
  createdAt: new Date('2026-11-27T00:00:00.000Z'),
  updatedAt: new Date('2026-11-27T00:00:00.000Z'),
  ...overrides,
});

describe('validación y aislamiento en taskService', () => {
  test('list rechaza un userId inválido con 400 y filtra por userId cuando es válido', async () => {
    await assert.rejects(taskService.list(0), isTaskErrorWithStatus(400));

    let receivedUserId = 0;
    taskRepository.findAll = async (userId) => {
      receivedUserId = userId;
      return [buildFakeTask()];
    };

    const tasks = await taskService.list(7);
    assert.equal(receivedUserId, 7);
    assert.equal(tasks.length, 1);
  });

  test('create rechaza un userId inválido con 400', async () => {
    await assert.rejects(taskService.create(0, { title: 'Leer' }), isTaskErrorWithStatus(400));
  });

  test('create rechaza un nombre vacío con 400', async () => {
    await assert.rejects(taskService.create(1, { title: '   ' }), isTaskErrorWithStatus(400));
  });

  test('create rechaza pomodoros estimados menores a 1 con 400', async () => {
    await assert.rejects(
      taskService.create(1, { title: 'Estudiar', estimatedPomodoros: 0 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('create rechaza pomodoros estimados que no son enteros con 400', async () => {
    await assert.rejects(
      taskService.create(1, { title: 'Estudiar', estimatedPomodoros: 1.5 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('update rechaza nombre vacío o pomodoros estimados inválidos con 400', async () => {
    await assert.rejects(
      taskService.update(1, 10, { title: '  ', estimatedPomodoros: 2 }),
      isTaskErrorWithStatus(400)
    );
    await assert.rejects(
      taskService.update(1, 10, { title: 'Nuevo nombre', estimatedPomodoros: 0 }),
      isTaskErrorWithStatus(400)
    );
    await assert.rejects(
      taskService.update(1, 0, { title: 'Nuevo nombre', estimatedPomodoros: 2 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('update limpia el nombre, pasa userId e id al repositorio y devuelve la tarea editada', async () => {
    let args: { userId: number; id: number; title: string; estimatedPomodoros: number } | null =
      null;

    taskRepository.update = async (userId, id, title, estimatedPomodoros) => {
      args = { userId, id, title, estimatedPomodoros };
      return buildFakeTask({ id, title, estimatedPomodoros });
    };

    const updated = await taskService.update(9, 15, {
      title: '  Repasar TypeScript  ',
      estimatedPomodoros: 4,
    });

    assert.deepEqual(args, {
      userId: 9,
      id: 15,
      title: 'Repasar TypeScript',
      estimatedPomodoros: 4,
    });
    assert.equal(updated.title, 'Repasar TypeScript');
    assert.equal(updated.estimatedPomodoros, 4);
  });

  test('update lanza 404 si la tarea no existe o pertenece a otro usuario', async () => {
    taskRepository.update = async () => null;

    await assert.rejects(
      taskService.update(9, 999, { title: 'Editar ajena', estimatedPomodoros: 2 }),
      isTaskErrorWithStatus(404)
    );
  });

  test('setCompleted rechaza un estado que no es booleano con 400', async () => {
    await assert.rejects(taskService.setCompleted(1, 1, 'si'), isTaskErrorWithStatus(400));
  });

  test('setCompleted rechaza un id inválido con 400', async () => {
    await assert.rejects(taskService.setCompleted(1, 0, true), isTaskErrorWithStatus(400));
  });

  test('addCompletedPomodoro rechaza un id inválido con 400', async () => {
    await assert.rejects(taskService.addCompletedPomodoro(1, -1), isTaskErrorWithStatus(400));
  });

  test('remove rechaza un id que no es entero con 400', async () => {
    await assert.rejects(taskService.remove(1, 2.5), isTaskErrorWithStatus(400));
  });
});
