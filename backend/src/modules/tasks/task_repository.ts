// Consultas SQL de la tabla task aisladas por user_id (solo se usan desde el servicio del módulo)
import { pool } from '../../config/db';
import type { Task, TaskRow } from './task_types';

// Convierte una fila de PostgreSQL al formato de la aplicación
const mapRowToTask = (row: TaskRow): Task => ({
  id: Number(row.id),
  title: row.title,
  estimatedPomodoros: row.estimated_pomodoros,
  completedPomodoros: row.completed_pomodoros,
  isCompleted: row.is_completed,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// Devuelve la primera tarea de la consulta, o null si no encontró ninguna
const firstTaskOrNull = (rows: TaskRow[]): Task | null => (rows[0] ? mapRowToTask(rows[0]) : null);

const taskRepository = {
  // Lista las tareas activas del usuario, de la más antigua a la más nueva
  findAll: async (userId: number): Promise<Task[]> => {
    const result = await pool.query<TaskRow>(
      `SELECT id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at
       FROM task
       WHERE state_task = true AND user_id = $1
       ORDER BY created_at ASC`,
      [userId]
    );
    return result.rows.map(mapRowToTask);
  },

  // Guarda una tarea nueva asignada al usuario y devuelve la tarea creada
  create: async (userId: number, title: string, estimatedPomodoros: number): Promise<Task> => {
    const result = await pool.query<TaskRow>(
      `INSERT INTO task (user_id, title, estimated_pomodoros)
       VALUES ($1, $2, $3)
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
      [userId, title, estimatedPomodoros]
    );
    return mapRowToTask(result.rows[0]);
  },

  // Modifica el nombre y los pomodoros estimados de una tarea activa del usuario
  update: async (
    userId: number,
    id: number,
    title: string,
    estimatedPomodoros: number
  ): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `UPDATE task
       SET title = $3, estimated_pomodoros = $4
       WHERE id = $1 AND user_id = $2 AND state_task = true
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
      [id, userId, title, estimatedPomodoros]
    );
    return firstTaskOrNull(result.rows);
  },

  // Marca o desmarca una tarea del usuario como terminada
  setCompleted: async (userId: number, id: number, isCompleted: boolean): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `UPDATE task
       SET is_completed = $3
       WHERE id = $1 AND user_id = $2 AND state_task = true
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
      [id, userId, isCompleted]
    );
    return firstTaskOrNull(result.rows);
  },

  // Suma un pomodoro completado a una tarea del usuario
  incrementCompletedPomodoros: async (userId: number, id: number): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `UPDATE task
       SET completed_pomodoros = completed_pomodoros + 1
       WHERE id = $1 AND user_id = $2 AND state_task = true
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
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
