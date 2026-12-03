// Tipos y errores del módulo de sesiones de pomodoro y descanso
import { AppError } from '../../shared/utils/app_error';

// Tipos de sesión que admite el temporizador
export type SessionType = 'pomodoro' | 'short_break' | 'long_break';

// Estados por los que pasa una sesión
export type SessionStatus = 'running' | 'paused' | 'completed' | 'skipped' | 'cancelled';

// Sesión tal como la usa la aplicación
export interface FocusSession {
  id: number;
  sessionType: SessionType;
  status: SessionStatus;
  plannedSeconds: number;
  remainingSeconds: number;
  taskId: number | null;
  projectId: number | null;
  startedAt: Date;
  endsAt: Date | null;
  endedAt: Date | null;
}

// Datos necesarios para iniciar una sesión
export interface StartSessionInput {
  sessionType: string;
  taskId?: number | null;
}

// Duraciones que el frontend usa para mostrar cada modo
export interface SessionDurations {
  pomodoro: number;
  shortBreak: number;
  longBreak: number;
}

// Estado completo que devuelve el temporizador al frontend
export interface SessionState {
  activeSession: FocusSession | null;
  lastSession: FocusSession | null;
  todayPomodoros: number;
  durations: SessionDurations;
  serverTime: string;
}

// Fila tal como la devuelve PostgreSQL (uso interno del módulo)
export interface SessionRow {
  id: string;
  session_type: SessionType;
  status: SessionStatus;
  planned_seconds: number;
  remaining_seconds: number;
  task_id: string | null;
  project_id: string | null;
  started_at: Date;
  ends_at: Date | null;
  ended_at: Date | null;
}

// Error de negocio de sesiones (por ejemplo, sesión inexistente o ya en curso)
export class SessionError extends AppError {
  constructor(statusCode: number, message: string) {
    super(statusCode, message);
    this.name = 'SessionError';
  }
}
