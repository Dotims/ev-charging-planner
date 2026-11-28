import { loadConfig } from './config.js';
import { createApp } from './create-app.js';
import { createPool } from './db/pool.js';
import { createCarbonClient } from './energy/carbon-client.js';

const config = loadConfig();
const app = await createApp({
  db: createPool(config.DATABASE_URL),
  carbon: createCarbonClient({ baseUrl: config.CARBON_API_URL }),
  logger: true,
});

await app.listen({ host: '0.0.0.0', port: config.PORT });
