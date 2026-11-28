import { HOUR_MS, isOnSlotGrid } from '../time.js';

export const MIN_HOURS = 1;
export const MAX_HOURS = 6;

export type RuleViolation = 'INVALID_DURATION' | 'START_NOT_ON_GRID' | 'START_IN_PAST';
export type ReservationStatus = 'upcoming' | 'in_progress' | 'finished' | 'cancelled';

interface TimeRange {
  start: Date;
  end: Date;
}

export function checkNewReservation(start: Date, hours: number, now: Date): RuleViolation | null {
  if (!Number.isInteger(hours) || hours < MIN_HOURS || hours > MAX_HOURS) return 'INVALID_DURATION';
  if (!isOnSlotGrid(start)) return 'START_NOT_ON_GRID';
  if (start.getTime() < now.getTime()) return 'START_IN_PAST';
  return null;
}

export function reservationEnd(start: Date, hours: number): Date {
  return new Date(start.getTime() + hours * HOUR_MS);
}

export function reservationStatus(
  reservation: TimeRange & { cancelledAt: Date | null },
  now: Date,
): ReservationStatus {
  if (reservation.cancelledAt) return 'cancelled';
  if (now < reservation.start) return 'upcoming';
  if (now < reservation.end) return 'in_progress';
  return 'finished';
}

// Busy ranges must be sorted by start. Returns the earliest start from `from` on where the booking fits.
export function firstFreeStart(busy: TimeRange[], from: Date, durationMs: number): Date {
  let candidate = from.getTime();
  for (const range of busy) {
    if (range.start.getTime() >= candidate + durationMs) break;
    if (range.end.getTime() > candidate) candidate = range.end.getTime();
  }
  return new Date(candidate);
}
