import type { FastifyInstance } from 'fastify';
import { createCharacterSchema } from '../schemas/character.js';
import { characterService } from '../services/character-service.js';
import { sendNotFound, sendValidationError } from '../utils/http.js';

export async function registerCharacterRoutes(app: FastifyInstance) {
  app.post('/v1/characters', async (request, reply) => {
    const parsed = createCharacterSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendValidationError(reply, parsed.error);
    }

    const character = await characterService.create(parsed.data);
    return reply.status(201).send({ character });
  });

  app.get('/v1/characters', async () => ({
    characters: await characterService.list()
  }));

  app.get('/v1/characters/:id', async (request, reply) => {
    const params = request.params as { id: string };
    const character = await characterService.get(params.id);
    if (!character) {
      return sendNotFound(reply, 'Character not found.');
    }

    return { character };
  });
}
