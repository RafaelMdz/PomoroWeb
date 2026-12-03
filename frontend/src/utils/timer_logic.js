// Lógica pura del temporizador: no usa React, así que se puede probar sola

// Duración de cada modo en segundos
export const TIMER_DURATIONS = {
  pomodoro: 30 * 60,
  short_break: 5 * 60,
  long_break: 15 * 60,
};

// Cada cuántos pomodoros toca un descanso largo
export const LONG_BREAK_INTERVAL = 4;

// Decide el modo que sigue: tras un pomodoro hay descanso (largo cada 4), tras un descanso vuelve el pomodoro
export const getNextMode = (currentMode, completedPomodoros) => {
  if (currentMode !== 'pomodoro') {
    return 'pomodoro';
  }
  return completedPomodoros % LONG_BREAK_INTERVAL === 0 ? 'long_break' : 'short_break';
};

// Convierte segundos a texto mm:ss
export const formatTime = (totalSeconds) => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

// Obtiene la duración de un modo, con respaldo si el servidor no la envía
export const getDurationSeconds = (durations, mode) => {
  const seconds = durations?.[mode];
  if (Number.isFinite(seconds) && seconds > 0) {
    return seconds;
  }
  return TIMER_DURATIONS[mode] ?? TIMER_DURATIONS.pomodoro;
};

// Calcula los segundos restantes usando la hora del servidor
export const getRemainingSeconds = (endsAt, serverOffsetMs = 0, now = Date.now()) => {
  if (!endsAt) {
    return 0;
  }

  const endTime = new Date(endsAt).getTime();
  if (!Number.isFinite(endTime)) {
    return 0;
  }

  return Math.max(0, Math.ceil((endTime - (now + serverOffsetMs)) / 1000));
};

// Decide el modo y el ciclo después de completar o saltar una sesión
export const getModeAfterSession = (sessionType, finishedInCycle = 0) => {
  if (sessionType !== 'pomodoro') {
    return { mode: 'pomodoro', finishedInCycle };
  }

  const nextCycle = finishedInCycle + 1;
  const mode = getNextMode('pomodoro', nextCycle);
  return {
    mode,
    finishedInCycle: mode === 'long_break' ? 0 : nextCycle,
  };
};
