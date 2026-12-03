// Consultas SQL de la tabla project aisladas por user_id
import { pool } from '../../config/db';
import type { Project, ProjectRow } from './project_types';

// Convierte una fila de PostgreSQL al formato de la aplicación
const mapRowToProject = (row: ProjectRow): Project => ({
  id: Number(row.id),
  name: row.name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const projectRepository = {
  // Lista los proyectos activos del usuario, en orden alfabético
  findAll: async (userId: number): Promise<Project[]> => {
    const result = await pool.query<ProjectRow>(
      `SELECT id, name, created_at, updated_at
       FROM project
       WHERE user_id = $1 AND state_project = true
       ORDER BY lower(name) ASC`,
      [userId]
    );
    return result.rows.map(mapRowToProject);
  },

  // Busca un proyecto activo del usuario por su id
  findById: async (userId: number, id: number): Promise<Project | null> => {
    const result = await pool.query<ProjectRow>(
      `SELECT id, name, created_at, updated_at
       FROM project
       WHERE id = $1 AND user_id = $2 AND state_project = true`,
      [id, userId]
    );
    return result.rows[0] ? mapRowToProject(result.rows[0]) : null;
  },

  // Guarda un proyecto nuevo asignado al usuario y devuelve el proyecto creado
  create: async (userId: number, name: string): Promise<Project> => {
    const result = await pool.query<ProjectRow>(
      `INSERT INTO project (user_id, name)
       VALUES ($1, $2)
       RETURNING id, name, created_at, updated_at`,
      [userId, name]
    );
    return mapRowToProject(result.rows[0]);
  },

  // Modifica el nombre de un proyecto activo del usuario
  update: async (userId: number, id: number, name: string): Promise<Project | null> => {
    const result = await pool.query<ProjectRow>(
      `UPDATE project
       SET name = $3
       WHERE id = $1 AND user_id = $2 AND state_project = true
       RETURNING id, name, created_at, updated_at`,
      [id, userId, name]
    );
    return result.rows[0] ? mapRowToProject(result.rows[0]) : null;
  },

  // Archiva el proyecto y desasigna sus tareas activas en una sola consulta atómica.
  // Devuelve true si el proyecto existía y pertenecía al usuario.
  archive: async (userId: number, id: number): Promise<boolean> => {
    const result = await pool.query<{ id: string }>(
      `WITH archived_project AS (
         UPDATE project
         SET state_project = false
         WHERE id = $1 AND user_id = $2 AND state_project = true
         RETURNING id
       ),
       detached_tasks AS (
         UPDATE task
         SET project_id = NULL
         WHERE project_id IN (SELECT id FROM archived_project)
           AND user_id = $2
           AND state_task = true
       )
       SELECT id FROM archived_project`,
      [id, userId]
    );
    return result.rows.length > 0;
  },
};

export default projectRepository;
