// Pruebas de validación del servicio de tareas (no necesitan base de datos)
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { taskService, TaskError } from '../src/modules/tasks';

// Comprueba que el error sea un TaskError con el código HTTP esperado
const isTaskErrorWithStatus = (statusCode: number) => (error: unknown) =>
  error instanceof TaskError && error.statusCode === statusCode;

describe('validación de tareas', () => {
  test('create rechaza un nombre vacío con 400', async () => {
    await assert.rejects(taskService.create({ title: '   ' }), isTaskErrorWithStatus(400));
  });

  test('create rechaza pomodoros estimados menores a 1 con 400', async () => {
    await assert.rejects(
      taskService.create({ title: 'Estudiar', estimatedPomodoros: 0 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('create rechaza pomodoros estimados que no son enteros con 400', async () => {
    await assert.rejects(
      taskService.create({ title: 'Estudiar', estimatedPomodoros: 1.5 }),
      isTaskErrorWithStatus(400)
    );
  });

  test('setCompleted rechaza un estado que no es booleano con 400', async () => {
    await assert.rejects(taskService.setCompleted(1, 'si'), isTaskErrorWithStatus(400));
  });

  test('setCompleted rechaza un id inválido con 400', async () => {
    await assert.rejects(taskService.setCompleted(0, true), isTaskErrorWithStatus(400));
  });

  test('addCompletedPomodoro rechaza un id inválido con 400', async () => {
    await assert.rejects(taskService.addCompletedPomodoro(-1), isTaskErrorWithStatus(400));
  });

  test('remove rechaza un id que no es entero con 400', async () => {
    await assert.rejects(taskService.remove(2.5), isTaskErrorWithStatus(400));
  });
});
