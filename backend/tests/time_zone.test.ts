// Pruebas de la zona horaria compartida por sesiones y reportes
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTimeZone } from '../src/shared/utils/time_zone';

describe('normalizeTimeZone', () => {
  test('conserva una zona IANA válida', () => {
    assert.equal(normalizeTimeZone('America/Mexico_City'), 'America/Mexico_City');
  });

  test('usa UTC si la zona es inválida, vacía o no es texto', () => {
    assert.equal(normalizeTimeZone('No/Existe'), 'UTC');
    assert.equal(normalizeTimeZone('   '), 'UTC');
    assert.equal(normalizeTimeZone(undefined), 'UTC');
    assert.equal(normalizeTimeZone(123), 'UTC');
  });
});
