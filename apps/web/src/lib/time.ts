import { DateTime } from 'luxon';
import type { DayLabel } from '../api/types';

export const UK_ZONE = 'Europe/London';
const SLOT_MINUTES = 30;

export const inUk = (iso: string) => DateTime.fromISO(iso, { zone: UK_ZONE });

export function ukToday(now = new Date()): string {
  return DateTime.fromJSDate(now, { zone: UK_ZONE }).toISODate()!;
}

export function relativeDay(iso: string, now = new Date()): DayLabel | null {
  const days = inUk(iso)
    .startOf('day')
    .diff(DateTime.fromJSDate(now, { zone: UK_ZONE }).startOf('day'), 'days').days;
  const labels: DayLabel[] = ['today', 'tomorrow', 'dayAfterTomorrow'];
  return labels[Math.round(days)] ?? null;
}

export function formatTime(iso: string, locale: string): string {
  return inUk(iso).setLocale(locale).toLocaleString(DateTime.TIME_24_SIMPLE);
}

export function formatDate(iso: string, locale: string): string {
  return inUk(iso)
    .setLocale(locale)
    .toLocaleString({ weekday: 'short', day: 'numeric', month: 'short' });
}

// A day near today by name ("tomorrow"), any other by date; the names come from the caller's translations.
export function formatDay(
  iso: string,
  locale: string,
  names: Record<DayLabel, string>,
  now = new Date(),
) {
  const relative = relativeDay(iso, now);
  return relative ? names[relative] : formatDate(iso, locale);
}

export function formatRange(
  start: string,
  end: string,
  locale: string,
  names: Record<DayLabel, string>,
  now = new Date(),
): string {
  const parts = rangeParts(start, end, locale, names, now);
  if (!parts.endDay) return `${parts.day} ${parts.from}–${parts.to}`;
  return `${parts.day} ${parts.from} – ${parts.endDay} ${parts.to}`;
}

/** A range split for display; `endDay` is set only when the range ends on a later day. */
export function rangeParts(
  start: string,
  end: string,
  locale: string,
  names: Record<DayLabel, string>,
  now = new Date(),
) {
  const day = formatDay(start, locale, names, now);
  const from = formatTime(start, locale);
  // A range that ends at midnight still belongs to the day it started, so it ends at 24:00.
  const lastMoment = inUk(end).minus({ milliseconds: 1 });
  if (inUk(start).hasSame(lastMoment, 'day')) {
    const to = inUk(end).hasSame(lastMoment, 'day') ? formatTime(end, locale) : '24:00';
    return { day, from, to, endDay: null };
  }
  return { day, from, to: formatTime(end, locale), endDay: formatDay(end, locale, names, now) };
}

/** A date and a time picked in UK wall-clock time, as an instant in ISO 8601 (UTC). */
export function ukWallTimeToIso(date: string, time: string): string {
  return DateTime.fromISO(`${date}T${time}`, { zone: UK_ZONE })
    .toUTC()
    .toISO({ suppressMilliseconds: true })!;
}

export function isoToUkWallTime(iso: string): { date: string; time: string } {
  const time = inUk(iso);
  return { date: time.toISODate()!, time: time.toFormat('HH:mm') };
}

export const DAY_SLOTS = Array.from({ length: (24 * 60) / SLOT_MINUTES }, (_, index) => {
  const minutes = index * SLOT_MINUTES;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});
