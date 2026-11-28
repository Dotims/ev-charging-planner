import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { errorResponseSchema } from '../http/errors.js';
import type { EnergyService } from './energy.service.js';

const CACHE_HEADER = 'public, s-maxage=300, stale-while-revalidate=600';

const forecastMeta = {
  timezone: z.string(),
  generatedAt: z.iso.datetime(),
  stale: z.boolean().describe('True when the API is down and an older forecast is served'),
};

const dailyMixResponse = z.object({
  ...forecastMeta,
  cleanest: z.iso.date().nullable().describe('Date of the cleanest day with enough data'),
  days: z.array(
    z.object({
      label: z.enum(['today', 'tomorrow', 'dayAfterTomorrow']),
      date: z.iso.date(),
      slots: z.object({ available: z.number().int(), expected: z.number().int() }),
      dataFrom: z.iso.datetime().nullable(),
      dataUntil: z.iso.datetime().nullable(),
      cleanShare: z.number().nullable(),
      mix: z
        .array(z.object({ fuel: z.string(), share: z.number(), clean: z.boolean() }))
        .nullable(),
    }),
  ),
});

const timelineResponse = z.object({
  ...forecastMeta,
  slots: z.array(
    z.object({ from: z.iso.datetime(), to: z.iso.datetime(), cleanShare: z.number() }),
  ),
});

const bestWindowQuery = z.object({
  hours: z.coerce.number().int().min(1).max(6).describe('Charging time in full hours'),
});

const bestWindowResponse = z.object({
  ...forecastMeta,
  hours: z.number().int(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  cleanShare: z.number(),
  averageCleanShare: z.number().describe('Average over all searched slots, for comparison'),
  searched: z.object({ from: z.iso.datetime(), until: z.iso.datetime() }),
});

export const energyRoutes: FastifyPluginAsyncZod<{ energy: EnergyService }> = async (
  app,
  { energy },
) => {
  app.get(
    '/api/energy/daily-mix',
    {
      schema: {
        tags: ['energy'],
        summary: 'Average generation mix and clean share for today, tomorrow and the day after',
        response: { 200: dailyMixResponse, 502: errorResponseSchema },
      },
    },
    async (_request, reply) => {
      reply.header('Cache-Control', CACHE_HEADER);
      return energy.dailyMix();
    },
  );

  app.get(
    '/api/energy/timeline',
    {
      schema: {
        tags: ['energy'],
        summary: 'Clean energy share in every half hour of the three days',
        response: { 200: timelineResponse, 502: errorResponseSchema },
      },
    },
    async (_request, reply) => {
      reply.header('Cache-Control', CACHE_HEADER);
      return energy.timeline();
    },
  );

  app.get(
    '/api/energy/best-window',
    {
      schema: {
        tags: ['energy'],
        summary: 'Cleanest charging window in the next 48 hours',
        querystring: bestWindowQuery,
        response: {
          200: bestWindowResponse,
          400: errorResponseSchema,
          404: errorResponseSchema,
          502: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      reply.header('Cache-Control', CACHE_HEADER);
      return energy.bestWindow(request.query.hours);
    },
  );
};
