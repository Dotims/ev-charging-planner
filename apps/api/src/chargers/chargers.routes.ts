import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db/pool.js';
import { listChargers } from './chargers.repo.js';

export const chargerSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  name: z.string(),
  location: z.string(),
  powerKw: z.number().int(),
});

export const chargerRoutes: FastifyPluginAsyncZod<{ db: Db }> = async (app, { db }) => {
  app.get(
    '/api/chargers',
    {
      schema: {
        tags: ['chargers'],
        summary: 'All chargers that can be booked',
        response: { 200: z.object({ chargers: z.array(chargerSchema) }) },
      },
    },
    async (_request, reply) => {
      reply.header('Cache-Control', 'public, max-age=60');
      return { chargers: await listChargers(db) };
    },
  );
};
