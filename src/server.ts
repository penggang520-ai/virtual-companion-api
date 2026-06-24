import { buildApp } from './app.js';
import { env } from './config/env.js';

const app = await buildApp();

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  app.log.info({ host: env.HOST, port: env.PORT }, 'Virtual Companion API started');
} catch (error) {
  app.log.error(error, 'Failed to start server');
  process.exit(1);
}
