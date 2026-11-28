// Carga las variables del archivo .env en process.env
import dotenv from 'dotenv';

dotenv.config();

// Longitud mínima del secreto JWT para que las firmas sean difíciles de adivinar
const MIN_JWT_SECRET_LENGTH = 32;

// Lee el secreto JWT obligatorio; si falta o es muy corto, el servidor no arranca
const readJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET is missing or shorter than ${MIN_JWT_SECRET_LENGTH} characters: check backend/.env`
    );
  }
  return secret;
};

// Configuración del sistema leída desde las variables de entorno, con valores por defecto
export const env = {
  // Puerto donde escucha el servidor
  port: Number(process.env.PORT) || 4000,
  // Entorno de ejecución (development o production)
  nodeEnv: process.env.NODE_ENV || 'development',
  // Datos para conectarse a PostgreSQL
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'pomodoro_db',
  },
  // Configuración para los tokens de sesión (JWT). El secreto no tiene valor por defecto
  jwt: {
    secret: readJwtSecret(),
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  // Dirección del frontend permitida por CORS
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};
