// Temporizador visual: muestra el reloj, los modos y los botones Iniciar, Pausar y Saltar
import { useEffect, useState } from 'react';
import { TIMER_DURATIONS, formatTime, getNextMode } from '../utils/timer_logic';

// Pestañas de modo: valor interno y texto que ve el usuario
const MODE_OPTIONS = [
  { mode: 'pomodoro', label: 'Pomodoro' },
  { mode: 'short_break', label: 'Descanso corto' },
  { mode: 'long_break', label: 'Descanso largo' },
];

// onPomodoroFinished se llama cada vez que termina un pomodoro (no un descanso)
const Timer = ({ onPomodoroFinished = () => {} }) => {
  const [mode, setMode] = useState('pomodoro');
  const [remainingSeconds, setRemainingSeconds] = useState(TIMER_DURATIONS.pomodoro);
  const [isRunning, setIsRunning] = useState(false);
  // Pomodoros ya terminados o saltados en el ciclo actual (se reinicia al empezar un descanso largo)
  const [finishedInCycle, setFinishedInCycle] = useState(0);

  // Cambia a otro modo, reinicia su tiempo y lo deja pausado
  const goToMode = (nextMode) => {
    setMode(nextMode);
    setRemainingSeconds(TIMER_DURATIONS[nextMode]);
    setIsRunning(false);
  };

  // Descuenta un segundo mientras el temporizador está corriendo
  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const intervalId = setInterval(() => {
      setRemainingSeconds((seconds) => seconds - 1);
    }, 1000);
    return () => clearInterval(intervalId);
  }, [isRunning]);

  // Termina el pomodoro actual y prepara el descanso que toca (corto, o largo cada 4), sin iniciarlo
  const endPomodoro = () => {
    const finished = finishedInCycle + 1;
    const nextMode = getNextMode('pomodoro', finished);
    setFinishedInCycle(nextMode === 'long_break' ? 0 : finished);
    goToMode(nextMode);
  };

  // Al llegar a cero: si era pomodoro se registra en la tarea activa; si era descanso, vuelve el pomodoro
  useEffect(() => {
    if (!isRunning || remainingSeconds > 0) {
      return;
    }
    if (mode === 'pomodoro') {
      onPomodoroFinished();
      endPomodoro();
    } else {
      goToMode('pomodoro');
    }
  }, [remainingSeconds, isRunning, mode, finishedInCycle, onPomodoroFinished]);

  // Muestra el tiempo en la pestaña del navegador y el modo en el fondo de toda la página
  useEffect(() => {
    const modeLabel = MODE_OPTIONS.find((option) => option.mode === mode).label;
    document.title = `${formatTime(remainingSeconds)} - ${modeLabel}`;
    document.body.dataset.mode = mode;
  }, [remainingSeconds, mode]);

  const toggleRunning = () => setIsRunning((running) => !running);

  // Saltar un pomodoro cuenta como uno del ciclo (no suma en la tarea); desde un descanso vuelve el pomodoro
  const skipMode = () => {
    if (mode === 'pomodoro') {
      endPomodoro();
    } else {
      goToMode('pomodoro');
    }
  };

  return (
    <section className="timer-screen">
      <div className="glass-card timer-card">
        <div className="mode-tabs d-flex" role="group" aria-label="Modo del temporizador">
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.mode}
              type="button"
              className={`mode-tab ${mode === option.mode ? 'active' : ''}`}
              aria-pressed={mode === option.mode}
              onClick={() => goToMode(option.mode)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <p className="timer-display">{formatTime(remainingSeconds)}</p>

        <div className="d-flex gap-3">
          <button type="button" className="timer-primary" onClick={toggleRunning}>
            {isRunning ? 'Pausar' : 'Iniciar'}
          </button>
          <button type="button" className="timer-secondary" onClick={skipMode}>
            Saltar
          </button>
        </div>
      </div>
    </section>
  );
};

export default Timer;
