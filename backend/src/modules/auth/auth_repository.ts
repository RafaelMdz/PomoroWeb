// Consultas SQL de la tabla app_user (solo se usan desde el servicio del módulo)
import { pool } from '../../config/db';
import type { User, UserRow, UserWithPassword } from './auth_types';

// Convierte una fila de PostgreSQL al formato público de usuario
const mapRowToUser = (row: UserRow): User => ({
  id: Number(row.id),
  email: row.email,
  username: row.username,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// Convierte una fila con password_hash al formato interno para validar el login
const mapRowToUserWithPassword = (row: UserRow): UserWithPassword => ({
  ...mapRowToUser(row),
  passwordHash: row.password_hash ?? '',
});

const authRepository = {
  // Crea un usuario nuevo en app_user y devuelve sus datos públicos
  createUser: async (email: string, username: string, passwordHash: string): Promise<User> => {
    const result = await pool.query<UserRow>(
      `INSERT INTO app_user (email, username, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, username, created_at, updated_at`,
      [email, username, passwordHash]
    );
    return mapRowToUser(result.rows[0]);
  },

  // Busca un usuario activo por correo o por nombre de usuario (sin importar mayúsculas)
  findActiveByIdentifier: async (identifier: string): Promise<UserWithPassword | null> => {
    const result = await pool.query<UserRow>(
      `SELECT id, email, username, password_hash, created_at, updated_at
       FROM app_user
       WHERE state_user = true
         AND (LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1))
       LIMIT 1`,
      [identifier]
    );
    return result.rows[0] ? mapRowToUserWithPassword(result.rows[0]) : null;
  },

  // Desactiva la cuenta y todas sus tareas en una sola consulta atómica. Devuelve true si existía
  softDeleteAccount: async (userId: number): Promise<boolean> => {
    const result = await pool.query(
      `WITH deactivated_user AS (
         UPDATE app_user
         SET state_user = false
         WHERE id = $1 AND state_user = true
         RETURNING id
       ),
       deactivated_tasks AS (
         UPDATE task
         SET state_task = false
         WHERE user_id IN (SELECT id FROM deactivated_user) AND state_task = true
       ),
       cancelled_sessions AS (
         UPDATE focus_session
         SET status = 'cancelled', ended_at = now()
         WHERE user_id IN (SELECT id FROM deactivated_user)
           AND status IN ('running', 'paused')
       )
       SELECT id FROM deactivated_user`,
      [userId]
    );
    return result.rows.length > 0;
  },
};

export default authRepository;
