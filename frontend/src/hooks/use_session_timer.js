// Hook que sincroniza el temporizador con las sesiones guardadas en el backend
import { useCallback, useEffect, useRef, useState } from 'react';
import { sessionApi } from '../services/api.js';
import {
  TIMER_DURATIONS,
  getDurationSeconds,
  getModeAfterSession,
  getRemainingSeconds,
} from '../utils/timer_logic.js';
import { readTimerState, saveTimerState } from '../utils/timer_storage.js';

// Valores iniciales mientras llega el estado del servidor
const DEFAULT_MODE = 'pomodoro';
const DEFAULT_DURATIONS = { ...TIMER_DURATIONS };

// Tiempo que se muestra el aviso de una sesión terminada
const NOTICE_DURATION_MS = 10000;

// Solo se avisa de una sesión terminada si ocurrió en las últimas 12 horas
const RECENT_COMPLETION_MS = 12 * 60 * 60 * 1000;

// Convierte las duraciones del backend a las claves de modo del frontend
const normalizeDurations = (durations = {}) => ({
  pomodoro: durations.pomodoro ?? TIMER_DURATIONS.pomodoro,
  short_break: durations.shortBreak ?? TIMER_DURATIONS.short_break,
  long_break: durations.longBreak ?? TIMER_DURATIONS.long_break,
});

// Texto del aviso según el tipo de sesión que terminó
const getCompletionNotice = (sessionType) =>
  sessionType === 'pomodoro'
    ? 'Tu pomodoro terminó mientras no estabas.'
    : 'Tu descanso terminó mientras no estabas.';

// Indica si la sesión terminó hace poco, usando la hora del servidor
const isRecentCompletion = (endedAt, now = Date.now()) => {
  const endTime = new Date(endedAt).getTime();
  return (
    Number.isFinite(endTime) &&
    endTime <= now + 60000 &&
    now - endTime < RECENT_COMPLETION_MS
  );
};

export const useSessionTimer = ({
  isAuthenticated,
  userId,
  activeTaskId,
  onPomodoroCompleted = () => {},
  onSessionCompleted = () => {},
  onUnauthorized = () => {},
}) => {
  const [mode, setMode] = useState(DEFAULT_MODE);
  const [remainingSeconds, setRemainingSeconds] = useState(DEFAULT_DURATIONS.pomodoro);
  const [activeSession, setActiveSession] = useState(null);
  const [todayPomodoros, setTodayPomodoros] = useState(0);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Referencias con el estado más reciente para los intervalos y callbacks
  const modeRef = useRef(DEFAULT_MODE);
  const finishedInCycleRef = useRef(0);
  const lastHandledSessionIdRef = useRef(null);
  const durationsRef = useRef(DEFAULT_DURATIONS);
  const completingSessionIdRef = useRef(null);
  const lastAppliedCompletionIdRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const onPomodoroCompletedRef = useRef(onPomodoroCompleted);
  const onSessionCompletedRef = useRef(onSessionCompleted);
  const onUnauthorizedRef = useRef(onUnauthorized);
  const completeSessionRef = useRef(async () => {});

  onPomodoroCompletedRef.current = onPomodoroCompleted;
  onSessionCompletedRef.current = onSessionCompleted;
  onUnauthorizedRef.current = onUnauthorized;

  // Guarda el modo y el ciclo del usuario para la próxima vez
  const persistState = useCallback(
    (nextMode, nextCycle, handledId = lastHandledSessionIdRef.current) => {
      if (!userId) {
        return;
      }
      saveTimerState(userId, {
        mode: nextMode,
        finishedInCycle: nextCycle,
        lastHandledSessionId: handledId,
      });
    },
    [userId]
  );

  // Muestra un aviso temporal dentro de la app
  const showNotice = useCallback((message) => {
    setNotice(message);
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = setTimeout(() => setNotice(''), NOTICE_DURATION_MS);
  }, []);

  // Cierra el aviso actual
  const dismissNotice = useCallback(() => {
    setNotice('');
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }, []);

  // Traduce errores de la API a un mensaje visible
  const handleError = useCallback((error) => {
    if (error.statusCode === 401) {
      onUnauthorizedRef.current();
      return;
    }
    setErrorMessage(error.message || 'No se pudo actualizar el temporizador');
  }, []);

  // Refresca las tareas si la respuesta fue un pomodoro completado
  const notifyIfPomodoroCompleted = useCallback((session) => {
    if (session?.status === 'completed' && session.sessionType === 'pomodoro') {
      onPomodoroCompletedRef.current();
    }
  }, []);

  // Aplica un modo y un ciclo nuevos sin tocar una sesión activa
  const applyMode = useCallback(
    (nextMode, nextCycle, handledId = lastHandledSessionIdRef.current) => {
      modeRef.current = nextMode;
      finishedInCycleRef.current = nextCycle;
      lastHandledSessionIdRef.current = handledId;
      setMode(nextMode);
      setRemainingSeconds(getDurationSeconds(durationsRef.current, nextMode));
      persistState(nextMode, nextCycle, handledId);
    },
    [persistState]
  );

  // Descarga el estado del servidor y lo aplica al temporizador
  const syncState = useCallback(async () => {
    if (!isAuthenticated || !userId) {
      return;
    }

    try {
      const state = await sessionApi.getState();
      const nextDurations = normalizeDurations(state.durations);
      durationsRef.current = nextDurations;
      setTodayPomodoros(state.todayPomodoros);

      const serverTime = new Date(state.serverTime).getTime();
      const offset = Number.isFinite(serverTime) ? serverTime - Date.now() : 0;
      setServerOffsetMs(offset);

      const active = state.activeSession;
      setActiveSession(active);
      setErrorMessage('');

      if (active) {
        modeRef.current = active.sessionType;
        setMode(active.sessionType);
        setRemainingSeconds(
          active.status === 'paused'
            ? active.remainingSeconds
            : getRemainingSeconds(active.endsAt, offset)
        );
        return;
      }

      const last = state.lastSession;
      if (last && last.id !== lastHandledSessionIdRef.current) {
        lastHandledSessionIdRef.current = last.id;

        if (last.status === 'completed' || last.status === 'skipped') {
          const next = getModeAfterSession(last.sessionType, finishedInCycleRef.current);
          modeRef.current = next.mode;
          finishedInCycleRef.current = next.cycle;
          setMode(next.mode);
          setRemainingSeconds(getDurationSeconds(nextDurations, next.mode));
          persistState(next.mode, next.cycle, last.id);

          if (last.status === 'completed' && isRecentCompletion(last.endedAt, Date.now() + offset)) {
            showNotice(getCompletionNotice(last.sessionType));
            if (last.sessionType === 'pomodoro') {
              onPomodoroCompletedRef.current();
            }
          }
        } else {
          persistState(modeRef.current, finishedInCycleRef.current, last.id);
        }
        return;
      }

      setRemainingSeconds(getDurationSeconds(nextDurations, modeRef.current));
    } catch (error) {
      handleError(error);
    }
  }, [isAuthenticated, userId, persistState, showNotice, handleError]);

  // Carga el estado guardado y sincroniza al iniciar sesión y al volver a la pestaña
  useEffect(() => {
    if (!isAuthenticated || !userId) {
      modeRef.current = DEFAULT_MODE;
      finishedInCycleRef.current = 0;
      lastHandledSessionIdRef.current = null;
      durationsRef.current = DEFAULT_DURATIONS;
      completingSessionIdRef.current = null;
      lastAppliedCompletionIdRef.current = null;
      setMode(DEFAULT_MODE);
      setRemainingSeconds(DEFAULT_DURATIONS.pomodoro);
      setActiveSession(null);
      setTodayPomodoros(0);
      setServerOffsetMs(0);
      setNotice('');
      setErrorMessage('');
      return undefined;
    }

    const stored = readTimerState(userId);
    if (stored) {
      modeRef.current = stored.mode;
      finishedInCycleRef.current = stored.finishedInCycle;
      lastHandledSessionIdRef.current = stored.lastHandledSessionId;
      setMode(stored.mode);
      setRemainingSeconds(getDurationSeconds(DEFAULT_DURATIONS, stored.mode));
    } else {
      lastHandledSessionIdRef.current = null;
    }

    void syncState();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncState();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isAuthenticated, userId, syncState]);

  // Completa la sesión y prepara el modo siguiente
  const completeSession = useCallback(
    async (sessionId) => {
      try {
        const completed = await sessionApi.complete(sessionId);
        if (
          lastAppliedCompletionIdRef.current === completed.id ||
          lastHandledSessionIdRef.current === completed.id
        ) {
          await syncState();
          return;
        }
        lastAppliedCompletionIdRef.current = completed.id;
        const next = getModeAfterSession(completed.sessionType, finishedInCycleRef.current);
        applyMode(next.mode, next.cycle, completed.id);
        await syncState();

        // Avisa solo cuando la sesión termina con la app abierta
        onSessionCompletedRef.current(completed);

        if (completed.sessionType === 'pomodoro') {
          onPomodoroCompletedRef.current();
        }
      } catch (error) {
        if (error.statusCode === 409) {
          await syncState();
        } else {
          handleError(error);
        }
      }
    },
    [applyMode, syncState, handleError]
  );

  completeSessionRef.current = completeSession;

  // Actualiza el reloj cada segundo usando la hora de fin del servidor
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'running' || !activeSession.endsAt) {
      return undefined;
    }

    const update = () => {
      const remaining = getRemainingSeconds(activeSession.endsAt, serverOffsetMs);
      setRemainingSeconds(remaining);

      if (remaining <= 0 && completingSessionIdRef.current !== activeSession.id) {
        completingSessionIdRef.current = activeSession.id;
        void completeSessionRef.current(activeSession.id);
      }
    };

    update();
    const intervalId = setInterval(update, 1000);
    return () => clearInterval(intervalId);
  }, [activeSession, serverOffsetMs]);

  // Inicia una sesión nueva con el modo actual
  const startSession = useCallback(async () => {
    setErrorMessage('');
    try {
      await sessionApi.start({
        sessionType: modeRef.current,
        ...(modeRef.current === 'pomodoro' && activeTaskId ? { taskId: activeTaskId } : {}),
      });
      await syncState();
    } catch (error) {
      if (error.statusCode === 409) {
        await syncState();
      } else {
        handleError(error);
      }
    }
  }, [activeTaskId, syncState, handleError]);

  // Inicia, pausa o reanuda según el estado actual
  const toggle = useCallback(async () => {
    if (!activeSession) {
      await startSession();
      return;
    }

    setErrorMessage('');
    try {
      let session = null;
      if (activeSession.status === 'running') {
        session = await sessionApi.pause(activeSession.id);
      } else if (activeSession.status === 'paused') {
        session = await sessionApi.resume(activeSession.id);
      } else {
        return;
      }
      notifyIfPomodoroCompleted(session);
      await syncState();
    } catch (error) {
      if (error.statusCode === 409) {
        await syncState();
      } else {
        handleError(error);
      }
    }
  }, [activeSession, startSession, syncState, handleError, notifyIfPomodoroCompleted]);

  // Salta la sesión actual o el modo actual si no hay sesión
  const skip = useCallback(async () => {
    setErrorMessage('');
    try {
      if (activeSession) {
        const skipped = await sessionApi.skip(activeSession.id);
        notifyIfPomodoroCompleted(skipped);
        const next = getModeAfterSession(skipped.sessionType, finishedInCycleRef.current);
        applyMode(next.mode, next.cycle, skipped.id);
        await syncState();
      } else {
        const next = getModeAfterSession(modeRef.current, finishedInCycleRef.current);
        applyMode(next.mode, next.cycle);
      }
    } catch (error) {
      if (error.statusCode === 409) {
        await syncState();
      } else {
        handleError(error);
      }
    }
  }, [activeSession, applyMode, syncState, handleError, notifyIfPomodoroCompleted]);

  // Cambia de modo; si hay una sesión activa, la cancela sin sumar estadísticas
  const selectMode = useCallback(
    async (nextMode) => {
      if (nextMode === modeRef.current && !activeSession) {
        return;
      }

      setErrorMessage('');
      try {
        if (activeSession) {
          const cancelled = await sessionApi.cancel(activeSession.id);
          notifyIfPomodoroCompleted(cancelled);
          applyMode(nextMode, finishedInCycleRef.current, cancelled.id);
          await syncState();
        } else {
          applyMode(nextMode, finishedInCycleRef.current);
        }
      } catch (error) {
        if (error.statusCode === 409) {
          await syncState();
        } else {
          handleError(error);
        }
      }
    },
    [activeSession, applyMode, syncState, handleError, notifyIfPomodoroCompleted]
  );

  useEffect(
    () => () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    },
    []
  );

  return {
    mode,
    remainingSeconds,
    isRunning: activeSession?.status === 'running',
    isPaused: activeSession?.status === 'paused',
    isSessionActive: Boolean(activeSession),
    sessionTaskId: activeSession?.taskId ?? null,
    todayPomodoros,
    notice,
    errorMessage,
    toggle,
    skip,
    selectMode,
    dismissNotice,
  };
};
