// Punto de entrada: arranca el servidor y revisa la conexión a la base de datos
import { createApp } from './app';
import { env } from './config/env';
import { checkDbConnectionWithTimeout } from './config/db';
import { startSessionScheduler } from './modules/sessions';

// Crea la aplicación usando la verificación real de la base de datos
const app = createApp(() => checkDbConnectionWithTimeout());

// Levanta el servidor en el puerto configurado
const server = app.listen(env.port, () => {
  console.log(`Server started successfully on http://localhost:${env.port}`);
  // Completa las sesiones vencidas aunque el frontend esté cerrado
  startSessionScheduler();
});

// Si el servidor no puede arrancar (por ejemplo, el puerto está ocupado), muestra el error y se cierra
server.on('error', (error) => {
  console.error('Server failed to start:', error.message);
  process.exit(1);
});

// Revisa la base de datos al arrancar, sin bloquear el servidor
checkDbConnectionWithTimeout().then((isConnected) => {
  if (isConnected) {
    console.log('Database connection successful');
  } else {
    console.error('Database connection failed: check DB_* values in backend/.env');
  }
});
