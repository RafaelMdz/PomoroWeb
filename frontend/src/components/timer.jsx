// Temporizador visual: recibe el estado y las acciones del hook de sesiones
import { useEffect } from 'react';
import { formatTime } from '../utils/timer_logic';

// Pestañas de modo: valor interno y texto que ve el usuario
const MODE_OPTIONS = [
  { mode: 'pomodoro', label: 'Pomodoro' },
  { mode: 'short_break', label: 'Descanso corto' },
  { mode: 'long_break', label: 'Descanso largo' },
];

const Timer = ({
  mode,
  remainingSeconds,
  isRunning,
  isPaused,
  todayPomodoros,
  notice,
  errorMessage,
  onToggle,
  onSkip,
  onSelectMode,
  onDismissNotice,
}) => {
  // Muestra el tiempo en la pestaña del navegador y el modo en el fondo de toda la página
  useEffect(() => {
    const modeLabel = MODE_OPTIONS.find((option) => option.mode === mode)?.label ?? 'Pomodoro';
    document.title = `${formatTime(remainingSeconds)} - ${modeLabel}`;
    document.body.dataset.mode = mode;
  }, [remainingSeconds, mode]);

  const buttonLabel = isRunning ? 'Pausar' : isPaused ? 'Reanudar' : 'Iniciar';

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
              onClick={() => onSelectMode(option.mode)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <p className="timer-display">{formatTime(remainingSeconds)}</p>

        <div className="d-flex gap-3">
          <button type="button" className="timer-primary" onClick={onToggle}>
            {buttonLabel}
          </button>
          <button type="button" className="timer-secondary" onClick={onSkip}>
            Saltar
          </button>
        </div>
      </div>

      <p className="daily-counter">
        <i className="bi bi-fire"></i> Pomodoros hoy: <strong>{todayPomodoros}</strong>
      </p>

      {notice && (
        <div className="timer-notice" role="status">
          <span>{notice}</span>
          <button
            type="button"
            className="task-icon-button"
            aria-label="Cerrar aviso"
            onClick={onDismissNotice}
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      )}

      {errorMessage && <p className="task-error timer-error" role="alert">{errorMessage}</p>}
    </section>
  );
};

export default Timer;
