import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createApp } from '../src/create-app.js';

const NOW = new Date('2026-11-29T09:10:00Z');
const ME = '7c3f6c1e-2b4a-4d8e-9f10-1a2b3c4d5e6f';
const OTHER = '0b6f2a9e-5c3d-4e1f-8a7b-9c0d1e2f3a4b';

const pool = new pg.Pool({ connectionString: inject('databaseUrl') });
let app: Awaited<ReturnType<typeof createApp>>;

beforeAll(async () => {
  app = await createApp({ db: pool, carbon: { getGeneration: async () => [] }, now: () => NOW });
});
afterAll(async () => {
  await app.close();
  await pool.end();
});
beforeEach(async () => {
  await pool.query('TRUNCATE reservations');
});

function book(clientId: string, body: { chargerId: number; start: string; hours: number }) {
  return app.inject({
    method: 'POST',
    url: '/api/reservations',
    headers: { 'x-client-id': clientId },
    payload: body,
  });
}

describe('creating a reservation', () => {
  it('saves it and returns it with its end and status', async () => {
    const response = await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      chargerId: 1,
      start: '2026-11-30T10:00:00.000Z',
      end: '2026-11-30T12:00:00.000Z',
      hours: 2,
      status: 'upcoming',
      mine: true,
    });
    const { rows } = await pool.query('SELECT count(*)::int AS count FROM reservations');
    expect(rows[0].count).toBe(1);
  });

  it('accepts a start given with a UTC offset', async () => {
    const response = await book(ME, { chargerId: 1, start: '2026-11-30T11:00:00+01:00', hours: 1 });
    expect(response.json().start).toBe('2026-11-30T10:00:00.000Z');
  });

  it('refuses an overlapping booking of the same charger and suggests alternatives', async () => {
    await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 });
    await book(ME, { chargerId: 1, start: '2026-11-30T13:00:00Z', hours: 1 });
    await book(ME, { chargerId: 2, start: '2026-11-30T11:00:00Z', hours: 1 });

    const response = await book(OTHER, { chargerId: 1, start: '2026-11-30T11:00:00Z', hours: 2 });
    expect(response.statusCode).toBe(409);
    expect(response.json().error).toMatchObject({
      code: 'SLOT_TAKEN',
      details: {
        conflicts: [{ start: '2026-11-30T10:00:00.000Z', end: '2026-11-30T12:00:00.000Z' }],
        nextFreeStart: '2026-11-30T14:00:00.000Z',
        freeChargerIds: [3, 4],
      },
    });
  });

  it('allows back-to-back bookings and the same time on another charger', async () => {
    await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 });
    expect(
      (await book(OTHER, { chargerId: 1, start: '2026-11-30T12:00:00Z', hours: 1 })).statusCode,
    ).toBe(201);
    expect(
      (await book(OTHER, { chargerId: 1, start: '2026-11-30T09:00:00Z', hours: 1 })).statusCode,
    ).toBe(201);
    expect(
      (await book(OTHER, { chargerId: 2, start: '2026-11-30T10:00:00Z', hours: 2 })).statusCode,
    ).toBe(201);
  });

  it('lets only one of two simultaneous requests for the same slot through', async () => {
    const attempts = await Promise.all(
      [ME, OTHER, ME, OTHER].map((clientId) =>
        book(clientId, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 3 }),
      ),
    );
    expect(attempts.map((attempt) => attempt.statusCode).sort()).toEqual([201, 409, 409, 409]);
  });

  it.each([
    [{ chargerId: 1, start: '2026-11-29T09:00:00Z', hours: 1 }, 400, 'START_IN_PAST'],
    [{ chargerId: 1, start: '2026-11-30T10:15:00Z', hours: 1 }, 400, 'START_NOT_ON_GRID'],
    [{ chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 7 }, 400, 'VALIDATION_ERROR'],
    [{ chargerId: 1, start: 'tomorrow', hours: 1 }, 400, 'VALIDATION_ERROR'],
    [{ chargerId: 99, start: '2026-11-30T10:00:00Z', hours: 1 }, 404, 'CHARGER_NOT_FOUND'],
  ])('rejects %o with %i %s', async (body, status, code) => {
    const response = await book(ME, body);
    expect(response.statusCode).toBe(status);
    expect(response.json().error.code).toBe(code);
  });

  it('needs a client id', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/reservations',
      payload: { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 1 },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.details.issues[0].field).toBe('headers.x-client-id');
  });
});

describe('listing reservations', () => {
  it('shows everyone in the calendar but marks only mine', async () => {
    await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 });
    await book(OTHER, { chargerId: 2, start: '2026-11-30T10:00:00Z', hours: 1 });
    await book(OTHER, { chargerId: 2, start: '2026-12-05T10:00:00Z', hours: 1 });

    const response = await app.inject({
      url: '/api/reservations?from=2026-11-30T00:00:00Z&to=2026-12-01T00:00:00Z',
      headers: { 'x-client-id': ME },
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.json().reservations.map((r: { mine: boolean }) => r.mine)).toEqual([
      true,
      false,
    ]);
  });

  it('lists my reservations only, cancelled ones included', async () => {
    const mine = (await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 })).json();
    await book(OTHER, { chargerId: 2, start: '2026-11-30T10:00:00Z', hours: 1 });
    await app.inject({
      method: 'DELETE',
      url: `/api/reservations/${mine.id}`,
      headers: { 'x-client-id': ME },
    });

    const response = await app.inject({
      url: '/api/reservations/mine',
      headers: { 'x-client-id': ME },
    });
    expect(response.json().reservations).toMatchObject([{ id: mine.id, status: 'cancelled' }]);
  });

  it('rejects a reversed range', async () => {
    const response = await app.inject(
      '/api/reservations?from=2026-12-01T00:00:00Z&to=2026-11-30T00:00:00Z',
    );
    expect(response.statusCode).toBe(400);
  });
});

describe('cancelling a reservation', () => {
  it('frees the slot for someone else', async () => {
    const mine = (await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 })).json();
    const cancel = await app.inject({
      method: 'DELETE',
      url: `/api/reservations/${mine.id}`,
      headers: { 'x-client-id': ME },
    });
    expect(cancel.statusCode).toBe(204);
    expect(
      (await book(OTHER, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 })).statusCode,
    ).toBe(201);
  });

  it('is not possible for another client', async () => {
    const mine = (await book(ME, { chargerId: 1, start: '2026-11-30T10:00:00Z', hours: 2 })).json();
    const response = await app.inject({
      method: 'DELETE',
      url: `/api/reservations/${mine.id}`,
      headers: { 'x-client-id': OTHER },
    });
    expect(response.statusCode).toBe(404);
  });

  it('is not possible once the reservation has started', async () => {
    await pool.query(
      `INSERT INTO reservations (id, charger_id, owner_id, starts_at, ends_at)
       VALUES ('11111111-2222-4333-8444-555555555555', 1, $1, '2026-11-29T09:00:00Z', '2026-11-29T11:00:00Z')`,
      [ME],
    );
    const response = await app.inject({
      method: 'DELETE',
      url: '/api/reservations/11111111-2222-4333-8444-555555555555',
      headers: { 'x-client-id': ME },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('ALREADY_STARTED');
  });
});

describe('the database itself', () => {
  it('rejects an overlap and a non-hour length even without the API', async () => {
    const insert = (start: string, end: string) =>
      pool.query(
        `INSERT INTO reservations (charger_id, owner_id, starts_at, ends_at) VALUES (1, $1, $2, $3)`,
        [ME, start, end],
      );
    await insert('2026-11-30T10:00:00Z', '2026-11-30T12:00:00Z');
    await expect(insert('2026-11-30T11:00:00Z', '2026-11-30T12:00:00Z')).rejects.toMatchObject({
      code: '23P01',
    });
    await expect(insert('2026-11-30T14:00:00Z', '2026-11-30T15:30:00Z')).rejects.toMatchObject({
      code: '23514',
    });
    await expect(insert('2026-11-30T14:00:00Z', '2026-11-30T21:00:00Z')).rejects.toMatchObject({
      code: '23514',
    });
  });
});
