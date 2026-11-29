import type { FastifyInstance } from 'fastify';
import { loadConfig } from './config.js';
import { createApp } from './create-app.js';
import { createPool } from './db/pool.js';
import { createCarbonClient } from './energy/carbon-client.js';

const config = loadConfig();
const app: FastifyInstance = createApp({
  db: createPool(config.DATABASE_URL),
  carbon: createCarbonClient({ baseUrl: config.CARBON_API_URL }),
  logger: true,
});

app.listen({ host: '0.0.0.0', port: config.PORT }, (error) => {
  if (error) {
    app.log.error(error);
    process.exit(1);
  }
});
