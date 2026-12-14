import { delay, http, HttpResponse } from 'msw';
import {
  formatMinutesToTime,
  hasTimeOverlap,
  isValidDateString,
  parseTimeToMinutes,
  validateBooking,
} from '../domain/booking';
import type { Booking, BookingDraft } from '../domain/types';
import {
  addBookingToStore,
  findBookingById,
  generateBookingId,
  getAllBookings,
  getBookingsByDate,
  mockSimulation,
  removeBookingFromStore,
  updateBookingInStore,
} from './store';

function maybeSimulateServerError() {
  if (mockSimulation.forceNextServerError) {
    mockSimulation.forceNextServerError = false;
    return HttpResponse.json(
      {
        code: 'SERVER_ERROR',
        message: 'Симулированная ошибка сервера (500). Попробуйте повторить запрос.',
      },
      { status: 500 },
    );
  }
  return null;
}

function maybeSimulateRaceConflict(draft: BookingDraft, existing?: Booking) {
  if (!mockSimulation.forceNextConflict) return null;
  mockSimulation.forceNextConflict = false;

  let conflictStart = draft.start;
  let conflictEnd = draft.end;

  if (existing && existing.date === draft.date) {
    const dStart = parseTimeToMinutes(draft.start)!;
    const dEnd = parseTimeToMinutes(draft.end)!;
    const eStart = parseTimeToMinutes(existing.start)!;
    const eEnd = parseTimeToMinutes(existing.end)!;

    if (hasTimeOverlap(dStart, dEnd, eStart, eEnd)) {
      if (dEnd > eEnd) {
        conflictStart = formatMinutesToTime(eEnd);
        conflictEnd = formatMinutesToTime(dEnd);
      } else if (dStart < eStart) {
        conflictStart = formatMinutesToTime(dStart);
        conflictEnd = formatMinutesToTime(eStart);
      } else {
        return HttpResponse.json(
          {
            code: 'BOOKING_CONFLICT',
            message:
              'Бронирование было изменено другим пользователем. Список обновлён — проверьте актуальные данные и повторите сохранение.',
          },
          { status: 409 },
        );
      }
    }
  }

  const competingBooking: Booking = {
    id: generateBookingId(),
    date: draft.date,
    start: conflictStart,
    end: conflictEnd,
    title: 'Срочный созвон (бронь коллеги)',
  };
  addBookingToStore(competingBooking);

  return HttpResponse.json(
    {
      code: 'BOOKING_CONFLICT',
      message: `Слот ${competingBooking.start}–${competingBooking.end} только что занял другой пользователь. Список бронирований обновлён — выберите другое время.`,
      conflictingBooking: competingBooking,
    },
    { status: 409 },
  );
}

export const handlers = [
  http.get('/api/bookings', async ({ request }) => {
    await delay(mockSimulation.latencyMs);

    const simulatedError = maybeSimulateServerError();
    if (simulatedError) return simulatedError;

    const url = new URL(request.url);
    const date = url.searchParams.get('date');

    if (!date || !isValidDateString(date)) {
      return HttpResponse.json(
        {
          code: 'INVALID_DATE',
          message: 'Параметр date обязателен и должен быть в формате ГГГГ-ММ-ДД.',
        },
        { status: 400 },
      );
    }

    return HttpResponse.json(getBookingsByDate(date), { status: 200 });
  }),

  http.post('/api/bookings', async ({ request }) => {
    await delay(mockSimulation.latencyMs);

    const simulatedError = maybeSimulateServerError();
    if (simulatedError) return simulatedError;

    const body = (await request.json()) as Partial<BookingDraft>;
    const draft: BookingDraft = {
      date: body.date ?? '',
      start: body.start ?? '',
      end: body.end ?? '',
      title: body.title?.trim() || undefined,
    };

    const validation = validateBooking(draft, getAllBookings(), { now: new Date() });
    if (!validation.valid) {
      const overlapError = validation.errors.find((e) => e.code === 'OVERLAP');
      if (overlapError) {
        return HttpResponse.json(
          {
            code: 'BOOKING_CONFLICT',
            message: overlapError.message,
            conflictingBooking: overlapError.conflictingBooking,
          },
          { status: 409 },
        );
      }

      return HttpResponse.json(
        {
          code: validation.errors[0].code,
          message: validation.errors[0].message,
        },
        { status: 400 },
      );
    }

    const simulatedConflict = maybeSimulateRaceConflict(draft);
    if (simulatedConflict) return simulatedConflict;

    const created: Booking = {
      id: generateBookingId(),
      ...draft,
    };
    addBookingToStore(created);

    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch('/api/bookings/:id', async ({ params, request }) => {
    await delay(mockSimulation.latencyMs);

    const simulatedError = maybeSimulateServerError();
    if (simulatedError) return simulatedError;

    const id = String(params.id);
    const existing = findBookingById(id);
    if (!existing) {
      return HttpResponse.json(
        {
          code: 'NOT_FOUND',
          message: 'Бронирование не найдено. Возможно, оно уже было удалено.',
        },
        { status: 404 },
      );
    }

    const body = (await request.json()) as Partial<BookingDraft>;
    const draft: BookingDraft = {
      date: body.date ?? existing.date,
      start: body.start ?? existing.start,
      end: body.end ?? existing.end,
      title: body.title !== undefined ? body.title.trim() || undefined : existing.title,
    };

    const validation = validateBooking(draft, getAllBookings(), {
      excludeId: id,
      now: new Date(),
    });

    if (!validation.valid) {
      const overlapError = validation.errors.find((e) => e.code === 'OVERLAP');
      if (overlapError) {
        return HttpResponse.json(
          {
            code: 'BOOKING_CONFLICT',
            message: overlapError.message,
            conflictingBooking: overlapError.conflictingBooking,
          },
          { status: 409 },
        );
      }

      return HttpResponse.json(
        {
          code: validation.errors[0].code,
          message: validation.errors[0].message,
        },
        { status: 400 },
      );
    }

    const simulatedConflict = maybeSimulateRaceConflict(draft, existing);
    if (simulatedConflict) return simulatedConflict;

    const updated: Booking = {
      id,
      ...draft,
    };
    updateBookingInStore(id, updated);

    return HttpResponse.json(updated, { status: 200 });
  }),

  http.delete('/api/bookings/:id', async ({ params }) => {
    await delay(mockSimulation.latencyMs);

    const simulatedError = maybeSimulateServerError();
    if (simulatedError) return simulatedError;

    const id = String(params.id);
    const removed = removeBookingFromStore(id);
    if (!removed) {
      return HttpResponse.json(
        {
          code: 'NOT_FOUND',
          message: 'Бронирование уже удалено или не существует.',
        },
        { status: 404 },
      );
    }

    return new HttpResponse(null, { status: 204 });
  }),
];
