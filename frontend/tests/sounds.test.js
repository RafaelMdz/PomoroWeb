// Pruebas de los sonidos de fin de sesión
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSoundPlayer,
  getSoundPattern,
  isSoundSupported,
  readSoundMuted,
  saveSoundMuted,
} from '../src/utils/sounds.js';

// Simula localStorage en Node
const createFakeStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
};

// Simula la Web Audio API y cuenta los tonos creados
const createFakeAudioContext = () => {
  const oscillators = [];
  const context = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    resumeCalls: 0,
    createOscillator: () => {
      const oscillator = {
        type: '',
        frequency: { setValueAtTime: () => {} },
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain: () => ({
      gain: {
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
      connect: () => {},
    }),
    resume: async () => {
      context.resumeCalls += 1;
      context.state = 'running';
    },
  };
  return { context, oscillators };
};

const installFakeAudioContext = () => {
  const fake = createFakeAudioContext();

  class FakeAudioContext {
    constructor() {
      return fake.context;
    }
  }

  globalThis.AudioContext = FakeAudioContext;
  return fake;
};

const originalAudioContext = globalThis.AudioContext;

beforeEach(() => {
  globalThis.localStorage = createFakeStorage();
});

afterEach(() => {
  if (originalAudioContext === undefined) {
    delete globalThis.AudioContext;
  } else {
    globalThis.AudioContext = originalAudioContext;
  }
});

describe('patrones de sonido', () => {
  test('cada tipo de sesión usa un patrón distinto', () => {
    const pomodoro = getSoundPattern('pomodoro');
    const shortBreak = getSoundPattern('short_break');
    const longBreak = getSoundPattern('long_break');

    assert.ok(pomodoro.length > 0);
    assert.notDeepEqual(pomodoro, shortBreak);
    assert.notDeepEqual(shortBreak, longBreak);
  });

  test('un tipo desconocido usa el patrón genérico', () => {
    assert.deepEqual(getSoundPattern('otro'), getSoundPattern('unknown'));
  });
});

describe('preferencia de silencio', () => {
  test('por defecto los sonidos no están silenciados', () => {
    assert.equal(readSoundMuted(), false);
  });

  test('guarda y recupera el silencio', () => {
    saveSoundMuted(true);

    assert.equal(readSoundMuted(), true);

    saveSoundMuted(false);

    assert.equal(readSoundMuted(), false);
  });
});

describe('reproducción de sonidos', () => {
  test('sin Web Audio no hay soporte y no se reproduce nada', () => {
    delete globalThis.AudioContext;
    const player = createSoundPlayer();

    assert.equal(isSoundSupported(), false);
    assert.equal(player.play('pomodoro'), false);
  });

  test('reproduce un tono por cada nota del patrón', () => {
    const { oscillators } = installFakeAudioContext();
    const player = createSoundPlayer();

    assert.equal(player.play('pomodoro'), true);
    assert.equal(oscillators.length, getSoundPattern('pomodoro').length);
  });

  test('con el sonido silenciado no se reproduce nada', () => {
    const { oscillators } = installFakeAudioContext();
    saveSoundMuted(true);
    const player = createSoundPlayer();

    assert.equal(player.play('pomodoro'), false);
    assert.equal(oscillators.length, 0);
  });

  test('si el navegador falla al crear el audio, no rompe el temporizador', () => {
    globalThis.AudioContext = class {
      constructor() {
        throw new Error('Audio bloqueado');
      }
    };
    const player = createSoundPlayer();

    assert.equal(player.play('short_break'), false);
  });

  test('unlock reanuda el contexto de audio suspendido', async () => {
    const { context } = installFakeAudioContext();
    const player = createSoundPlayer();

    player.unlock();
    await Promise.resolve();

    assert.equal(context.resumeCalls, 1);
    assert.equal(context.state, 'running');
  });

  test('unlock no falla si el navegador no admite audio', () => {
    delete globalThis.AudioContext;
    const player = createSoundPlayer();

    assert.doesNotThrow(() => player.unlock());
  });
});
