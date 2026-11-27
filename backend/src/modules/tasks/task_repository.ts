// Consultas SQL de la tabla task (solo se usan desde el servicio del módulo)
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
  // Lista las tareas activas (no borradas), de la más antigua a la más nueva
  findAll: async (): Promise<Task[]> => {
    const result = await pool.query<TaskRow>(
      `SELECT id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at
       FROM task
       WHERE state_task = true
       ORDER BY created_at ASC`
    );
    return result.rows.map(mapRowToTask);
  },

  // Guarda una tarea nueva y devuelve la tarea creada
  create: async (title: string, estimatedPomodoros: number): Promise<Task> => {
    const result = await pool.query<TaskRow>(
      `INSERT INTO task (title, estimated_pomodoros)
       VALUES ($1, $2)
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
      [title, estimatedPomodoros]
    );
    return mapRowToTask(result.rows[0]);
  },

  // Marca o desmarca una tarea como terminada
  setCompleted: async (id: number, isCompleted: boolean): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `UPDATE task
       SET is_completed = $2
       WHERE id = $1 AND state_task = true
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
      [id, isCompleted]
    );
    return firstTaskOrNull(result.rows);
  },

  // Suma un pomodoro completado a la tarea
  incrementCompletedPomodoros: async (id: number): Promise<Task | null> => {
    const result = await pool.query<TaskRow>(
      `UPDATE task
       SET completed_pomodoros = completed_pomodoros + 1
       WHERE id = $1 AND state_task = true
       RETURNING id, title, estimated_pomodoros, completed_pomodoros, is_completed, created_at, updated_at`,
      [id]
    );
    return firstTaskOrNull(result.rows);
  },

  // Borrado lógico: la tarea queda con state_task = false. Devuelve true si la tarea existía
  softDelete: async (id: number): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE task
       SET state_task = false
       WHERE id = $1 AND state_task = true`,
      [id]
    );
    return (result.rowCount ?? 0) > 0;
  },
};

export default taskRepository;
