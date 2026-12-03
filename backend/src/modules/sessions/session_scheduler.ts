// Planificador que completa las sesiones vencidas aunque la pestaña esté cerrada
import sessionRepository from './session_repository';

// Cada cuánto se revisan las sesiones vencidas
const SCHEDULER_INTERVAL_MS = 10000;

// Ejecuta una pasada del planificador; se exporta para poder probarla
export const runSessionSchedulerOnce = async (): Promise<void> => {
  try {
    await sessionRepository.completeDueSessions();
  } catch {
    console.error('Session scheduler failed');
  }
};

// Arranca el planificador y devuelve el temporizador
export const startSessionScheduler = (): NodeJS.Timeout => {
  let isRunning = false;

  const run = async () => {
    if (isRunning) {
      return;
    }
    isRunning = true;
    try {
      await runSessionSchedulerOnce();
    } finally {
      isRunning = false;
    }
  };

  const timer = setInterval(run, SCHEDULER_INTERVAL_MS);
  void run();
  return timer;
};
