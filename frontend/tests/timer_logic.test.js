// Pruebas de la lógica del temporizador (sin React)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIMER_DURATIONS, formatTime, getNextMode } from '../src/utils/timer_logic.js';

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
