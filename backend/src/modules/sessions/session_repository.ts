// Consultas SQL de la tabla focus_session aisladas por user_id
import { pool } from '../../config/db';
import type { FocusSession, SessionRow, SessionType } from './session_types';

// Columnas de sesión que devuelve la aplicación
const SESSION_COLUMNS = `id, session_type, status, planned_seconds, remaining_seconds,
  task_id, project_id, started_at, ends_at, ended_at`;

// Convierte una fila de PostgreSQL al formato de la aplicación
const mapRowToSession = (row: SessionRow): FocusSession => ({
  id: Number(row.id),
  sessionType: row.session_type,
  status: row.status,
  plannedSeconds: row.planned_seconds,
  remainingSeconds: row.remaining_seconds,
  taskId: row.task_id ? Number(row.task_id) : null,
  projectId: row.project_id ? Number(row.project_id) : null,
  startedAt: row.started_at,
  endsAt: row.ends_at,
  endedAt: row.ended_at,
});

// Devuelve la primera sesión de la consulta, o null si no encontró ninguna
const firstSessionOrNull = (rows: SessionRow[]): FocusSession | null =>
  rows[0] ? mapRowToSession(rows[0]) : null;

const sessionRepository = {
  // Busca la sesión activa del usuario (en curso o pausada)
  findActiveByUserId: async (userId: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `SELECT ${SESSION_COLUMNS}
       FROM focus_session
       WHERE user_id = $1 AND status IN ('running', 'paused')
       ORDER BY id DESC
       LIMIT 1`,
      [userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Busca la última sesión del usuario, sin importar su estado
  findLastByUserId: async (userId: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `SELECT ${SESSION_COLUMNS}
       FROM focus_session
       WHERE user_id = $1
       ORDER BY id DESC
       LIMIT 1`,
      [userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Busca una sesión del usuario por su id
  findById: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `SELECT ${SESSION_COLUMNS}
       FROM focus_session
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Crea una sesión en curso con su duración y su fecha de fin
  create: async (
    userId: number,
    sessionType: SessionType,
    plannedSeconds: number,
    taskId: number | null,
    projectId: number | null
  ): Promise<FocusSession> => {
    const result = await pool.query<SessionRow>(
      `INSERT INTO focus_session (
         user_id, task_id, project_id, session_type, status,
         planned_seconds, remaining_seconds, started_at, ends_at
       )
       VALUES (
         $1, $2, $3, $4, 'running',
         $5, $5, now(), now() + ($5::int * interval '1 second')
       )
       RETURNING *`,
      [userId, taskId, projectId, sessionType, plannedSeconds]
    );
    return mapRowToSession(result.rows[0]);
  },

  // Pausa una sesión en curso; si ya venció, la completa en la misma consulta
  pause: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `UPDATE focus_session
       SET status = CASE WHEN ends_at <= now() THEN 'completed' ELSE 'paused' END,
           remaining_seconds = CASE
             WHEN ends_at <= now() THEN 0
             ELSE GREATEST(0, CEIL(EXTRACT(EPOCH FROM (ends_at - now())))::int)
           END,
           ends_at = CASE WHEN ends_at <= now() THEN ends_at ELSE NULL END,
           ended_at = CASE WHEN ends_at <= now() THEN ends_at ELSE NULL END
       WHERE id = $1 AND user_id = $2 AND status = 'running'
       RETURNING *`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Reanuda una sesión pausada; si no le queda tiempo, la completa
  resume: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `UPDATE focus_session
       SET status = CASE WHEN remaining_seconds <= 0 THEN 'completed' ELSE 'running' END,
           ends_at = CASE
             WHEN remaining_seconds <= 0 THEN NULL
             ELSE now() + (remaining_seconds * interval '1 second')
           END,
           ended_at = CASE WHEN remaining_seconds <= 0 THEN now() ELSE NULL END
       WHERE id = $1 AND user_id = $2 AND status = 'paused'
       RETURNING *`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Completa una sesión en curso o pausada
  complete: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `UPDATE focus_session
       SET status = 'completed',
           remaining_seconds = 0,
           ended_at = LEAST(now(), COALESCE(ends_at, now()))
       WHERE id = $1 AND user_id = $2 AND status IN ('running', 'paused')
       RETURNING *`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Salta una sesión sin sumar estadísticas
  skip: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `UPDATE focus_session
       SET status = 'skipped', ended_at = now()
       WHERE id = $1 AND user_id = $2 AND status IN ('running', 'paused')
       RETURNING *`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Cancela una sesión sin sumar estadísticas
  cancel: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `UPDATE focus_session
       SET status = 'cancelled', ended_at = now()
       WHERE id = $1 AND user_id = $2 AND status IN ('running', 'paused')
       RETURNING *`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Completa una sesión vencida concreta (se usa al iniciar otra)
  completeDueById: async (userId: number, id: number): Promise<FocusSession | null> => {
    const result = await pool.query<SessionRow>(
      `UPDATE focus_session
       SET status = 'completed', remaining_seconds = 0, ended_at = ends_at
       WHERE id = $1 AND user_id = $2 AND status = 'running' AND ends_at <= now()
       RETURNING *`,
      [id, userId]
    );
    return firstSessionOrNull(result.rows);
  },

  // Completa todas las sesiones vencidas para el planificador
  completeDueSessions: async (limit = 50): Promise<FocusSession[]> => {
    const result = await pool.query<SessionRow>(
      `WITH due AS (
         SELECT id
         FROM focus_session
         WHERE status = 'running' AND ends_at <= now()
         ORDER BY ends_at ASC
         LIMIT $1
         FOR UPDATE SKIP LOCKED
       )
       UPDATE focus_session AS session
       SET status = 'completed', remaining_seconds = 0, ended_at = session.ends_at
       FROM due
       WHERE session.id = due.id
       RETURNING session.*`,
      [limit]
    );
    return result.rows.map(mapRowToSession);
  },

  // Cuenta los pomodoros completados hoy según la zona horaria recibida
  countCompletedPomodorosToday: async (userId: number, timeZone: string): Promise<number> => {
    const result = await pool.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM focus_session
       WHERE user_id = $1
         AND session_type = 'pomodoro'
         AND status = 'completed'
         AND (ended_at AT TIME ZONE $2)::date = (now() AT TIME ZONE $2)::date`,
      [userId, timeZone]
    );
    return result.rows[0]?.count ?? 0;
  },
};

export default sessionRepository;
