import { useCallback, useEffect, useRef, useState } from 'react';
import { bookingsApi } from '../api/bookingsApi';
import { isApiError, isConflictError } from '../api/errors';
import { sortBookingsByStart } from '../domain/booking';
import type { Booking, BookingDraft } from '../domain/types';

export type UseBookingsResult = {
  bookings: Booking[];
  isLoading: boolean;
  isRefreshing: boolean;
  loadError: string | null;
  deletingId: string | null;
  deleteError: string | null;
  clearDeleteError: () => void;
  refresh: () => Promise<void>;
  createBooking: (draft: BookingDraft) => Promise<Booking>;
  updateBooking: (id: string, draft: BookingDraft) => Promise<Booking>;
  deleteBooking: (id: string) => Promise<void>;
};

export function useBookings(date: string): UseBookingsResult {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const fetchBookings = useCallback(
    async (mode: 'initial' | 'refresh') => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (mode === 'initial') {
        setIsLoading(true);
        setBookings([]);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const data = await bookingsApi.getByDate(date, controller.signal);
        if (!controller.signal.aborted) {
          setBookings(sortBookingsByStart(data));
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        const message = isApiError(err)
          ? err.message
          : 'Не удалось загрузить список бронирований.';
        setLoadError(message);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [date],
  );

  useEffect(() => {
    void fetchBookings('initial');
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchBookings]);

  const refresh = useCallback(async () => {
    await fetchBookings('refresh');
  }, [fetchBookings]);

  const createBooking = useCallback(
    async (draft: BookingDraft): Promise<Booking> => {
      try {
        const created = await bookingsApi.create(draft);
        if (created.date === date) {
          setBookings((prev) => sortBookingsByStart([...prev, created]));
        }
        return created;
      } catch (err) {
        if (isConflictError(err)) {
          await fetchBookings('refresh');
        }
        throw err;
      }
    },
    [date, fetchBookings],
  );

  const updateBooking = useCallback(
    async (id: string, draft: BookingDraft): Promise<Booking> => {
      try {
        const updated = await bookingsApi.update(id, draft);
        setBookings((prev) =>
          sortBookingsByStart(
            prev
              .filter((b) => b.id !== id)
              .concat(updated.date === date ? [updated] : []),
          ),
        );
        return updated;
      } catch (err) {
        if (isConflictError(err)) {
          await fetchBookings('refresh');
        }
        throw err;
      }
    },
    [date, fetchBookings],
  );

  const deleteBooking = useCallback(
    async (id: string): Promise<void> => {
      setDeletingId(id);
      setDeleteError(null);
      try {
        await bookingsApi.remove(id);
        setBookings((prev) => prev.filter((b) => b.id !== id));
      } catch (err) {
        const message = isApiError(err)
          ? err.message
          : 'Не удалось удалить бронирование.';
        setDeleteError(message);
        await fetchBookings('refresh');
      } finally {
        setDeletingId(null);
      }
    },
    [fetchBookings],
  );

  const clearDeleteError = useCallback(() => setDeleteError(null), []);

  return {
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
  };
}
