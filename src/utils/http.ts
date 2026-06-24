import type { FastifyReply } from 'fastify';
import type { ZodError } from 'zod';

export function sendValidationError(reply: FastifyReply, error: ZodError) {
  return reply.status(400).send({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request body.',
      issues: error.issues
    }
  });
}

export function sendNotFound(reply: FastifyReply, message: string) {
  return reply.status(404).send({
    error: {
      code: 'NOT_FOUND',
      message
    }
  });
}
