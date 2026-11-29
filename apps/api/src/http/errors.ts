import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { z } from 'zod';

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

// Codes pg gives when it cannot reach or log in to the database, as opposed to a failed query.
const DATABASE_DOWN = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  '28000',
  '28P01',
  '3D000',
  '57P01',
  '57P03',
]);

export function isDatabaseDown(error: { code?: unknown; message?: unknown }): boolean {
  return (
    DATABASE_DOWN.has(String(error.code)) ||
    /timeout exceeded when trying to connect|Connection terminated/.test(String(error.message))
  );
}

export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof AppError) {
    if (error.statusCode >= 500) request.log.error({ err: error.cause ?? error }, error.message);
    return reply
      .status(error.statusCode)
      .send({ error: { code: error.code, message: error.message, details: error.details } });
  }
  if (hasZodFastifySchemaValidationErrors(error)) {
    const issues = error.validation.map((issue) => ({
      field: [error.validationContext, ...issue.instancePath.split('/').filter(Boolean)].join('.'),
      message: issue.message,
    }));
    return reply.status(400).send({
      error: { code: 'VALIDATION_ERROR', message: 'The request is invalid', details: { issues } },
    });
  }
  if (error.statusCode && error.statusCode < 500) {
    return reply
      .status(error.statusCode)
      .send({ error: { code: 'BAD_REQUEST', message: error.message } });
  }
  request.log.error(error);
  if (isDatabaseDown(error)) {
    return reply.status(503).send({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not reachable' },
    });
  }
  return reply
    .status(500)
    .send({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
}
