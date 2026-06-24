import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { apiKeys, env } from '../config/env.js';

const PUBLIC_ROUTES = new Set(['/health']);

export async function registerAuth(app: FastifyInstance) {
  app.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.method === 'OPTIONS') {
      return;
    }

    if (env.NODE_ENV === 'test' || PUBLIC_ROUTES.has(request.routeOptions.url ?? request.url)) {
      return;
    }

    const apiKey = request.headers['x-api-key'];
    const bearer = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if ((typeof apiKey === 'string' && apiKeys.has(apiKey)) || (bearer && apiKeys.has(bearer))) {
      return;
    }

    return reply.status(401).send({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing or invalid API key.'
      }
    });
  });
}
