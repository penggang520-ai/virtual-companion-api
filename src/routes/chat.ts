import type { FastifyInstance } from 'fastify';
import { chatRequestSchema, proactiveEventSchema, switchVariantSchema } from '../schemas/chat.js';
import { chatService } from '../services/chat-service.js';
import { sendNotFound, sendValidationError } from '../utils/http.js';

export async function registerChatRoutes(app: FastifyInstance) {
  app.get('/v1/conversations/:id/messages', async (request, reply) => {
    const params = request.params as { id: string };
    const response = await chatService.listMessages(params.id);
    if (!response) {
      return sendNotFound(reply, 'Conversation not found.');
    }

    return response;
  });

  app.delete('/v1/conversations/:id/messages', async (request, reply) => {
    const params = request.params as { id: string };
    const response = await chatService.clearMessages(params.id);
    if (!response) {
      return sendNotFound(reply, 'Conversation not found.');
    }

    return response;
  });

  app.post('/v1/chat', async (request, reply) => {
    const parsed = chatRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendValidationError(reply, parsed.error);
    }

    const response = await chatService.respond(parsed.data);
    if (!response) {
      return sendNotFound(reply, 'Character not found.');
    }

    return response;
  });

  app.post('/v1/conversations/:id/switch-variant', async (request, reply) => {
    const params = request.params as { id: string };
    const parsed = switchVariantSchema.safeParse({
      ...(request.body as Record<string, unknown>),
      conversation_id: params.id
    });

    if (!parsed.success) {
      return sendValidationError(reply, parsed.error);
    }

    const response = await chatService.switchVariant(parsed.data);
    if (!response) {
      return sendNotFound(reply, 'Character not found.');
    }

    return response;
  });

  app.post('/v1/conversations/:id/proactive', async (request, reply) => {
    const params = request.params as { id: string };
    const parsed = proactiveEventSchema.safeParse({
      ...(request.body as Record<string, unknown>),
      conversation_id: params.id
    });

    if (!parsed.success) {
      return sendValidationError(reply, parsed.error);
    }

    const response = await chatService.proactive(parsed.data);
    if (!response) {
      return sendNotFound(reply, 'Character not found.');
    }

    return response;
  });
}
