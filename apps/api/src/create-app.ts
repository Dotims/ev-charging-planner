import swagger from '@fastify/swagger';
import apiReference from '@scalar/fastify-api-reference';
import Fastify from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { chargerRoutes } from './chargers/chargers.routes.js';
import type { Db } from './db/pool.js';
import type { CarbonClient } from './energy/carbon-client.js';
import { energyRoutes } from './energy/energy.routes.js';
import { createEnergyService } from './energy/energy.service.js';
import { errorHandler } from './http/errors.js';
import { reservationRoutes } from './reservations/reservations.routes.js';
import { createReservationService } from './reservations/reservations.service.js';

export interface AppDeps {
  db: Db;
  carbon: CarbonClient;
  now?: () => Date;
  logger?: boolean;
}

export function createApp({ db, carbon, now = () => new Date(), logger = false }: AppDeps) {
  const app = Fastify({ logger }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      error: { code: 'NOT_FOUND', message: `No route for ${request.method} ${request.url}` },
    }),
  );

  app.register(swagger, {
    openapi: {
      info: {
        title: 'EV Charging Planner API',
        version: '1.0.0',
        description:
          'UK generation mix, the cleanest time to charge and charger reservations. All times are UTC in ISO 8601; days are UK calendar days.',
      },
      tags: [{ name: 'energy' }, { name: 'chargers' }, { name: 'reservations' }],
    },
    transform: jsonSchemaTransform,
  });
  app.register(apiReference, { routePrefix: '/docs' });

  app.get('/', { schema: { hide: true } }, (_request, reply) => reply.redirect('/docs'));
  app.get('/api/health', { schema: { tags: ['health'] } }, async () => ({ status: 'ok' }));

  app.register(energyRoutes, { energy: createEnergyService({ carbon, now }) });
  app.register(chargerRoutes, { db });
  app.register(reservationRoutes, { reservations: createReservationService({ db, now }) });

  return app;
}
