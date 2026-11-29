import { describe, expect, it } from 'vitest';
import type { Reservation } from '../../api/types';
import { chargers } from '../../test/fixtures';
import { reservationsCsv, reservationsIcs } from './export';

const booking = (id: string, status: Reservation['status']): Reservation => ({
  id,
  chargerId: 1,
  start: '2026-11-30T10:00:00.000Z',
  end: '2026-11-30T12:00:00.000Z',
  hours: 2,
  status,
  mine: true,
  createdAt: '2026-11-29T09:00:00.000Z',
});

describe('CSV export', () => {
  it('quotes cells with commas and quotes, in UK time, readable by Excel', () => {
    const csv = reservationsCsv([booking('a', 'upcoming')], chargers);
    expect(csv.startsWith('﻿id,charger,location,start,end,hours,status\r\n')).toBe(true);
    expect(csv).toContain(
      `a,LDN-01,"King's Cross Hub, London, Goods Way",2026-11-30T10:00:00+00:00,2026-11-30T12:00:00+00:00,2,upcoming`,
    );
  });
});

describe('calendar export', () => {
  it('writes one event per booking that was not cancelled, with escaped text', () => {
    const ics = reservationsIcs(
      [booking('a', 'upcoming'), booking('b', 'cancelled')],
      chargers,
      new Date('2026-11-29T09:00:00Z'),
    );
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain('UID:a@ev-charging-planner');
    expect(ics).toContain('DTSTART:20261130T100000Z');
    expect(ics).toContain('DTEND:20261130T120000Z');
    expect(ics).toContain('LOCATION:London\\, Goods Way');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
