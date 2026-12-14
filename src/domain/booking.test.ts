import { describe, expect, it } from 'vitest';
import {
  findConflictingBooking,
  findNextAvailableSlot,
  hasBookingStarted,
  hasTimeOverlap,
  isSlotInPast,
  suggestEndTimeForSlot,
  validateBooking,
} from './booking';
import type { Booking } from './types';

const NOW = new Date(2026, 11, 14, 11, 15);

const EXISTING: Booking[] = [
  {
    id: 'b-1',
    date: '2026-12-14',
    start: '12:00',
    end: '13:00',
    title: 'Синк команды',
  },
  {
    id: 'b-2',
    date: '2026-12-14',
    start: '15:00',
    end: '16:30',
    title: 'Дизайн-ревью',
  },
];

describe('booking domain rules', () => {
  it('allows valid booking within working hours and duration limits', () => {
    const res = validateBooking(
      { date: '2026-12-14', start: '13:00', end: '14:30', title: 'Планирование' },
      EXISTING,
      { now: NOW },
    );
    expect(res.valid).toBe(true);
  });

  it('allows touching boundaries (11:30-12:00 and 13:00-14:00 around 12:00-13:00)', () => {
    expect(hasTimeOverlap(11 * 60 + 30, 12 * 60, 12 * 60, 13 * 60)).toBe(false);
    expect(hasTimeOverlap(12 * 60, 13 * 60, 13 * 60, 14 * 60)).toBe(false);

    const before = validateBooking(
      { date: '2026-12-14', start: '11:30', end: '12:00' },
      EXISTING,
      { now: NOW },
    );
    const after = validateBooking(
      { date: '2026-12-14', start: '13:00', end: '14:00' },
      EXISTING,
      { now: NOW },
    );
    expect(before.valid).toBe(true);
    expect(after.valid).toBe(true);
  });

  it('rejects bookings outside working hours (09:00-18:00)', () => {
    const tooEarly = validateBooking(
      { date: '2026-12-15', start: '08:30', end: '09:30' },
      [],
      { now: NOW },
    );
    expect(tooEarly.valid).toBe(false);
    expect(tooEarly.errors.some((e) => e.code === 'OUT_OF_WORK_HOURS')).toBe(true);

    const tooLate = validateBooking(
      { date: '2026-12-15', start: '17:30', end: '18:30' },
      [],
      { now: NOW },
    );
    expect(tooLate.valid).toBe(false);
    expect(tooLate.errors.some((e) => e.code === 'OUT_OF_WORK_HOURS')).toBe(true);
  });

  it('rejects start >= end', () => {
    const same = validateBooking(
      { date: '2026-12-15', start: '10:00', end: '10:00' },
      [],
      { now: NOW },
    );
    expect(same.valid).toBe(false);
    expect(same.errors.some((e) => e.code === 'START_AFTER_END')).toBe(true);
  });

  it('enforces min 30 min and max 2 hours duration', () => {
    const shortRes = validateBooking(
      { date: '2026-12-15', start: '10:00', end: '10:15' },
      [],
      { now: NOW },
    );
    expect(shortRes.valid).toBe(false);
    expect(shortRes.errors.some((e) => e.code === 'DURATION_TOO_SHORT')).toBe(true);

    const exactMin = validateBooking(
      { date: '2026-12-15', start: '10:00', end: '10:30' },
      [],
      { now: NOW },
    );
    expect(exactMin.valid).toBe(true);

    const exactMax = validateBooking(
      { date: '2026-12-15', start: '10:00', end: '12:00' },
      [],
      { now: NOW },
    );
    expect(exactMax.valid).toBe(true);

    const longRes = validateBooking(
      { date: '2026-12-15', start: '10:00', end: '12:15' },
      [],
      { now: NOW },
    );
    expect(longRes.valid).toBe(false);
    expect(longRes.errors.some((e) => e.code === 'DURATION_TOO_LONG')).toBe(true);
  });

  it('rejects overlapping bookings', () => {
    const res = validateBooking(
      { date: '2026-12-14', start: '12:30', end: '13:30' },
      EXISTING,
      { now: NOW },
    );
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'OVERLAP')).toBe(true);
  });

  it('does not conflict with itself when editing (excludeId)', () => {
    const res = validateBooking(
      { date: '2026-12-14', start: '12:00', end: '13:30', title: 'Синк продлён' },
      EXISTING,
      { excludeId: 'b-1', now: NOW },
    );
    expect(res.valid).toBe(true);
    expect(
      findConflictingBooking(
        { date: '2026-12-14', start: '12:00', end: '13:30' },
        EXISTING,
        'b-1',
      ),
    ).toBeUndefined();
  });

  it('rejects past dates and past slots on today', () => {
    const pastDateRes = validateBooking(
      { date: '2026-12-13', start: '10:00', end: '11:00' },
      [],
      { now: NOW },
    );
    expect(pastDateRes.valid).toBe(false);
    expect(pastDateRes.errors.some((e) => e.code === 'PAST_DATE')).toBe(true);

    const pastTimeToday = validateBooking(
      { date: '2026-12-14', start: '11:00', end: '11:30' },
      [],
      { now: NOW },
    );
    expect(pastTimeToday.valid).toBe(false);
    expect(pastTimeToday.errors.some((e) => e.code === 'PAST_TIME')).toBe(true);

    expect(isSlotInPast('2026-12-14', '11:00', NOW)).toBe(true);
    expect(isSlotInPast('2026-12-14', '11:15', NOW)).toBe(false);
  });

  it('suggests 1 hour if free, or 30 min if next slot is taken', () => {
    expect(suggestEndTimeForSlot('2026-12-14', '13:00', EXISTING)).toBe('14:00');
    expect(suggestEndTimeForSlot('2026-12-14', '11:30', EXISTING)).toBe('12:00');
    expect(suggestEndTimeForSlot('2026-12-14', '17:30', EXISTING)).toBe('18:00');
  });

  it('finds next available slot after a newly created booking', () => {
    const next = findNextAvailableSlot('2026-12-14', EXISTING, NOW, '13:00');
    expect(next).toEqual({ start: '13:00', end: '14:00' });
  });

  it('detects started/ongoing bookings on today', () => {
    expect(
      hasBookingStarted(
        { id: 'ongoing', date: '2026-12-14', start: '11:00', end: '12:00' },
        NOW,
      ),
    ).toBe(true);
    expect(
      hasBookingStarted(
        { id: 'future', date: '2026-12-14', start: '12:00', end: '13:00' },
        NOW,
      ),
    ).toBe(false);
  });
});
