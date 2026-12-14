import { useState } from 'react';
import { formatDuration, hasBookingStarted, isBookingInPast } from '../domain/booking';
import type { Booking } from '../domain/types';

type BookingListProps = {
  bookings: Booking[];
  now: Date;
  isLoading: boolean;
  loadError: string | null;
  deletingId: string | null;
  deleteError: string | null;
  editingBookingId: string | null;
  onRetry: () => void;
  onEdit: (booking: Booking) => void;
  onDelete: (id: string) => Promise<void>;
  onClearDeleteError: () => void;
};

export function BookingList({
  bookings,
  now,
  isLoading,
  loadError,
  deletingId,
  deleteError,
  editingBookingId,
  onRetry,
  onEdit,
  onDelete,
  onClearDeleteError,
}: BookingListProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <section aria-labelledby="bookings-list-heading">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="bookings-list-heading" className="text-sm font-semibold text-neutral-900">
          Бронирования
          {!isLoading && !loadError && (
            <span className="ml-1.5 font-normal text-neutral-400">{bookings.length}</span>
          )}
        </h2>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={onClearDeleteError}
            className="text-red-700 underline hover:no-underline"
          >
            Скрыть
          </button>
        </div>
      )}

      {isLoading ? (
        <div aria-busy="true" aria-label="Загрузка бронирований" className="space-y-2">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-12 animate-pulse rounded-md bg-neutral-100" />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <p>{loadError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            Повторить
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-md border border-dashed border-neutral-200 px-4 py-8 text-center text-sm text-neutral-500">
          На эту дату бронирований нет.
        </div>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-md border border-neutral-200 bg-white">
          {bookings.map((booking) => {
            const isEditing = booking.id === editingBookingId;
            const isDeleting = booking.id === deletingId;
            const isConfirming = booking.id === confirmDeleteId;
            const finished = isBookingInPast(booking, now);
            const started = hasBookingStarted(booking, now);
            const ongoing = started && !finished;

            return (
              <li
                key={booking.id}
                className={`flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between ${
                  isEditing ? 'bg-neutral-50' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-medium tabular-nums text-neutral-900">
                      {booking.start}–{booking.end}
                    </span>
                    <span className="text-xs text-neutral-400">
                      {formatDuration(booking.start, booking.end)}
                    </span>
                    {isEditing && (
                      <span className="text-xs font-medium text-neutral-900">
                        · редактируется
                      </span>
                    )}
                    {finished && (
                      <span className="text-xs text-neutral-400">· завершено</span>
                    )}
                    {ongoing && (
                      <span className="text-xs text-blue-600">· идёт сейчас</span>
                    )}
                  </div>
                  <p
                    className={`mt-0.5 truncate text-sm ${
                      booking.title ? 'text-neutral-700' : 'text-neutral-400'
                    }`}
                  >
                    {booking.title || 'Без названия'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-xs">
                  {isConfirming ? (
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-600">Удалить?</span>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={async () => {
                          await onDelete(booking.id);
                          setConfirmDeleteId(null);
                        }}
                        className="font-medium text-red-600 hover:underline disabled:opacity-50"
                      >
                        {isDeleting ? 'Удаление…' : 'Да'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-neutral-500 hover:text-neutral-900"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={started || isDeleting}
                        onClick={() => onEdit(booking)}
                        aria-label={`Редактировать бронирование ${booking.start}–${booking.end}`}
                        className="text-neutral-600 hover:text-neutral-900 hover:underline disabled:cursor-not-allowed disabled:opacity-35 disabled:no-underline"
                      >
                        Изменить
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(booking.id)}
                        aria-label={`Удалить бронирование ${booking.start}–${booking.end}`}
                        className="text-red-600 hover:underline disabled:opacity-35"
                      >
                        Удалить
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
