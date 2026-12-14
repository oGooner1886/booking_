import { useMemo } from 'react';
import {
  buildDayTimelineSlots,
  hasBookingStarted,
  hasTimeOverlap,
  parseTimeToMinutes,
} from '../domain/booking';
import type { Booking } from '../domain/types';

type DayTimelineProps = {
  date: string;
  now: Date;
  bookings: Booking[];
  isLoading: boolean;
  editingBookingId: string | null;
  selectedDraft: { start: string; end: string };
  onSelectFreeSlot: (startTime: string) => void;
  onSelectBooking: (booking: Booking) => void;
};

export function DayTimeline({
  date,
  now,
  bookings,
  isLoading,
  editingBookingId,
  selectedDraft,
  onSelectFreeSlot,
  onSelectBooking,
}: DayTimelineProps) {
  const slots = useMemo(
    () => buildDayTimelineSlots(date, bookings, now),
    [date, bookings, now],
  );

  const draftStartMin = parseTimeToMinutes(selectedDraft.start);
  const draftEndMin = parseTimeToMinutes(selectedDraft.end);

  return (
    <section aria-labelledby="timeline-heading">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="timeline-heading" className="text-sm font-semibold text-neutral-900">
          Слоты 09:00–18:00
        </h2>
        <div className="flex items-center gap-3 text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-neutral-300 bg-white" />
            Свободно
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-blue-400 bg-blue-100" />
            Занято
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-neutral-900" />
            Выбрано
          </span>
        </div>
      </div>

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Загрузка слотов"
          className="grid grid-cols-3 gap-1.5 sm:grid-cols-6"
        >
          {Array.from({ length: 18 }).map((_, idx) => (
            <div
              key={idx}
              className="h-11 animate-pulse rounded-md bg-neutral-100"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {slots.map((slot) => {
            const slotStartMin = parseTimeToMinutes(slot.start)!;
            const slotEndMin = parseTimeToMinutes(slot.end)!;

            const isEditingThis =
              slot.booking !== null && slot.booking.id === editingBookingId;

            const isInDraftSelection =
              draftStartMin !== null &&
              draftEndMin !== null &&
              draftStartMin < draftEndMin &&
              hasTimeOverlap(slotStartMin, slotEndMin, draftStartMin, draftEndMin);

            if (slot.booking) {
              const lockedBooking = hasBookingStarted(slot.booking, now);
              return (
                <button
                  key={slot.start}
                  type="button"
                  disabled={lockedBooking}
                  onClick={() => onSelectBooking(slot.booking!)}
                  title={`${slot.booking.start}–${slot.booking.end}${slot.booking.title ? `: ${slot.booking.title}` : ''}`}
                  className={`flex h-11 flex-col items-start justify-center rounded-md border px-2 text-left text-xs transition ${
                    isEditingThis
                      ? 'border-blue-600 bg-blue-100 font-medium text-blue-950 ring-1 ring-blue-600'
                      : lockedBooking
                        ? 'cursor-not-allowed border-blue-200 bg-blue-50/50 text-blue-900/55'
                        : 'border-blue-300 bg-blue-50 text-blue-950 hover:border-blue-500 hover:bg-blue-100/70'
                  }`}
                >
                  <span className="font-medium tabular-nums">{slot.start}</span>
                  <span
                    className={`w-full truncate text-[11px] ${
                      lockedBooking ? 'text-blue-900/45' : 'text-blue-700'
                    }`}
                  >
                    {slot.booking.title || 'Занято'}
                  </span>
                </button>
              );
            }

            if (slot.isPast) {
              return (
                <div
                  key={slot.start}
                  aria-disabled="true"
                  className="flex h-11 flex-col items-start justify-center rounded-md border border-neutral-100 bg-neutral-50 px-2 text-xs text-neutral-300"
                >
                  <span className="tabular-nums">{slot.start}</span>
                  <span className="text-[11px]">прошло</span>
                </div>
              );
            }

            return (
              <button
                key={slot.start}
                type="button"
                onClick={() => onSelectFreeSlot(slot.start)}
                className={`flex h-11 flex-col items-start justify-center rounded-md border px-2 text-left text-xs transition ${
                  isInDraftSelection
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400 hover:bg-neutral-50'
                }`}
              >
                <span className="font-medium tabular-nums">{slot.start}</span>
                <span
                  className={`text-[11px] ${
                    isInDraftSelection ? 'text-neutral-300' : 'text-neutral-400'
                  }`}
                >
                  свободно
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
