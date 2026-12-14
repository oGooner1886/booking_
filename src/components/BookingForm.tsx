import { useMemo } from 'react';
import {
  formatDuration,
  formatMinutesToTime,
  generateTimeOptions,
  isPastDate,
  isSlotInPast,
  MAX_DURATION_MINUTES,
  MAX_TITLE_LENGTH,
  MIN_DURATION_MINUTES,
  parseTimeToMinutes,
  validateBooking,
  WORK_DAY_END_MINUTES,
} from '../domain/booking';
import type { Booking, BookingDraft } from '../domain/types';

export type ServerFeedback = {
  type: 'conflict' | 'error' | 'success';
  message: string;
} | null;

type BookingFormProps = {
  date: string;
  now: Date;
  bookings: Booking[];
  editingBooking: Booking | null;
  draft: { start: string; end: string; title: string };
  isSubmitting: boolean;
  serverFeedback: ServerFeedback;
  onDraftChange: (patch: Partial<{ start: string; end: string; title: string }>) => void;
  onSubmit: (draft: BookingDraft) => Promise<void>;
  onCancelEdit: () => void;
  onClearFeedback: () => void;
};

const BASE_TIME_OPTIONS = generateTimeOptions(15);

export function BookingForm({
  date,
  now,
  bookings,
  editingBooking,
  draft,
  isSubmitting,
  serverFeedback,
  onDraftChange,
  onSubmit,
  onCancelEdit,
  onClearFeedback,
}: BookingFormProps) {
  const pastDate = isPastDate(date, now);
  const isEditing = editingBooking !== null;

  const startOptions = useMemo(() => {
    const maxStart = WORK_DAY_END_MINUTES - MIN_DURATION_MINUTES;
    const base = BASE_TIME_OPTIONS.filter((t) => {
      const m = parseTimeToMinutes(t);
      return m !== null && m <= maxStart;
    });
    if (draft.start && !base.includes(draft.start)) {
      return [...base, draft.start].sort();
    }
    return base;
  }, [draft.start]);

  const endOptions = useMemo(() => {
    const startMin = parseTimeToMinutes(draft.start);
    if (startMin === null) return BASE_TIME_OPTIONS.slice(1);

    const minEnd = startMin + MIN_DURATION_MINUTES;
    const maxEnd = Math.min(startMin + MAX_DURATION_MINUTES, WORK_DAY_END_MINUTES);

    const base = BASE_TIME_OPTIONS.filter((t) => {
      const m = parseTimeToMinutes(t);
      return m !== null && m >= minEnd && m <= maxEnd;
    });

    if (draft.end && !base.includes(draft.end)) {
      const endMin = parseTimeToMinutes(draft.end);
      if (endMin !== null && endMin >= minEnd && endMin <= maxEnd) {
        return [...base, draft.end].sort();
      }
    }
    return base;
  }, [draft.start, draft.end]);

  const handleStartChange = (nextStart: string) => {
    onClearFeedback();
    const prevStartMin = parseTimeToMinutes(draft.start);
    const prevEndMin = parseTimeToMinutes(draft.end);
    const nextStartMin = parseTimeToMinutes(nextStart);

    if (nextStartMin === null) {
      onDraftChange({ start: nextStart });
      return;
    }

    const prevDuration =
      prevStartMin !== null && prevEndMin !== null && prevEndMin > prevStartMin
        ? prevEndMin - prevStartMin
        : 60;

    const clampedDuration = Math.max(
      MIN_DURATION_MINUTES,
      Math.min(prevDuration, MAX_DURATION_MINUTES),
    );
    const nextEndMin = Math.min(nextStartMin + clampedDuration, WORK_DAY_END_MINUTES);

    onDraftChange({
      start: nextStart,
      end: formatMinutesToTime(nextEndMin),
    });
  };

  const validation = useMemo(
    () =>
      validateBooking(
        {
          date,
          start: draft.start,
          end: draft.end,
          title: draft.title,
        },
        bookings,
        {
          excludeId: editingBooking?.id,
          now,
        },
      ),
    [date, draft.start, draft.end, draft.title, bookings, editingBooking?.id, now],
  );

  const durationLabel = formatDuration(draft.start, draft.end);

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validation.valid || isSubmitting || pastDate) return;

    await onSubmit({
      date,
      start: draft.start,
      end: draft.end,
      title: draft.title.trim() || undefined,
    });
  };

  return (
    <section
      aria-labelledby="booking-form-heading"
      className="rounded-md border border-neutral-200 bg-neutral-50/60 p-4"
    >
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h2 id="booking-form-heading" className="text-sm font-semibold text-neutral-900">
          {isEditing ? 'Редактирование' : 'Новое бронирование'}
        </h2>
        {isEditing && (
          <button
            type="button"
            onClick={onCancelEdit}
            disabled={isSubmitting}
            className="text-xs text-neutral-500 hover:text-neutral-900 hover:underline"
          >
            Отмена
          </button>
        )}
      </div>

      {pastDate && (
        <p role="status" className="mb-4 text-xs text-neutral-600">
          На прошедшую дату нельзя создать или изменить бронирование.
        </p>
      )}

      {serverFeedback && (
        <div
          role={serverFeedback.type === 'success' ? 'status' : 'alert'}
          aria-live="assertive"
          className={`mb-4 rounded-md border px-3 py-2.5 text-xs ${
            serverFeedback.type === 'conflict'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : serverFeedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-neutral-300 bg-white text-neutral-800'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-medium">
                {serverFeedback.type === 'conflict'
                  ? 'Конфликт времени (409)'
                  : serverFeedback.type === 'error'
                    ? 'Ошибка'
                    : 'Сохранено'}
              </p>
              <p className="mt-0.5 leading-relaxed">{serverFeedback.message}</p>
            </div>
            <button
              type="button"
              onClick={onClearFeedback}
              aria-label="Закрыть сообщение"
              className="text-neutral-500 hover:text-neutral-900"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleFormSubmit} noValidate className="space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="booking-start"
              className="mb-1 block text-xs text-neutral-600"
            >
              Начало
            </label>
            <select
              id="booking-start"
              name="start"
              value={draft.start}
              disabled={pastDate || isSubmitting}
              onChange={(e) => handleStartChange(e.target.value)}
              aria-invalid={
                !validation.valid &&
                validation.errors.some((err) => err.field === 'start')
              }
              className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-400"
            >
              {startOptions.map((time) => {
                const disabledOption = isSlotInPast(date, time, now);
                return (
                  <option key={time} value={time} disabled={disabledOption}>
                    {time}
                    {disabledOption ? ' (прошло)' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="booking-end"
              className="mb-1 block text-xs text-neutral-600"
            >
              Окончание
            </label>
            <select
              id="booking-end"
              name="end"
              value={draft.end}
              disabled={pastDate || isSubmitting}
              onChange={(e) => {
                onClearFeedback();
                onDraftChange({ end: e.target.value });
              }}
              aria-invalid={
                !validation.valid &&
                validation.errors.some((err) => err.field === 'end')
              }
              className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-400"
            >
              {endOptions.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>Длительность: {durationLabel || '—'}</span>
          <span>30 мин – 2 ч</span>
        </div>

        <div>
          <label
            htmlFor="booking-title"
            className="mb-1 block text-xs text-neutral-600"
          >
            Название (необязательно)
          </label>
          <input
            id="booking-title"
            name="title"
            type="text"
            maxLength={MAX_TITLE_LENGTH + 10}
            value={draft.title}
            disabled={pastDate || isSubmitting}
            onChange={(e) => {
              onClearFeedback();
              onDraftChange({ title: e.target.value });
            }}
            placeholder="Синк команды"
            className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 disabled:cursor-not-allowed disabled:bg-neutral-100"
          />
        </div>

        {!pastDate && !validation.valid && (
          <ul role="alert" className="space-y-1 text-xs text-red-600">
            {validation.errors.map((err, idx) => (
              <li key={`${err.code}-${idx}`}>{err.message}</li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={pastDate || !validation.valid || isSubmitting}
            className="h-9 flex-1 rounded-md bg-neutral-900 px-4 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500"
          >
            {isSubmitting
              ? isEditing
                ? 'Сохранение…'
                : 'Отправка…'
              : isEditing
                ? 'Сохранить'
                : 'Забронировать'}
          </button>

          {isEditing && (
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={isSubmitting}
              className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              Отмена
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
