// Consultas SQL de la tabla task aisladas por user_id
import { pool } from '../../config/db';
import type { Task, TaskRow } from './task_types';

// Columnas de tarea con el proyecto asociado; se reutilizan en las lecturas
const TASK_SELECT_COLUMNS = `t.id, t.title, t.estimated_pomodoros, t.completed_pomodoros,
  t.is_completed, t.created_at, t.updated_at,
  p.id AS project_id, p.name AS project_name`;

// Une cada tarea con su proyecto para devolver el nombre en la respuesta
const TASK_PROJECT_JOIN = 'LEFT JOIN project p ON p.id = t.project_id';

// Convierte una fila de PostgreSQL al formato de la aplicación
const mapRowToTask = (row: TaskRow): Task => ({
  id: Number(row.id),
  title: row.title,
  estimatedPomodoros: row.estimated_pomodoros,
  completedPomodoros: row.completed_pomodoros,
  isCompleted: row.is_completed,
  project:
    row.project_id && row.project_name
      ? { id: Number(row.project_id), name: row.project_name }
      : null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// Devuelve la primera tarea de la consulta, o null si no encontró ninguna
const firstTaskOrNull = (rows: TaskRow[]): Task | null => (rows[0] ? mapRowToTask(rows[0]) : null);

const taskRepository = {
  // Lista las tareas activas del usuario, de la más antigua a la más nueva
  findAll: async (userId: number): Promise<Task[]> => {
    const result = await pool.query<TaskRow>(
      `SELECT ${TASK_SELECT_COLUMNS}
       FROM task t
       ${TASK_PROJECT_JOIN}
       WHERE t.state_task = true AND t.user_id = $1
       ORDER BY t.created_at ASC`,
      [userId]
    );
    return result.rows.map(mapRowToTask);
  },

  // Guarda una tarea nueva asignada al usuario y devuelve la tarea creada
  create: async (
    userId: number,
    title: string,
    estimatedPomodoros: number,
    projectId: number | null
  ): Promise<Task> => {
    const result = await pool.query<TaskRow>(
      `WITH saved_task AS (
         INSERT INTO task (user_id, title, estimated_pomodoros, project_id)
         VALUES ($1, $2, $3, $4)
         RETURNING *
       )
       SELECT ${TASK_SELECT_COLUMNS}
       FROM saved_task t
       ${TASK_PROJECT_JOIN}`,
      [userId, title, estimatedPomodoros, projectId]
    );
    return mapRowToTask(result.rows[0]);
  },

  // Modifica el nombre, los pomodoros estimados y, si se indica, el proyecto de una tarea activa
  update: async (
    userId: number,
    id: number,
    title: string,
    estimatedPomodoros: number,
    projectId: number | null,
    hasProjectId: boolean
  ): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `WITH updated_task AS (
         UPDATE task
         SET title = $3,
             estimated_pomodoros = $4,
             project_id = CASE WHEN $5 THEN $6 ELSE project_id END
         WHERE id = $1 AND user_id = $2 AND state_task = true
         RETURNING *
       )
       SELECT ${TASK_SELECT_COLUMNS}
       FROM updated_task t
       ${TASK_PROJECT_JOIN}`,
      [id, userId, title, estimatedPomodoros, hasProjectId, projectId]
    );
    return firstTaskOrNull(result.rows);
  },

  // Marca o desmarca una tarea del usuario como terminada
  setCompleted: async (userId: number, id: number, isCompleted: boolean): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `WITH updated_task AS (
         UPDATE task
         SET is_completed = $3
         WHERE id = $1 AND user_id = $2 AND state_task = true
         RETURNING *
       )
       SELECT ${TASK_SELECT_COLUMNS}
       FROM updated_task t
       ${TASK_PROJECT_JOIN}`,
      [id, userId, isCompleted]
    );
    return firstTaskOrNull(result.rows);
  },

  // Suma un pomodoro completado a una tarea del usuario
  incrementCompletedPomodoros: async (userId: number, id: number): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `WITH updated_task AS (
         UPDATE task
         SET completed_pomodoros = completed_pomodoros + 1
         WHERE id = $1 AND user_id = $2 AND state_task = true
         RETURNING *
       )
       SELECT ${TASK_SELECT_COLUMNS}
       FROM updated_task t
       ${TASK_PROJECT_JOIN}`,
      [id, userId]
    );
    return firstTaskOrNull(result.rows);
  },

  // Borrado lógico de una tarea del usuario: queda con state_task = false. Devuelve true si existía
  softDelete: async (userId: number, id: number): Promise<boolean> => {
    const result = await pool.query<{ id: string }>(
      `UPDATE task
       SET state_task = false
       WHERE id = $1 AND user_id = $2 AND state_task = true
       RETURNING id`,
      [id, userId]
    );
    return result.rows.length > 0;
  },
};

export default taskRepository;
