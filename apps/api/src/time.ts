import { DateTime } from 'luxon';

export const UK_ZONE = 'Europe/London';
export const SLOT_MS = 30 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export interface UkDay {
  date: string;
  start: Date;
  end: Date;
  expectedSlots: number;
}

// Calendar days in UK time, starting today. A clock-change day has 46 or 50 half-hour slots.
export function ukDays(now: Date, count: number): UkDay[] {
  const today = DateTime.fromJSDate(now, { zone: UK_ZONE }).startOf('day');
  return Array.from({ length: count }, (_, offset) => {
    const start = today.plus({ days: offset });
    const end = start.plus({ days: 1 });
    return {
      date: start.toFormat('yyyy-MM-dd'),
      start: start.toJSDate(),
      end: end.toJSDate(),
      expectedSlots: (end.toMillis() - start.toMillis()) / SLOT_MS,
    };
  });
}

export function nextSlotStart(now: Date): Date {
  return new Date(Math.ceil(now.getTime() / SLOT_MS) * SLOT_MS);
}

export function isOnSlotGrid(date: Date): boolean {
  return date.getTime() % SLOT_MS === 0;
}
