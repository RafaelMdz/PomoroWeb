// Pruebas del almacenamiento local del estado del temporizador por usuario
import { beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readTimerState, saveTimerState, readActiveTaskId, saveActiveTaskId } from '../src/utils/timer_storage.js';

// Simula localStorage en Node para probar sin navegador
const createFakeStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
};

beforeEach(() => {
  globalThis.localStorage = createFakeStorage();
});

describe('timer_storage', () => {
  test('guarda y recupera el estado por usuario', () => {
    const state = { mode: 'short_break', finishedInCycle: 2, lastHandledSessionId: 7 };

    saveTimerState(4, state);

    assert.deepEqual(readTimerState(4), state);
    assert.equal(readTimerState(5), null);
  });

  test('devuelve null si el estado está corrupto o es inválido', () => {
    globalThis.localStorage.setItem('pomodoro_timer_4', '{invalido');

    assert.equal(readTimerState(4), null);

    globalThis.localStorage.setItem(
      'pomodoro_timer_4',
      JSON.stringify({ mode: 'otro', finishedInCycle: 1, lastHandledSessionId: null })
    );

    assert.equal(readTimerState(4), null);

    globalThis.localStorage.setItem(
      'pomodoro_timer_4',
      JSON.stringify({ mode: 'pomodoro', finishedInCycle: -1, lastHandledSessionId: null })
    );

    assert.equal(readTimerState(4), null);
  });

  test('guarda y borra la tarea activa por usuario', () => {
    saveActiveTaskId(4, 12);

    assert.equal(readActiveTaskId(4), 12);
    assert.equal(readActiveTaskId(5), null);

    saveActiveTaskId(4, null);

    assert.equal(readActiveTaskId(4), null);
  });
});
