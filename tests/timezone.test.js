import { describe, it, expect } from 'vitest';
import { localDateKey, dayBoundsInZone } from '@/lib/timezone';

describe('timezone — local training day', () => {
  it('formats the local calendar date in the gym timezone', () => {
    expect(localDateKey(new Date('2026-12-02T10:00:00Z'), 'Africa/Maputo')).toBe('2026-12-02');
    // 23:30 UTC is already the next day in Maputo (UTC+2).
    expect(localDateKey(new Date('2026-12-02T23:30:00Z'), 'Africa/Maputo')).toBe('2026-12-03');
  });

  it('returns the UTC bounds of the Maputo calendar day', () => {
    // 10:00Z on 2 Dec is 12:00 in Maputo; the day runs 22:00Z (1 Dec) → 22:00Z (2 Dec).
    const { start, end, key } = dayBoundsInZone(new Date('2026-12-02T10:00:00Z'), 'Africa/Maputo');
    expect(key).toBe('2026-12-02');
    expect(start.toISOString()).toBe('2026-12-01T22:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-02T22:00:00.000Z');
  });

  it('keeps a late-night UTC scan on the correct local day', () => {
    const { start, end, key } = dayBoundsInZone(new Date('2026-12-02T23:30:00Z'), 'Africa/Maputo');
    expect(key).toBe('2026-12-03');
    expect(start.toISOString()).toBe('2026-12-02T22:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-03T22:00:00.000Z');
  });

  it('uses midnight UTC for a UTC timezone', () => {
    const { start, end } = dayBoundsInZone(new Date('2026-12-02T10:00:00Z'), 'UTC');
    expect(start.toISOString()).toBe('2026-12-02T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-03T00:00:00.000Z');
  });
});
