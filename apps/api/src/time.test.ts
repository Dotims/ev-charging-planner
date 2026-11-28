import { describe, expect, it } from 'vitest';
import { isOnSlotGrid, nextSlotStart, ukDays } from './time.js';

describe('ukDays', () => {
  it('starts days at UK midnight and counts 48 slots on a normal day', () => {
    const [today, tomorrow] = ukDays(new Date('2026-11-28T23:34:00Z'), 2);
    expect(today).toMatchObject({ date: '2026-11-28', expectedSlots: 48 });
    expect(today.start.toISOString()).toBe('2026-11-28T00:00:00.000Z');
    expect(tomorrow.date).toBe('2026-11-29');
  });

  it('uses British Summer Time in summer', () => {
    const [today] = ukDays(new Date('2026-07-01T10:00:00Z'), 1);
    expect(today.start.toISOString()).toBe('2026-06-30T23:00:00.000Z');
    expect(today.end.toISOString()).toBe('2026-07-01T23:00:00.000Z');
  });

  it('counts 46 slots when the clocks go forward and 50 when they go back', () => {
    expect(ukDays(new Date('2026-03-29T12:00:00Z'), 1)[0].expectedSlots).toBe(46);
    expect(ukDays(new Date('2026-10-25T12:00:00Z'), 1)[0].expectedSlots).toBe(50);
  });

  it('is still the previous UK day just before midnight in Poland', () => {
    expect(ukDays(new Date('2026-11-29T00:30:00+01:00'), 1)[0].date).toBe('2026-11-28');
  });
});

describe('nextSlotStart', () => {
  it('rounds up to the next half hour', () => {
    expect(nextSlotStart(new Date('2026-11-29T10:05:00Z')).toISOString()).toBe(
      '2026-11-29T10:30:00.000Z',
    );
    expect(nextSlotStart(new Date('2026-11-29T10:30:01Z')).toISOString()).toBe(
      '2026-11-29T11:00:00.000Z',
    );
  });

  it('keeps a time that is already on the grid', () => {
    expect(nextSlotStart(new Date('2026-11-29T10:30:00Z')).toISOString()).toBe(
      '2026-11-29T10:30:00.000Z',
    );
  });
});

describe('isOnSlotGrid', () => {
  it('accepts full and half hours only', () => {
    expect(isOnSlotGrid(new Date('2026-11-29T10:00:00Z'))).toBe(true);
    expect(isOnSlotGrid(new Date('2026-11-29T10:30:00Z'))).toBe(true);
    expect(isOnSlotGrid(new Date('2026-11-29T10:15:00Z'))).toBe(false);
    expect(isOnSlotGrid(new Date('2026-11-29T10:30:05Z'))).toBe(false);
  });
});
