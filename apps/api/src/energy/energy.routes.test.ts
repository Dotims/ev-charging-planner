import { afterEach, describe, expect, it, vi } from 'vitest';
import { slotsFrom } from '../../test/intervals.js';
import { createApp } from '../create-app.js';
import type { Db } from '../db/pool.js';
import type { CarbonClient, GenerationInterval } from './carbon-client.js';

const noDb = {
  query: async () => {
    throw new Error('This test has no database');
  },
} as unknown as Db;

// Saturday 29.11, 09:10 UK time. Tomorrow 01:00-04:00 is very clean; there is data until 01.12 09:00.
const NOW = new Date('2026-11-29T09:10:00Z');

function forecast(): GenerationInterval[] {
  const shares: number[] = Array.from({ length: 114 }, (_, slot) =>
    slot >= 50 && slot < 56 ? 90 : 50,
  );
  shares[16] = 99;
  return [
    ...slotsFrom('2026-11-28T23:30:00Z', [100]),
    ...slotsFrom('2026-11-29T00:00:00Z', shares),
  ];
}

async function appWith(carbon: CarbonClient, clock = () => NOW) {
  const app = await createApp({ db: noDb, carbon, now: () => clock() });
  apps.push(app);
  return app;
}

const apps: Awaited<ReturnType<typeof createApp>>[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('GET /api/energy/daily-mix', () => {
  it('returns three UK days, marks the partial one and picks the cleanest complete day', async () => {
    const app = await appWith({ getGeneration: async () => forecast() });
    const response = await app.inject('/api/energy/daily-mix');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toContain('s-maxage=300');

    const body = response.json();
    expect(body.days.map((day: { label: string }) => day.label)).toEqual([
      'today',
      'tomorrow',
      'dayAfterTomorrow',
    ]);
    expect(body.days.map((day: { slots: { available: number } }) => day.slots.available)).toEqual([
      48, 48, 18,
    ]);
    expect(body.days[2].dataUntil).toBe('2026-12-01T09:00:00.000Z');
    expect(body.cleanest).toBe('2026-11-30');
    expect(body.days[1].cleanShare).toBe(55);
    expect(body.days[1].mix).toEqual([
      { fuel: 'wind', share: 55, clean: true },
      { fuel: 'gas', share: 45, clean: false },
    ]);
  });

  it('answers 502 when the API is down and nothing is cached', async () => {
    const app = await appWith({
      getGeneration: async () => {
        throw new Error('ECONNRESET');
      },
    });
    const response = await app.inject('/api/energy/daily-mix');
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe('UPSTREAM_UNAVAILABLE');
  });

  it('serves the last forecast marked as stale when a refresh fails', async () => {
    let clock = NOW;
    const getGeneration = vi
      .fn()
      .mockResolvedValueOnce(forecast())
      .mockRejectedValueOnce(new Error('timeout'));
    const app = await appWith({ getGeneration }, () => clock);

    expect((await app.inject('/api/energy/daily-mix')).json().stale).toBe(false);
    clock = new Date(NOW.getTime() + 11 * 60 * 1000);
    const response = await app.inject('/api/energy/daily-mix');
    expect(response.statusCode).toBe(200);
    expect(response.json().stale).toBe(true);
    expect(getGeneration).toHaveBeenCalledTimes(2);
  });

  it('calls the API once for requests that come together', async () => {
    const getGeneration = vi.fn(async () => forecast());
    const app = await appWith({ getGeneration });
    await Promise.all([
      app.inject('/api/energy/daily-mix'),
      app.inject('/api/energy/timeline'),
      app.inject('/api/energy/best-window?hours=2'),
    ]);
    expect(getGeneration).toHaveBeenCalledTimes(1);
  });
});

describe('GET /api/energy/timeline', () => {
  it('lists every half hour of the three days', async () => {
    const app = await appWith({ getGeneration: async () => forecast() });
    const body = (await app.inject('/api/energy/timeline')).json();
    expect(body.slots).toHaveLength(114);
    expect(body.slots[0]).toEqual({
      from: '2026-11-29T00:00:00.000Z',
      to: '2026-11-29T00:30:00.000Z',
      cleanShare: 50,
    });
  });
});

describe('GET /api/energy/best-window', () => {
  it('finds the cleanest window in the next 48 hours, ignoring the past', async () => {
    const app = await appWith({ getGeneration: async () => forecast() });
    const response = await app.inject('/api/energy/best-window?hours=3');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      hours: 3,
      start: '2026-11-30T01:00:00.000Z',
      end: '2026-11-30T04:00:00.000Z',
      cleanShare: 90,
      searched: { from: '2026-11-29T09:30:00.000Z', until: '2026-12-01T09:10:00.000Z' },
    });
    expect(response.json().averageCleanShare).toBeLessThan(90);
  });

  it.each(['0', '7', '2.5', 'abc'])('rejects hours=%s', async (hours) => {
    const app = await appWith({ getGeneration: async () => forecast() });
    const response = await app.inject(`/api/energy/best-window?hours=${hours}`);
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(response.json().error.details.issues[0].field).toBe('querystring.hours');
  });

  it('answers 404 when the forecast is too short for the window', async () => {
    const app = await appWith({
      getGeneration: async () => slotsFrom('2026-11-29T09:30:00Z', [50, 60, 70]),
    });
    const response = await app.inject('/api/energy/best-window?hours=2');
    expect(response.statusCode).toBe(404);
    expect(response.json().error).toMatchObject({
      code: 'NO_WINDOW',
      details: { hours: 2, availableSlots: 3 },
    });
  });
});
