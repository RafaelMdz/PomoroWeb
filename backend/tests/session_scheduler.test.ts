// Pruebas de la pasada del planificador de sesiones
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import sessionRepository from '../src/modules/sessions/session_repository';
import { runSessionSchedulerOnce } from '../src/modules/sessions/session_scheduler';

// Guarda el método real para restaurarlo después de cada prueba
const originalCompleteDueSessions = sessionRepository.completeDueSessions;

afterEach(() => {
  sessionRepository.completeDueSessions = originalCompleteDueSessions;
});

describe('runSessionSchedulerOnce', () => {
  test('completa las sesiones vencidas', async () => {
    let wasCalled = false;
    sessionRepository.completeDueSessions = async () => {
      wasCalled = true;
      return [];
    };

    await runSessionSchedulerOnce();

    assert.equal(wasCalled, true);
  });

  test('no lanza error si la base de datos falla', async () => {
    sessionRepository.completeDueSessions = async () => {
      throw new Error('database unavailable');
    };

    await assert.doesNotReject(runSessionSchedulerOnce());
  });
});
