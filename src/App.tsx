import { useCallback, useEffect, useState } from 'react';
import { isApiError, isConflictError } from './api/errors';
import { BookingForm, type ServerFeedback } from './components/BookingForm';
import { BookingList } from './components/BookingList';
import { DateNavigator } from './components/DateNavigator';
import { DayTimeline } from './components/DayTimeline';
import { MockDevTools } from './components/MockDevTools';
import {
  findNextAvailableSlot,
  formatDateToISO,
  formatMinutesToTime,
  getCurrentMinutes,
  isToday,
  suggestEndTimeForSlot,
  WORK_DAY_END_MINUTES,
  WORK_DAY_START_MINUTES,
} from './domain/booking';
import type { Booking, BookingDraft } from './domain/types';
import { useBookings } from './hooks/useBookings';

function getDefaultTimesForDate(dateStr: string, now: Date): { start: string; end: string } {
  if (!isToday(dateStr, now)) {
    return { start: '09:00', end: '10:00' };
  }
  const currentMin = getCurrentMinutes(now);
  const roundedUp = Math.ceil(currentMin / 15) * 15;
  const clampedStart = Math.max(
    WORK_DAY_START_MINUTES,
    Math.min(roundedUp, WORK_DAY_END_MINUTES - 30),
  );
  const end = Math.min(clampedStart + 60, WORK_DAY_END_MINUTES);
  return {
    start: formatMinutesToTime(clampedStart),
    end: formatMinutesToTime(end),
  };
}

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

export function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string>(() => formatDateToISO(new Date()));
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [draft, setDraft] = useState<{ start: string; end: string; title: string }>(() => {
    const initialDate = formatDateToISO(new Date());
    const times = getDefaultTimesForDate(initialDate, new Date());
    return { ...times, title: '' };
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverFeedback, setServerFeedback] = useState<ServerFeedback>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const {
    bookings,
    isLoading,
    isRefreshing,
    loadError,
    deletingId,
    deleteError,
    clearDeleteError,
    refresh,
    createBooking,
    updateBooking,
    deleteBooking,
  } = useBookings(selectedDate);

  const handleDateChange = useCallback(
    (nextDate: string) => {
      setSelectedDate(nextDate);
      setEditingBooking(null);
      setServerFeedback(null);
      const times = getDefaultTimesForDate(nextDate, now);
      setDraft({ ...times, title: '' });
    },
    [now],
  );

  const handleDraftChange = useCallback(
    (patch: Partial<{ start: string; end: string; title: string }>) => {
      setDraft((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const handleSelectFreeSlot = useCallback(
    (startTime: string) => {
      const endTime = suggestEndTimeForSlot(
        selectedDate,
        startTime,
        bookings,
        editingBooking?.id,
      );
      setDraft((prev) => ({
        ...prev,
        start: startTime,
        end: endTime,
      }));
      setServerFeedback(null);
    },
    [selectedDate, bookings, editingBooking?.id],
  );

  const handleStartEdit = useCallback((booking: Booking) => {
    setEditingBooking(booking);
    setDraft({
      start: booking.start,
      end: booking.end,
      title: booking.title ?? '',
    });
    setServerFeedback(null);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingBooking(null);
    setServerFeedback(null);
    const times = getDefaultTimesForDate(selectedDate, now);
    setDraft({ ...times, title: '' });
  }, [selectedDate, now]);

  const handleSubmit = useCallback(
    async (payload: BookingDraft) => {
      setIsSubmitting(true);
      setServerFeedback(null);

      try {
        if (editingBooking) {
          const updated = await updateBooking(editingBooking.id, payload);
          setEditingBooking(null);
          const times = getDefaultTimesForDate(selectedDate, now);
          setDraft({ ...times, title: '' });
          setServerFeedback({
            type: 'success',
            message: `Бронирование обновлено: ${updated.start}–${updated.end}.`,
          });
        } else {
          const created = await createBooking(payload);
          const nextBookings =
            created.date === selectedDate ? [...bookings, created] : bookings;
          const nextSlot = findNextAvailableSlot(
            selectedDate,
            nextBookings,
            now,
            created.end,
          );
          setDraft((prev) => ({
            start: nextSlot?.start ?? prev.start,
            end: nextSlot?.end ?? prev.end,
            title: '',
          }));
          setServerFeedback({
            type: 'success',
            message: `Забронировано: ${created.start}–${created.end}.`,
          });
        }
      } catch (err) {
        if (isConflictError(err)) {
          setServerFeedback({
            type: 'conflict',
            message: err.message,
          });
        } else if (isApiError(err)) {
          setServerFeedback({
            type: 'error',
            message: err.message,
          });
        } else {
          setServerFeedback({
            type: 'error',
            message: 'Не удалось выполнить запрос. Попробуйте ещё раз.',
          });
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [editingBooking, updateBooking, createBooking, bookings, selectedDate, now],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteBooking(id);
      if (editingBooking?.id === id) {
        handleCancelEdit();
      }
    },
    [deleteBooking, editingBooking?.id, handleCancelEdit],
  );

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <header className="flex items-baseline justify-between gap-4">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
            Бронирование переговорной
          </h1>
          <span className="text-xs text-neutral-500">09:00–18:00</span>
        </header>

        <DateNavigator
          date={selectedDate}
          now={now}
          isRefreshing={isRefreshing}
          onDateChange={handleDateChange}
          onRefresh={() => void refresh()}
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-7">
            <DayTimeline
              date={selectedDate}
              now={now}
              bookings={bookings}
              isLoading={isLoading}
              editingBookingId={editingBooking?.id ?? null}
              selectedDraft={draft}
              onSelectFreeSlot={handleSelectFreeSlot}
              onSelectBooking={handleStartEdit}
            />

            <BookingList
              bookings={bookings}
              now={now}
              isLoading={isLoading}
              loadError={loadError}
              deletingId={deletingId}
              deleteError={deleteError}
              editingBookingId={editingBooking?.id ?? null}
              onRetry={() => void refresh()}
              onEdit={handleStartEdit}
              onDelete={handleDelete}
              onClearDeleteError={clearDeleteError}
            />
          </div>

          <div className="lg:sticky lg:top-6 lg:col-span-5">
            <BookingForm
              date={selectedDate}
              now={now}
              bookings={bookings}
              editingBooking={editingBooking}
              draft={draft}
              isSubmitting={isSubmitting}
              serverFeedback={serverFeedback}
              onDraftChange={handleDraftChange}
              onSubmit={handleSubmit}
              onCancelEdit={handleCancelEdit}
              onClearFeedback={() => setServerFeedback(null)}
            />
          </div>
        </div>

        {USE_MOCKS && (
          <MockDevTools
            onReset={() => {
              setEditingBooking(null);
              setServerFeedback(null);
              void refresh();
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
