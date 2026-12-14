import {
  addDaysToISO,
  formatDateToISO,
  formatReadableDate,
  isPastDate,
  isToday,
} from '../domain/booking';

type DateNavigatorProps = {
  date: string;
  now: Date;
  isRefreshing: boolean;
  onDateChange: (nextDate: string) => void;
  onRefresh: () => void;
};

export function DateNavigator({
  date,
  now,
  isRefreshing,
  onDateChange,
  onRefresh,
}: DateNavigatorProps) {
  const todayISO = formatDateToISO(now);
  const past = isPastDate(date, now);
  const today = isToday(date, now);

  return (
    <div
      aria-label="Выбор даты"
      className="flex flex-col gap-3 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-md border border-neutral-300 bg-white">
          <button
            type="button"
            onClick={() => onDateChange(addDaysToISO(date, -1))}
            aria-label="Предыдущий день"
            className="h-9 px-2.5 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
          >
            ←
          </button>

          <label className="flex items-center border-x border-neutral-200 px-2.5">
            <span className="sr-only">Выбрать дату</span>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              className="h-9 bg-transparent text-sm text-neutral-900 focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => onDateChange(addDaysToISO(date, 1))}
            aria-label="Следующий день"
            className="h-9 px-2.5 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
          >
            →
          </button>
        </div>

        <button
          type="button"
          onClick={() => onDateChange(todayISO)}
          disabled={today}
          className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Сегодня
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
        >
          {isRefreshing ? 'Обновление…' : 'Обновить'}
        </button>
      </div>

      <div className="flex items-center gap-2 text-sm text-neutral-600">
        <span className="capitalize text-neutral-900">{formatReadableDate(date)}</span>
        {past && <span className="text-xs text-neutral-500">(прошедшая дата)</span>}
      </div>
    </div>
  );
}
