import { describe, expect, it } from 'vitest';
import { checkNewReservation, firstFreeStart, reservationStatus } from './reservation-rules.js';

const NOW = new Date('2026-11-29T10:10:00Z');
const at = (iso: string) => new Date(iso);

describe('checkNewReservation', () => {
  it('accepts a future start on the half-hour grid for 1 to 6 hours', () => {
    expect(checkNewReservation(at('2026-11-29T10:30:00Z'), 1, NOW)).toBeNull();
    expect(checkNewReservation(at('2026-11-30T00:00:00Z'), 6, NOW)).toBeNull();
  });

  it('rejects a start in the past', () => {
    expect(checkNewReservation(at('2026-11-29T10:00:00Z'), 2, NOW)).toBe('START_IN_PAST');
  });

  it('rejects a start off the half-hour grid', () => {
    expect(checkNewReservation(at('2026-11-29T11:15:00Z'), 2, NOW)).toBe('START_NOT_ON_GRID');
  });

  it.each([0, 7, 2.5, -1])('rejects %s hours', (hours) => {
    expect(checkNewReservation(at('2026-11-29T11:00:00Z'), hours, NOW)).toBe('INVALID_DURATION');
  });
});

describe('reservationStatus', () => {
  const booking = {
    start: at('2026-11-29T11:00:00Z'),
    end: at('2026-11-29T13:00:00Z'),
    cancelledAt: null,
  };

  it('follows the clock', () => {
    expect(reservationStatus(booking, at('2026-11-29T10:59:00Z'))).toBe('upcoming');
    expect(reservationStatus(booking, at('2026-11-29T11:00:00Z'))).toBe('in_progress');
    expect(reservationStatus(booking, at('2026-11-29T13:00:00Z'))).toBe('finished');
  });

  it('is cancelled whatever the time', () => {
    expect(reservationStatus({ ...booking, cancelledAt: NOW }, NOW)).toBe('cancelled');
  });
});

describe('firstFreeStart', () => {
  const hours = (count: number) => count * 60 * 60 * 1000;
  const busy = [
    { start: at('2026-11-29T10:00:00Z'), end: at('2026-11-29T12:00:00Z') },
    { start: at('2026-11-29T13:00:00Z'), end: at('2026-11-29T14:00:00Z') },
  ];

  it('moves past bookings until the requested length fits', () => {
    expect(firstFreeStart(busy, at('2026-11-29T11:00:00Z'), hours(1)).toISOString()).toBe(
      '2026-11-29T12:00:00.000Z',
    );
    expect(firstFreeStart(busy, at('2026-11-29T11:00:00Z'), hours(2)).toISOString()).toBe(
      '2026-11-29T14:00:00.000Z',
    );
  });

  it('keeps the requested start when it is already free', () => {
    expect(firstFreeStart(busy, at('2026-11-29T08:00:00Z'), hours(2)).toISOString()).toBe(
      '2026-11-29T08:00:00.000Z',
    );
  });
});
