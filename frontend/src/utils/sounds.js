// Sonidos de fin de sesión generados con la Web Audio API
const SOUND_MUTED_KEY = 'pomodoro_sound_muted';

// Silencio de la nota y volumen general de los avisos
const NOTE_ATTACK_SECONDS = 0.02;
const NOTE_MIN_VOLUME = 0.0001;

// Notas de cada tipo de sesión: frecuencia en hercios, retraso y duración
const SOUND_PATTERNS = {
  pomodoro: [
    { frequency: 880, offset: 0, duration: 0.18, volume: 0.3 },
    { frequency: 1175, offset: 0.22, duration: 0.3, volume: 0.3 },
  ],
  short_break: [
    { frequency: 660, offset: 0, duration: 0.25, volume: 0.28 },
    { frequency: 520, offset: 0.28, duration: 0.3, volume: 0.28 },
  ],
  long_break: [
    { frequency: 523, offset: 0, duration: 0.2, volume: 0.28 },
    { frequency: 523, offset: 0.25, duration: 0.2, volume: 0.28 },
    { frequency: 784, offset: 0.5, duration: 0.35, volume: 0.3 },
  ],
  unknown: [
    { frequency: 700, offset: 0, duration: 0.25, volume: 0.28 },
  ],
};

// Indica si el navegador puede generar audio
export const isSoundSupported = () =>
  typeof globalThis.AudioContext === 'function' ||
  typeof globalThis.webkitAudioContext === 'function';

// Devuelve las notas del tipo de sesión; usa el patrón genérico si no existe
export const getSoundPattern = (sessionType) =>
  SOUND_PATTERNS[sessionType] ?? SOUND_PATTERNS.unknown;

// Lee el silencio guardado en el navegador
export const readSoundMuted = () => {
  try {
    return globalThis.localStorage.getItem(SOUND_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
};

// Guarda el silencio en el navegador
export const saveSoundMuted = (isMuted) => {
  try {
    globalThis.localStorage.setItem(SOUND_MUTED_KEY, String(Boolean(isMuted)));
  } catch {
    // Si localStorage no está disponible, el silencio solo dura la sesión actual
  }
};

// Programa una nota corta con entrada y salida suaves
const playNote = (context, { frequency, duration, volume, startTime }) => {
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startTime);

  gain.gain.setValueAtTime(NOTE_MIN_VOLUME, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + NOTE_ATTACK_SECONDS);
  gain.gain.exponentialRampToValueAtTime(NOTE_MIN_VOLUME, startTime + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
};

// Crea un reproductor que comparte un solo contexto de audio
export const createSoundPlayer = () => {
  let audioContext = null;

  // Crea el contexto una sola vez y lo reutiliza
  const getAudioContext = () => {
    if (audioContext) {
      return audioContext;
    }
    if (!isSoundSupported()) {
      return null;
    }

    try {
      const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      audioContext = new AudioContextClass();
      return audioContext;
    } catch {
      // Si el navegador bloquea el audio, la app sigue funcionando sin sonido
      return null;
    }
  };

  // Reanuda el audio tras una interacción del usuario
  const unlock = () => {
    const context = getAudioContext();
    if (context?.state === 'suspended' && typeof context.resume === 'function') {
      context.resume().catch(() => {});
    }
  };

  // Reproduce el sonido del tipo de sesión si hay permiso y no está silenciado
  const play = (sessionType) => {
    if (readSoundMuted() || !isSoundSupported()) {
      return false;
    }

    const context = getAudioContext();
    if (!context) {
      return false;
    }

    try {
      if (context.state === 'suspended' && typeof context.resume === 'function') {
        context.resume().catch(() => {});
      }

      const startTime = (context.currentTime ?? 0) + 0.05;
      getSoundPattern(sessionType).forEach((note) => {
        playNote(context, { ...note, startTime: startTime + note.offset });
      });
      return true;
    } catch {
      // Un fallo de audio no debe romper el temporizador
      return false;
    }
  };

  return { play, unlock };
};
