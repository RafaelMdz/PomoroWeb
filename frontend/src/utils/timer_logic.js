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
