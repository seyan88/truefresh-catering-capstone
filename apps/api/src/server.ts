import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { buildApp } from './app.js';

const env = loadEnv();
const logger = createLogger(env, true);
const { app, close } = await buildApp(env, { logger: true });

const server = app.listen(env.PORT, '0.0.0.0', () => {
  logger.info(
    { port: env.PORT, engine: 'express@5', publicOrigin: env.PUBLIC_ORIGIN },
    'True Fresh Catering Express Server ready',
  );
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Shutting down Express server gracefully...');
  server.close(async () => {
    await close();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
