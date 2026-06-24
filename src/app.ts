import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import Fastify from 'fastify';
import { registerAuth } from './plugins/auth.js';
import { registerCharacterRoutes } from './routes/characters.js';
import { registerChatRoutes } from './routes/chat.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerMediaRoutes } from './routes/media.js';

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug'
    }
  });

  await app.register(helmet);
  await app.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-api-key', 'Authorization']
  });
  await registerAuth(app);

  await registerHealthRoutes(app);
  await registerCharacterRoutes(app);
  await registerChatRoutes(app);
  await registerMediaRoutes(app);

  return app;
}
