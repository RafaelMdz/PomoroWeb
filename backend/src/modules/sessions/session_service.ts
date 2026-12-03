// Reglas de negocio y validación de las sesiones de pomodoro y descanso
import { taskService } from '../tasks';
import { normalizeTimeZone } from '../../shared/utils/time_zone';
import sessionRepository from './session_repository';
import {
  FocusSession,
  SessionError,
  SessionState,
  SessionType,
  StartSessionInput,
} from './session_types';

// Duraciones fijas de cada modo, en segundos
const SESSION_DURATIONS_SECONDS: Record<SessionType, number> = {
  pomodoro: 30 * 60,
  short_break: 5 * 60,
  long_break: 15 * 60,
};

// Duraciones con los nombres que consume el frontend
const SESSION_DURATIONS_RESPONSE = {
  pomodoro: SESSION_DURATIONS_SECONDS.pomodoro,
  shortBreak: SESSION_DURATIONS_SECONDS.short_break,
  longBreak: SESSION_DURATIONS_SECONDS.long_break,
};

// Tipos de sesión permitidos
const SESSION_TYPES: SessionType[] = ['pomodoro', 'short_break', 'long_break'];

// Margen para aceptar que el frontend complete unos milisegundos antes del final
const COMPLETE_TOLERANCE_MS = 1000;

// Código de PostgreSQL cuando se viola el índice de una sola sesión activa
const POSTGRES_UNIQUE_VIOLATION = '23505';

// Revisa que el id del usuario sea un entero positivo
const assertValidUserId = (userId: number): void => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new SessionError(400, 'Identificador de usuario inválido');
  }
};

// Revisa que el id de la sesión sea un entero positivo
const assertValidId = (id: number): void => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new SessionError(400, 'Identificador de sesión inválido');
  }
};

// Revisa que el tipo de sesión sea uno de los permitidos
const cleanSessionType = (sessionType: unknown): SessionType => {
  if (typeof sessionType !== 'string' || !SESSION_TYPES.includes(sessionType as SessionType)) {
    throw new SessionError(400, 'El tipo de sesión no es válido');
  }
  return sessionType as SessionType;
};

// Revisa que la tarea opcional sea un entero positivo
const cleanTaskId = (taskId: unknown): number => {
  if (typeof taskId !== 'number' || !Number.isInteger(taskId) || taskId <= 0) {
    throw new SessionError(400, 'Identificador de tarea inválido');
  }
  return taskId;
};

// Detecta si el error viene de una segunda sesión activa
const isUniqueViolation = (error: unknown): boolean =>
  (error as { code?: string })?.code === POSTGRES_UNIQUE_VIOLATION;

// Ejecuta una acción de sesión y devuelve la sesión actual si ya cambió de estado
const runSessionAction = async (
  userId: number,
  id: number,
  action: (userId: number, id: number) => Promise<FocusSession | null>
): Promise<FocusSession> => {
  const session = await action(userId, id);
  if (session) {
    return session;
  }

  const existing = await sessionRepository.findById(userId, id);
  if (!existing) {
    throw new SessionError(404, 'Sesión no encontrada');
  }
  return existing;
};

const sessionService = {
  // Inicia una sesión nueva del tipo indicado
  start: async (userId: number, input: StartSessionInput): Promise<FocusSession> => {
    assertValidUserId(userId);
    const sessionType = cleanSessionType(input?.sessionType);
    const plannedSeconds = SESSION_DURATIONS_SECONDS[sessionType];
    let taskId: number | null = null;
    let projectId: number | null = null;

    if (sessionType === 'pomodoro' && input?.taskId !== undefined && input.taskId !== null) {
      taskId = cleanTaskId(input.taskId);
      const task = await taskService.getById(userId, taskId);
      projectId = task.project?.id ?? null;
    }

    const activeSession = await sessionRepository.findActiveByUserId(userId);
    if (activeSession) {
      const isDue =
        activeSession.status === 'running' &&
        activeSession.endsAt !== null &&
        activeSession.endsAt.getTime() <= Date.now();

      if (!isDue) {
        throw new SessionError(
          409,
          activeSession.status === 'paused'
            ? 'Hay una sesión pausada; reanúdala o sáltala'
            : 'Ya hay una sesión en curso'
        );
      }

      await sessionRepository.completeDueById(userId, activeSession.id);
    }

    try {
      return await sessionRepository.create(
        userId,
        sessionType,
        plannedSeconds,
        taskId,
        projectId
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new SessionError(409, 'Ya hay una sesión en curso');
      }
      throw error;
    }
  },

  // Devuelve el estado completo del temporizador del usuario
  getState: async (userId: number, timeZone: string | undefined): Promise<SessionState> => {
    assertValidUserId(userId);
    const safeTimeZone = normalizeTimeZone(timeZone);

    const [activeSession, lastSession, todayPomodoros] = await Promise.all([
      sessionRepository.findActiveByUserId(userId),
      sessionRepository.findLastByUserId(userId),
      sessionRepository.countCompletedPomodorosToday(userId, safeTimeZone),
    ]);

    return {
      activeSession,
      lastSession,
      todayPomodoros,
      durations: { ...SESSION_DURATIONS_RESPONSE },
      serverTime: new Date().toISOString(),
    };
  },

  // Pausa una sesión en curso
  pause: async (userId: number, id: number): Promise<FocusSession> => {
    assertValidUserId(userId);
    assertValidId(id);
    return runSessionAction(userId, id, sessionRepository.pause);
  },

  // Reanuda una sesión pausada
  resume: async (userId: number, id: number): Promise<FocusSession> => {
    assertValidUserId(userId);
    assertValidId(id);
    return runSessionAction(userId, id, sessionRepository.resume);
  },

  // Completa una sesión que ya llegó a su hora de fin
  complete: async (userId: number, id: number): Promise<FocusSession> => {
    assertValidUserId(userId);
    assertValidId(id);

    const session = await sessionRepository.findById(userId, id);
    if (!session) {
      throw new SessionError(404, 'Sesión no encontrada');
    }
    if (session.status === 'completed') {
      return session;
    }
    if (session.status === 'paused') {
      throw new SessionError(409, 'La sesión está pausada; reanúdala antes de completarla');
    }
    if (session.status !== 'running') {
      throw new SessionError(409, 'La sesión ya terminó');
    }
    if (!session.endsAt || session.endsAt.getTime() > Date.now() + COMPLETE_TOLERANCE_MS) {
      throw new SessionError(409, 'La sesión todavía está en curso');
    }

    const completed = await sessionRepository.complete(userId, id);
    if (completed) {
      return completed;
    }

    const current = await sessionRepository.findById(userId, id);
    if (!current) {
      throw new SessionError(404, 'Sesión no encontrada');
    }
    return current;
  },

  // Salta una sesión sin sumar estadísticas
  skip: async (userId: number, id: number): Promise<FocusSession> => {
    assertValidUserId(userId);
    assertValidId(id);
    return runSessionAction(userId, id, sessionRepository.skip);
  },

  // Cancela una sesión sin sumar estadísticas
  cancel: async (userId: number, id: number): Promise<FocusSession> => {
    assertValidUserId(userId);
    assertValidId(id);
    return runSessionAction(userId, id, sessionRepository.cancel);
  },
};

export default sessionService;
