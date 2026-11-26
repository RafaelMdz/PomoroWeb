import app from './app';
import { env } from './config/env';
import { checkDbConnection } from './config/db';

const startServer = async () => {
  await checkDbConnection();

  app.listen(env.port, () => {
    console.log(`🚀 Servidor Backend corriendo en http://localhost:${env.port}`);
  });
};

startServer();
