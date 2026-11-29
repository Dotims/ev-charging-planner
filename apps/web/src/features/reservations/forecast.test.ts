import { describe, expect, it } from 'vitest';
import { timeline } from '../../test/fixtures';
import { forecastFor } from './forecast';

describe('forecastFor', () => {
  it('averages the half hours of the booking', () => {
    expect(forecastFor(timeline.slots, '2026-11-30T01:00:00Z', '2026-11-30T02:00:00Z')).toBe(70.5);
  });

  it('says nothing when the forecast does not cover the whole booking', () => {
    expect(forecastFor(timeline.slots, '2026-11-30T04:00:00Z', '2026-11-30T06:00:00Z')).toBeNull();
    expect(forecastFor(timeline.slots, '2026-12-03T10:00:00Z', '2026-12-03T11:00:00Z')).toBeNull();
  });
});
