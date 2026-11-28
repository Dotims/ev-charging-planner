import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { errorResponseSchema } from '../http/errors.js';
import { HOUR_MS } from '../time.js';
import { MAX_HOURS, MIN_HOURS } from './reservation-rules.js';
import type { ReservationService } from './reservations.service.js';

const MAX_RANGE_MS = 62 * 24 * HOUR_MS;

const clientId = z.uuid().describe('Random id kept by the browser, it marks "my" reservations');

const reservationSchema = z.object({
  id: z.uuid(),
  chargerId: z.number().int(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  hours: z.number().int(),
  status: z.enum(['upcoming', 'in_progress', 'finished', 'cancelled']),
  mine: z.boolean(),
  createdAt: z.iso.datetime(),
});

const rangeQuery = z
  .object({
    from: z.iso.datetime({ offset: true }),
    to: z.iso.datetime({ offset: true }),
  })
  .refine((range) => Date.parse(range.from) < Date.parse(range.to), {
    message: '`from` must be before `to`',
    path: ['to'],
  })
  .refine((range) => Date.parse(range.to) - Date.parse(range.from) <= MAX_RANGE_MS, {
    message: 'The range can cover at most 62 days',
    path: ['to'],
  });

const createBody = z.object({
  chargerId: z.number().int().positive(),
  start: z.iso.datetime({ offset: true }).describe('On the hour or at half past, not in the past'),
  hours: z.number().int().min(MIN_HOURS).max(MAX_HOURS),
});

export const reservationRoutes: FastifyPluginAsyncZod<{
  reservations: ReservationService;
}> = async (app, { reservations }) => {
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
  });

  app.get(
    '/api/reservations',
    {
      schema: {
        tags: ['reservations'],
        summary: 'Active reservations of all chargers in a time range (for the calendar)',
        querystring: rangeQuery,
        headers: z.looseObject({ 'x-client-id': clientId.optional() }),
        response: {
          200: z.object({ reservations: z.array(reservationSchema) }),
          400: errorResponseSchema,
        },
      },
    },
    async (request) => ({
      reservations: await reservations.inRange(
        new Date(request.query.from),
        new Date(request.query.to),
        request.headers['x-client-id'],
      ),
    }),
  );

  app.get(
    '/api/reservations/mine',
    {
      schema: {
        tags: ['reservations'],
        summary: 'My reservations, including finished and cancelled ones',
        headers: z.looseObject({ 'x-client-id': clientId }),
        response: {
          200: z.object({ reservations: z.array(reservationSchema) }),
          400: errorResponseSchema,
        },
      },
    },
    async (request) => ({ reservations: await reservations.mine(request.headers['x-client-id']) }),
  );

  app.post(
    '/api/reservations',
    {
      schema: {
        tags: ['reservations'],
        summary: 'Book a charger',
        headers: z.looseObject({ 'x-client-id': clientId }),
        body: createBody,
        response: {
          201: reservationSchema,
          400: errorResponseSchema,
          404: errorResponseSchema,
          409: errorResponseSchema.describe(
            'SLOT_TAKEN: details hold the conflicts, the next free start and the free chargers',
          ),
        },
      },
    },
    async (request, reply) => {
      const created = await reservations.create({
        chargerId: request.body.chargerId,
        start: new Date(request.body.start),
        hours: request.body.hours,
        ownerId: request.headers['x-client-id'],
      });
      return reply.status(201).send(created);
    },
  );

  app.delete(
    '/api/reservations/:id',
    {
      schema: {
        tags: ['reservations'],
        summary: 'Cancel my reservation before it starts',
        params: z.object({ id: z.uuid() }),
        headers: z.looseObject({ 'x-client-id': clientId }),
        response: {
          204: z.null().describe('Cancelled'),
          404: errorResponseSchema,
          409: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      await reservations.cancel(request.params.id, request.headers['x-client-id']);
      return reply.status(204).send(null);
    },
  );
};
