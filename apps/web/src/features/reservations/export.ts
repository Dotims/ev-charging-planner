import type { Charger, Reservation } from '../../api/types';
import { inUk } from '../../lib/time';

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",;\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

// The byte order mark makes Excel read the file as UTF-8.
export function reservationsCsv(reservations: Reservation[], chargers: Charger[]): string {
  const byId = new Map(chargers.map((charger) => [charger.id, charger]));
  const rows = reservations.map((reservation) => {
    const charger = byId.get(reservation.chargerId);
    return [
      reservation.id,
      charger?.code ?? reservation.chargerId,
      charger ? `${charger.name}, ${charger.location}` : '',
      inUk(reservation.start).toISO({ suppressMilliseconds: true })!,
      inUk(reservation.end).toISO({ suppressMilliseconds: true })!,
      reservation.hours,
      reservation.status,
    ];
  });
  const header = ['id', 'charger', 'location', 'start', 'end', 'hours', 'status'];
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

const icsText = (text: string) =>
  text
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n');
const icsTime = (iso: string) =>
  `${new Date(iso).toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;

export function reservationsIcs(
  reservations: Reservation[],
  chargers: Charger[],
  now = new Date(),
): string {
  const byId = new Map(chargers.map((charger) => [charger.id, charger]));
  const events = reservations
    .filter((reservation) => reservation.status !== 'cancelled')
    .flatMap((reservation) => {
      const charger = byId.get(reservation.chargerId);
      return [
        'BEGIN:VEVENT',
        `UID:${reservation.id}@ev-charging-planner`,
        `DTSTAMP:${icsTime(now.toISOString())}`,
        `DTSTART:${icsTime(reservation.start)}`,
        `DTEND:${icsTime(reservation.end)}`,
        `SUMMARY:${icsText(`EV charging: ${charger ? `${charger.code} ${charger.name}` : reservation.chargerId}`)}`,
        ...(charger ? [`LOCATION:${icsText(charger.location)}`] : []),
        'END:VEVENT',
      ];
    });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EV Charging Planner//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
