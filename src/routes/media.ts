import type { FastifyInstance } from 'fastify';
import { speechRequestSchema } from '../schemas/media.js';
import { mediaService } from '../services/media-service.js';
import { sendNotFound, sendValidationError } from '../utils/http.js';

export async function registerMediaRoutes(app: FastifyInstance) {
  app.post('/v1/messages/:id/audio', async (request, reply) => {
    const params = request.params as { id: string };
    const parsed = speechRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return sendValidationError(reply, parsed.error);
    }

    const response = await mediaService.generateSpeech(params.id, parsed.data);
    if (!response) {
      return sendNotFound(reply, 'Assistant message not found.');
    }

    return response;
  });

  app.post('/v1/messages/:id/image', async (_request, reply) =>
    reply.status(501).send({
      error: {
        code: 'MEDIA_TYPE_RESERVED',
        message: 'Image generation is reserved for a future version.'
      }
    })
  );

  app.post('/v1/messages/:id/video', async (_request, reply) =>
    reply.status(501).send({
      error: {
        code: 'MEDIA_TYPE_RESERVED',
        message: 'Video generation is reserved for a future version.'
      }
    })
  );
}
