// Guarda el estado del temporizador por usuario para restaurarlo al reabrir
const TIMER_STATE_PREFIX = 'pomodoro_timer_';
const ACTIVE_TASK_PREFIX = 'pomodoro_active_task_';
const VALID_MODES = ['pomodoro', 'short_break', 'long_break'];

// Construye la clave de localStorage de cada usuario
const getStorageKey = (userId) => `${TIMER_STATE_PREFIX}${userId}`;

// Lee el estado guardado; si no existe o está dañado, devuelve null
export const readTimerState = (userId) => {
  if (!userId) {
    return null;
  }

  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) {
      return null;
    }

    const state = JSON.parse(raw);
    if (!state || !VALID_MODES.includes(state.mode)) {
      return null;
    }
    if (!Number.isInteger(state.finishedInCycle) || state.finishedInCycle < 0) {
      return null;
    }

    const lastHandledSessionId = state.lastHandledSessionId ?? null;
    if (
      lastHandledSessionId !== null &&
      (!Number.isInteger(lastHandledSessionId) || lastHandledSessionId <= 0)
    ) {
      return null;
    }

    return {
      mode: state.mode,
      finishedInCycle: state.finishedInCycle,
      lastHandledSessionId,
    };
  } catch {
    return null;
  }
};

// Guarda el estado del temporizador del usuario
export const saveTimerState = (userId, state) => {
  if (!userId) {
    return;
  }

  try {
    localStorage.setItem(
      getStorageKey(userId),
      JSON.stringify({
        mode: state.mode,
        finishedInCycle: state.finishedInCycle,
        lastHandledSessionId: state.lastHandledSessionId ?? null,
      })
    );
  } catch {
    // Si localStorage no está disponible, el temporizador sigue funcionando en memoria
  }
};

// Lee la tarea activa guardada del usuario
export const readActiveTaskId = (userId) => {
  if (!userId) {
    return null;
  }

  try {
    const raw = localStorage.getItem(`${ACTIVE_TASK_PREFIX}${userId}`);
    if (!raw) {
      return null;
    }

    const taskId = Number(raw);
    return Number.isInteger(taskId) && taskId > 0 ? taskId : null;
  } catch {
    return null;
  }
};

// Guarda o borra la tarea activa del usuario
export const saveActiveTaskId = (userId, taskId) => {
  if (!userId) {
    return;
  }

  try {
    const key = `${ACTIVE_TASK_PREFIX}${userId}`;
    if (taskId) {
      localStorage.setItem(key, String(taskId));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Si localStorage no está disponible, la selección sigue funcionando en memoria
  }
};
