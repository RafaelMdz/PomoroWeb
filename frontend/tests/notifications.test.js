// Pruebas de las notificaciones locales del navegador
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getNotificationPermission,
  getNotificationText,
  isNotificationSupported,
  requestNotificationPermission,
  showSessionNotification,
} from '../src/utils/notifications.js';

// Simula la API Notification del navegador
const createFakeNotification = (permission = 'granted') => {
  const created = [];

  class FakeNotification {
    static permission = permission;

    static requestPermission = async () => FakeNotification.permission;

    constructor(title, options) {
      created.push({ title, options });
    }
  }

  return { FakeNotification, created };
};

const originalNotification = globalThis.Notification;

afterEach(() => {
  globalThis.Notification = originalNotification;
});

describe('soporte y permiso de notificaciones', () => {
  test('sin Notification en el navegador devuelve unsupported', async () => {
    delete globalThis.Notification;

    assert.equal(isNotificationSupported(), false);
    assert.equal(getNotificationPermission(), 'unsupported');
    assert.equal(await requestNotificationPermission(), 'unsupported');
  });

  test('devuelve el permiso actual del navegador', () => {
    const { FakeNotification } = createFakeNotification('denied');
    globalThis.Notification = FakeNotification;

    assert.equal(isNotificationSupported(), true);
    assert.equal(getNotificationPermission(), 'denied');
  });

  test('pide permiso y devuelve el resultado', async () => {
    const { FakeNotification } = createFakeNotification('default');
    globalThis.Notification = FakeNotification;

    const permission = await requestNotificationPermission();

    assert.equal(permission, 'default');
  });

  test('si la petición de permiso falla, conserva el permiso actual', async () => {
    const { FakeNotification } = createFakeNotification('denied');
    FakeNotification.requestPermission = async () => {
      throw new Error('Permiso no disponible');
    };
    globalThis.Notification = FakeNotification;

    assert.equal(await requestNotificationPermission(), 'denied');
  });
});

describe('texto de la notificación', () => {
  test('usa un texto distinto para pomodoro y descansos', () => {
    assert.equal(getNotificationText('pomodoro').title, 'Pomodoro completado');
    assert.equal(getNotificationText('short_break').title, 'Descanso terminado');
    assert.equal(getNotificationText('long_break').title, 'Descanso largo terminado');
  });

  test('usa un texto genérico para un tipo desconocido', () => {
    assert.equal(getNotificationText('otro').title, 'Sesión terminada');
  });
});

describe('mostrar la notificación de una sesión', () => {
  test('no muestra nada si el permiso no está concedido', () => {
    const { FakeNotification, created } = createFakeNotification('default');
    globalThis.Notification = FakeNotification;

    assert.equal(showSessionNotification('pomodoro', 101), false);
    assert.equal(created.length, 0);
  });

  test('no muestra nada si el navegador no admite notificaciones', () => {
    delete globalThis.Notification;

    assert.equal(showSessionNotification('pomodoro', 102), false);
  });

  test('muestra la notificación con un tag por sesión', () => {
    const { FakeNotification, created } = createFakeNotification('granted');
    globalThis.Notification = FakeNotification;

    assert.equal(showSessionNotification('pomodoro', 103), true);
    assert.equal(created.length, 1);
    assert.equal(created[0].title, 'Pomodoro completado');
    assert.equal(created[0].options.tag, 'pomodoro-session-103');
  });

  test('no repite la notificación de la misma sesión', () => {
    const { FakeNotification, created } = createFakeNotification('granted');
    globalThis.Notification = FakeNotification;

    assert.equal(showSessionNotification('pomodoro', 104), true);
    assert.equal(showSessionNotification('pomodoro', 104), false);
    assert.equal(created.length, 1);
  });

  test('si crear la notificación falla, no rompe el temporizador', () => {
    const { FakeNotification } = createFakeNotification('granted');
    globalThis.Notification = class {
      static permission = 'granted';

      constructor() {
        throw new Error('Notificación bloqueada');
      }
    };

    assert.equal(showSessionNotification('short_break', 105), false);
  });
});
