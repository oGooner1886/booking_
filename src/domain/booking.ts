import type { Booking, BookingDraft, ValidationError, ValidationResult } from './types';

export const WORK_DAY_START = '09:00';
export const WORK_DAY_END = '18:00';
export const WORK_DAY_START_MINUTES = 9 * 60;
export const WORK_DAY_END_MINUTES = 18 * 60;
export const MIN_DURATION_MINUTES = 30;
export const MAX_DURATION_MINUTES = 120;
export const MAX_TITLE_LENGTH = 100;
export const SLOT_STEP_MINUTES = 30;
export const TIME_SELECT_STEP_MINUTES = 15;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function formatDateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidDateString(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  return (
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const match = TIME_REGEX.exec(timeStr);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function getCurrentMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

export function isPastDate(dateStr: string, now: Date = new Date()): boolean {
  const todayStr = formatDateToISO(now);
  return dateStr < todayStr;
}

export function isToday(dateStr: string, now: Date = new Date()): boolean {
  return dateStr === formatDateToISO(now);
}

export function isSlotInPast(
  dateStr: string,
  startTime: string,
  now: Date = new Date(),
): boolean {
  if (isPastDate(dateStr, now)) return true;
  if (!isToday(dateStr, now)) return false;
  const startMin = parseTimeToMinutes(startTime);
  if (startMin === null) return false;
  return startMin < getCurrentMinutes(now);
}

export function isBookingInPast(booking: Booking, now: Date = new Date()): boolean {
  if (isPastDate(booking.date, now)) return true;
  if (!isToday(booking.date, now)) return false;
  const endMin = parseTimeToMinutes(booking.end);
  if (endMin === null) return false;
  return endMin <= getCurrentMinutes(now);
}

export function hasBookingStarted(booking: Booking, now: Date = new Date()): boolean {
  return isSlotInPast(booking.date, booking.start, now);
}

export function hasTimeOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function findConflictingBooking(
  draft: Pick<BookingDraft, 'date' | 'start' | 'end'>,
  existingBookings: Booking[],
  excludeId?: string,
): Booking | undefined {
  const startMin = parseTimeToMinutes(draft.start);
  const endMin = parseTimeToMinutes(draft.end);
  if (startMin === null || endMin === null) return undefined;

  return existingBookings.find((b) => {
    if (b.id === excludeId) return false;
    if (b.date !== draft.date) return false;
    const bStart = parseTimeToMinutes(b.start);
    const bEnd = parseTimeToMinutes(b.end);
    if (bStart === null || bEnd === null) return false;
    return hasTimeOverlap(startMin, endMin, bStart, bEnd);
  });
}

export function sortBookingsByStart(bookings: Booking[]): Booking[] {
  return [...bookings].sort((a, b) => a.start.localeCompare(b.start));
}

export function formatDuration(start: string, end: string): string {
  const startMin = parseTimeToMinutes(start);
  const endMin = parseTimeToMinutes(end);
  if (startMin === null || endMin === null || endMin <= startMin) return '';
  const diff = endMin - startMin;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours === 0) return `${mins} мин`;
  if (mins === 0) return hours === 1 ? '1 час' : `${hours} часа`;
  return `${hours} ч ${mins} мин`;
}

export function generateTimeOptions(stepMinutes: number = TIME_SELECT_STEP_MINUTES): string[] {
  const options: string[] = [];
  for (let m = WORK_DAY_START_MINUTES; m <= WORK_DAY_END_MINUTES; m += stepMinutes) {
    options.push(formatMinutesToTime(m));
  }
  return options;
}

export type TimelineSlot = {
  start: string;
  end: string;
  isPast: boolean;
  booking: Booking | null;
};

export function buildDayTimelineSlots(
  dateStr: string,
  bookings: Booking[],
  now: Date = new Date(),
): TimelineSlot[] {
  const slots: TimelineSlot[] = [];
  for (let m = WORK_DAY_START_MINUTES; m < WORK_DAY_END_MINUTES; m += SLOT_STEP_MINUTES) {
    const start = formatMinutesToTime(m);
    const end = formatMinutesToTime(m + SLOT_STEP_MINUTES);
    const slotBooking =
      bookings.find((b) => {
        if (b.date !== dateStr) return false;
        const bStart = parseTimeToMinutes(b.start);
        const bEnd = parseTimeToMinutes(b.end);
        if (bStart === null || bEnd === null) return false;
        return hasTimeOverlap(m, m + SLOT_STEP_MINUTES, bStart, bEnd);
      }) ?? null;

    slots.push({
      start,
      end,
      isPast: isSlotInPast(dateStr, start, now),
      booking: slotBooking,
    });
  }
  return slots;
}

export function validateBooking(
  draft: BookingDraft,
  existingBookings: Booking[],
  options: {
    excludeId?: string;
    now?: Date;
  } = {},
): ValidationResult {
  const { excludeId, now = new Date() } = options;
  const errors: ValidationError[] = [];

  if (!isValidDateString(draft.date)) {
    errors.push({
      code: 'INVALID_DATE',
      field: 'date',
      message: 'Укажите корректную дату в формате ГГГГ-ММ-ДД.',
    });
  } else if (isPastDate(draft.date, now)) {
    errors.push({
      code: 'PAST_DATE',
      field: 'date',
      message: 'Нельзя бронировать переговорную на прошедшую дату.',
    });
  }

  const startMin = parseTimeToMinutes(draft.start);
  const endMin = parseTimeToMinutes(draft.end);

  if (startMin === null) {
    errors.push({
      code: 'INVALID_TIME_FORMAT',
      field: 'start',
      message: 'Неверный формат времени начала (ожидается ЧЧ:ММ).',
    });
  }

  if (endMin === null) {
    errors.push({
      code: 'INVALID_TIME_FORMAT',
      field: 'end',
      message: 'Неверный формат времени окончания (ожидается ЧЧ:ММ).',
    });
  }

  if (draft.title && draft.title.trim().length > MAX_TITLE_LENGTH) {
    errors.push({
      code: 'TITLE_TOO_LONG',
      field: 'title',
      message: `Название встречи не должно превышать ${MAX_TITLE_LENGTH} символов.`,
    });
  }

  if (startMin !== null && endMin !== null) {
    if (startMin < WORK_DAY_START_MINUTES || startMin > WORK_DAY_END_MINUTES) {
      errors.push({
        code: 'OUT_OF_WORK_HOURS',
        field: 'start',
        message: `Время начала должно быть в пределах рабочего дня (${WORK_DAY_START}–${WORK_DAY_END}).`,
      });
    }

    if (endMin < WORK_DAY_START_MINUTES || endMin > WORK_DAY_END_MINUTES) {
      errors.push({
        code: 'OUT_OF_WORK_HOURS',
        field: 'end',
        message: `Время окончания должно быть в пределах рабочего дня (${WORK_DAY_START}–${WORK_DAY_END}).`,
      });
    }

    if (startMin >= endMin) {
      errors.push({
        code: 'START_AFTER_END',
        field: 'end',
        message: 'Время окончания должно быть позже времени начала.',
      });
    } else {
      const duration = endMin - startMin;
      if (duration < MIN_DURATION_MINUTES) {
        errors.push({
          code: 'DURATION_TOO_SHORT',
          field: 'end',
          message: `Минимальная длительность бронирования — ${MIN_DURATION_MINUTES} минут.`,
        });
      }
      if (duration > MAX_DURATION_MINUTES) {
        errors.push({
          code: 'DURATION_TOO_LONG',
          field: 'end',
          message: 'Максимальная длительность бронирования — 2 часа.',
        });
      }
    }

    if (isValidDateString(draft.date) && isToday(draft.date, now)) {
      if (startMin < getCurrentMinutes(now)) {
        errors.push({
          code: 'PAST_TIME',
          field: 'start',
          message: 'Нельзя забронировать уже прошедшее время.',
        });
      }
    }

    if (startMin < endMin && isValidDateString(draft.date)) {
      const conflict = findConflictingBooking(draft, existingBookings, excludeId);
      if (conflict) {
        errors.push({
          code: 'OVERLAP',
          field: 'start',
          message: `Выбранное время пересекается с бронированием ${conflict.start}–${conflict.end}${conflict.title ? ` («${conflict.title}»)` : ''}.`,
          conflictingBooking: conflict,
        });
      }
    }
  }

  if (errors.length === 0) {
    return { valid: true, errors: [] };
  }
  return { valid: false, errors };
}

export function suggestEndTimeForSlot(
  dateStr: string,
  startTime: string,
  bookings: Booking[],
  excludeId?: string,
): string {
  const startMin = parseTimeToMinutes(startTime);
  if (startMin === null) return WORK_DAY_END;

  const oneHourEnd = startMin + 60;
  if (oneHourEnd <= WORK_DAY_END_MINUTES) {
    const oneHourStr = formatMinutesToTime(oneHourEnd);
    if (
      !findConflictingBooking(
        { date: dateStr, start: startTime, end: oneHourStr },
        bookings,
        excludeId,
      )
    ) {
      return oneHourStr;
    }
  }

  const halfHourEnd = Math.min(startMin + MIN_DURATION_MINUTES, WORK_DAY_END_MINUTES);
  return formatMinutesToTime(halfHourEnd);
}

export function findNextAvailableSlot(
  dateStr: string,
  bookings: Booking[],
  now: Date = new Date(),
  preferredAfter?: string,
): { start: string; end: string } | null {
  const slots = buildDayTimelineSlots(dateStr, bookings, now);
  const freeSlots = slots.filter((s) => !s.isPast && s.booking === null);
  if (freeSlots.length === 0) return null;

  const chosen =
    (preferredAfter ? freeSlots.find((s) => s.start >= preferredAfter) : undefined) ??
    freeSlots[0];

  return {
    start: chosen.start,
    end: suggestEndTimeForSlot(dateStr, chosen.start, bookings),
  };
}

export function addDaysToISO(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return formatDateToISO(date);
}

export function formatReadableDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
