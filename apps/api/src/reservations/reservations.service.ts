import { findCharger, listFreeChargers } from '../chargers/chargers.repo.js';
import type { Db } from '../db/pool.js';
import { AppError } from '../http/errors.js';
import { HOUR_MS } from '../time.js';
import {
  checkNewReservation,
  firstFreeStart,
  reservationEnd,
  reservationStatus,
  type RuleViolation,
} from './reservation-rules.js';
import {
  findReservation,
  insertReservation,
  listActive,
  listByOwner,
  markCancelled,
  type Reservation,
} from './reservations.repo.js';

const RULE_MESSAGES: Record<RuleViolation, string> = {
  INVALID_DURATION: 'A reservation lasts from 1 to 6 full hours',
  START_NOT_ON_GRID: 'A reservation starts on the hour or at half past',
  START_IN_PAST: 'A reservation cannot start in the past',
};

const SUGGESTION_SEARCH_MS = 14 * 24 * HOUR_MS;

export type ReservationService = ReturnType<typeof createReservationService>;

export function createReservationService({ db, now }: { db: Db; now: () => Date }) {
  function toDto(reservation: Reservation, ownerId?: string) {
    return {
      id: reservation.id,
      chargerId: reservation.chargerId,
      start: reservation.start.toISOString(),
      end: reservation.end.toISOString(),
      hours: (reservation.end.getTime() - reservation.start.getTime()) / HOUR_MS,
      status: reservationStatus(reservation, now()),
      mine: reservation.ownerId === ownerId,
      createdAt: reservation.createdAt.toISOString(),
    };
  }

  async function slotTakenError(chargerId: number, start: Date, end: Date) {
    const durationMs = end.getTime() - start.getTime();
    const [conflicts, busyLater, freeChargers] = await Promise.all([
      listActive(db, { chargerId, from: start, to: end }),
      listActive(db, {
        chargerId,
        from: start,
        to: new Date(start.getTime() + SUGGESTION_SEARCH_MS),
      }),
      listFreeChargers(db, start, end),
    ]);
    return new AppError(409, 'SLOT_TAKEN', 'This charger is already booked at that time', {
      conflicts: conflicts.map((r) => ({ start: r.start.toISOString(), end: r.end.toISOString() })),
      nextFreeStart: firstFreeStart(busyLater, start, durationMs).toISOString(),
      freeChargerIds: freeChargers.map((charger) => charger.id),
    });
  }

  return {
    async create(input: { chargerId: number; start: Date; hours: number; ownerId: string }) {
      const violation = checkNewReservation(input.start, input.hours, now());
      if (violation) throw new AppError(400, violation, RULE_MESSAGES[violation]);

      const charger = await findCharger(db, input.chargerId);
      if (!charger) throw new AppError(404, 'CHARGER_NOT_FOUND', 'There is no such charger');

      const end = reservationEnd(input.start, input.hours);
      const created = await insertReservation(db, { ...input, end });
      if (!created) throw await slotTakenError(input.chargerId, input.start, end);
      return toDto(created, input.ownerId);
    },

    async cancel(id: string, ownerId: string) {
      const reservation = await findReservation(db, id);
      if (!reservation || reservation.ownerId !== ownerId) {
        throw new AppError(404, 'RESERVATION_NOT_FOUND', 'There is no such reservation');
      }
      if (reservation.cancelledAt) return;
      if (reservation.start <= now()) {
        throw new AppError(
          409,
          'ALREADY_STARTED',
          'A reservation that has started cannot be cancelled',
        );
      }
      await markCancelled(db, id, now());
    },

    async inRange(from: Date, to: Date, ownerId?: string) {
      const reservations = await listActive(db, { from, to });
      return reservations.map((reservation) => toDto(reservation, ownerId));
    },

    async mine(ownerId: string) {
      const reservations = await listByOwner(db, ownerId);
      return reservations.map((reservation) => toDto(reservation, ownerId));
    },
  };
}
