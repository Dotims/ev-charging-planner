import { describe, expect, it } from 'vitest';
import { formatRange, isoToUkWallTime, relativeDay, ukWallTimeToIso } from './time';

const names = { today: 'dziś', tomorrow: 'jutro', dayAfterTomorrow: 'pojutrze' };
const NOW = new Date('2026-11-29T09:10:00Z');

describe('UK time', () => {
  it('names the next days and dates the rest', () => {
    expect(relativeDay('2026-11-29T23:30:00Z', NOW)).toBe('today');
    expect(relativeDay('2026-11-30T00:00:00Z', NOW)).toBe('tomorrow');
    expect(relativeDay('2026-12-01T12:00:00Z', NOW)).toBe('dayAfterTomorrow');
    expect(relativeDay('2026-12-02T12:00:00Z', NOW)).toBeNull();
  });

  it('writes a range within one day once, and a range across midnight with both days', () => {
    expect(formatRange('2026-11-30T01:00:00Z', '2026-11-30T04:00:00Z', 'pl', names, NOW)).toBe(
      'jutro 01:00–04:00',
    );
    expect(formatRange('2026-11-29T21:00:00Z', '2026-11-30T00:00:00Z', 'pl', names, NOW)).toBe(
      'dziś 21:00–24:00',
    );
    expect(formatRange('2026-11-29T23:00:00Z', '2026-11-30T01:00:00Z', 'pl', names, NOW)).toBe(
      'dziś 23:00 – jutro 01:00',
    );
  });

  it('reads a picked UK time in winter and in summer', () => {
    expect(ukWallTimeToIso('2026-11-30', '14:30')).toBe('2026-11-30T14:30:00Z');
    expect(ukWallTimeToIso('2026-07-01', '14:30')).toBe('2026-07-01T13:30:00Z');
    expect(isoToUkWallTime('2026-07-01T13:30:00Z')).toEqual({ date: '2026-07-01', time: '14:30' });
  });
});
