// Pruebas de la lógica del temporizador (sin React)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIMER_DURATIONS,
  formatTime,
  getDurationSeconds,
  getModeAfterSession,
  getNextMode,
  getRemainingSeconds,
} from '../src/utils/timer_logic.js';

test('la duración del pomodoro es de 30 minutos', () => {
  assert.equal(TIMER_DURATIONS.pomodoro, 1800);
});

test('formatTime muestra minutos y segundos con dos dígitos', () => {
  assert.equal(formatTime(1800), '30:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(0), '00:00');
});

test('tras un pomodoro toca descanso corto, salvo cada cuatro', () => {
  assert.equal(getNextMode('pomodoro', 1), 'short_break');
  assert.equal(getNextMode('pomodoro', 3), 'short_break');
  assert.equal(getNextMode('pomodoro', 4), 'long_break');
  assert.equal(getNextMode('pomodoro', 8), 'long_break');
});

test('tras cualquier descanso vuelve el pomodoro', () => {
  assert.equal(getNextMode('short_break', 1), 'pomodoro');
  assert.equal(getNextMode('long_break', 4), 'pomodoro');
});

test('getRemainingSeconds calcula con la hora del servidor y no baja de cero', () => {
  const now = Date.parse('2026-12-02T10:00:00.000Z');
  const endsAt = '2026-12-02T10:00:10.000Z';

  assert.equal(getRemainingSeconds(endsAt, 0, now), 10);
  assert.equal(getRemainingSeconds(endsAt, 5000, now), 5);
  assert.equal(getRemainingSeconds('2026-12-02T09:59:00.000Z', 0, now), 0);
  assert.equal(getRemainingSeconds(null, 0, now), 0);
  assert.equal(getRemainingSeconds('no-es-fecha', 0, now), 0);
});

test('getDurationSeconds usa la duración del modo y cae en los valores por defecto', () => {
  assert.equal(getDurationSeconds(TIMER_DURATIONS, 'short_break'), 300);
  assert.equal(getDurationSeconds({ long_break: 900 }, 'long_break'), 900);
  assert.equal(getDurationSeconds({}, 'pomodoro'), 1800);
});

test('getModeAfterSession avanza el ciclo y lo reinicia tras el descanso largo', () => {
  assert.deepEqual(getModeAfterSession('pomodoro', 0), {
    mode: 'short_break',
    finishedInCycle: 1,
  });
  assert.deepEqual(getModeAfterSession('pomodoro', 3), {
    mode: 'long_break',
    finishedInCycle: 0,
  });
  assert.deepEqual(getModeAfterSession('short_break', 2), {
    mode: 'pomodoro',
    finishedInCycle: 2,
  });
  assert.deepEqual(getModeAfterSession('long_break', 0), {
    mode: 'pomodoro',
    finishedInCycle: 0,
  });
});
