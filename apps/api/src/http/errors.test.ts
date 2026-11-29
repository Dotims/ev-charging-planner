import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../create-app.js';
import type { Db } from '../db/pool.js';

const carbon = { getGeneration: async () => [] };
const apps: ReturnType<typeof createApp>[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function appFailingWith(error: Error) {
  const db = {
    query: async () => {
      throw error;
    },
  } as unknown as Db;
  const app = createApp({ db, carbon });
  apps.push(app);
  return app;
}

describe('database errors', () => {
  it('answers 503 when the database cannot be reached', async () => {
    const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), {
      code: 'ECONNREFUSED',
    });
    const response = await appFailingWith(refused).inject({ url: '/api/chargers' });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('keeps 500 for a query that fails on a working database', async () => {
    const missing = Object.assign(new Error('relation "chargers" does not exist'), {
      code: '42P01',
    });
    const response = await appFailingWith(missing).inject({ url: '/api/chargers' });
    expect(response.statusCode).toBe(500);
    expect(response.json().error.code).toBe('INTERNAL_ERROR');
  });
});
