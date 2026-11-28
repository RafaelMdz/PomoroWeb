// Conexión a PostgreSQL y verificación de que la base de datos responde
import { Pool } from 'pg';
import { env } from './env';
import { withTimeout } from '../shared/utils/http_response';

// Tiempo máximo (en ms) para considerar que la base de datos no responde
export const HEALTH_CHECK_TIMEOUT_MS = 5000;

// Límites del pool: pocas conexiones reutilizadas atienden muchas peticiones a la vez
const POOL_MAX_CONNECTIONS = 25;
const POOL_IDLE_TIMEOUT_MS = 30000;
const POOL_CONNECTION_TIMEOUT_MS = 3000;

// Pool de conexiones: reutiliza conexiones abiertas en vez de crear una nueva en cada consulta
export const pool = new Pool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  // Máximo de conexiones abiertas al mismo tiempo
  max: POOL_MAX_CONNECTIONS,
  // Cierra una conexión que lleva este tiempo sin usarse
  idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
  // Si no hay conexión disponible en este tiempo, la consulta falla en vez de esperar para siempre
  connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
});

// Evita que el proceso se caiga si PostgreSQL se apaga mientras hay conexiones abiertas
pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

// Ejecuta una consulta de prueba y devuelve true si responde a tiempo, o false si falla o tarda demasiado
export const checkDbConnectionWithTimeout = async (
  timeoutMs: number = HEALTH_CHECK_TIMEOUT_MS,
  runQuery: () => Promise<unknown> = () => pool.query('SELECT 1')
): Promise<boolean> => {
  try {
    await withTimeout(runQuery(), timeoutMs);
    return true;
  } catch {
    return false;
  }
};
