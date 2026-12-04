const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);


require('dotenv').config();

const app = require('./src/app');
const { validateEnvironment, checkPostgres } = require('./src/config/db.postgres');
const { connectMongo, disconnectMongo, validateMongoEnvironment } = require('./src/config/db.mongo');

const required = [...validateEnvironment(), ...validateMongoEnvironment()];
if (required.length) {
  console.error(`\n[config] Faltan variables de entorno: ${required.join(', ')}`);
  console.error('[config] Copia .env.example como .env y completa las credenciales.\n');
  process.exitCode = 1;
} else {
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, () => {
    console.log(`[api] SanaMente escuchando en http://localhost:${port}`);
  });

  checkPostgres().catch((error) => {
    console.error(`[postgres] No disponible: ${error.message}`);
    console.warn('[postgres] El servidor sigue activo; las rutas SQL responderán con error controlado.');
  });

  connectMongo().catch((error) => {
    console.error(`[mongo] No disponible: ${error.message}`);
    console.warn('[mongo] El servidor sigue activo; las rutas NoSQL responderán 503.');
  });

  const shutdown = async (signal) => {
    console.log(`[api] ${signal}: cerrando servidor...`);
    server.close(async () => {
      await disconnectMongo();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (error) => console.error('[api] Error no capturado:', error));
  process.on('unhandledRejection', (error) => console.error('[api] Promesa rechazada:', error));
}
