import { describe, expect, it } from 'vitest';
import { slotsFrom } from '../../test/intervals.js';
import { findBestWindow } from './best-window.js';
import { cleanShareOf } from './daily-mix.js';

function slots(fromIso: string, cleanShares: number[]) {
  return slotsFrom(fromIso, cleanShares).map((interval) => ({
    from: interval.from,
    to: interval.to,
    cleanShare: cleanShareOf(interval.mix),
  }));
}

describe('findBestWindow', () => {
  it('finds the run of slots with the highest average clean share', () => {
    const window = findBestWindow(slots('2026-11-29T10:00:00Z', [40, 50, 90, 80, 30, 20]), 2);
    expect(window?.start.toISOString()).toBe('2026-11-29T11:00:00.000Z');
    expect(window?.end.toISOString()).toBe('2026-11-29T12:00:00.000Z');
    expect(window?.cleanShare).toBe(85);
  });

  it('uses two slots per hour, so 3 hours take 6 slots', () => {
    const shares = [10, 10, 70, 70, 70, 70, 70, 70, 10];
    const window = findBestWindow(slots('2026-11-29T10:00:00Z', shares), 6);
    expect(window?.start.toISOString()).toBe('2026-11-29T11:00:00.000Z');
    expect(window?.end.toISOString()).toBe('2026-11-29T14:00:00.000Z');
  });

  it('can start one day and end the next', () => {
    const window = findBestWindow(slots('2026-11-29T22:00:00Z', [20, 20, 30, 90, 95, 30, 20]), 2);
    expect(window?.start.toISOString()).toBe('2026-11-29T23:30:00.000Z');
    expect(window?.end.toISOString()).toBe('2026-11-30T00:30:00.000Z');
    expect(window?.cleanShare).toBe(92.5);
  });

  it('picks the earlier window when two are equally clean', () => {
    const window = findBestWindow(slots('2026-11-29T10:00:00Z', [60, 60, 10, 60, 60]), 2);
    expect(window?.start.toISOString()).toBe('2026-11-29T10:00:00.000Z');
  });

  it('treats float noise as a tie', () => {
    const window = findBestWindow(slots('2026-11-29T10:00:00Z', [10.1, 20.2, 0, 20.2, 10.1]), 2);
    expect(window?.start.toISOString()).toBe('2026-11-29T10:00:00.000Z');
  });

  it('does not join slots across a gap in the data', () => {
    const before = slots('2026-11-29T10:00:00Z', [90]);
    const after = slots('2026-11-29T11:00:00Z', [90, 40, 40]);
    const window = findBestWindow([...before, ...after], 2);
    expect(window?.start.toISOString()).toBe('2026-11-29T11:00:00.000Z');
    expect(window?.cleanShare).toBe(65);
  });

  it('returns null when no run is long enough', () => {
    expect(findBestWindow(slots('2026-11-29T10:00:00Z', [90, 90, 90]), 4)).toBeNull();
    expect(findBestWindow([], 2)).toBeNull();
  });
});
