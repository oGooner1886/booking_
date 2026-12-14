import type { Booking, BookingDraft } from '../domain/types';
import { ApiError, type ApiErrorPayload } from './errors';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let payload: ApiErrorPayload = {};
  try {
    payload = (await response.json()) as ApiErrorPayload;
  } catch {
    payload = {};
  }

  const fallbackMessage =
    response.status === 409
      ? 'Выбранное время уже занято другим бронированием.'
      : response.status >= 500
        ? 'Внутренняя ошибка сервера. Попробуйте ещё раз.'
        : 'Не удалось выполнить запрос.';

  return new ApiError(
    response.status,
    payload.message ?? fallbackMessage,
    payload.code ?? `HTTP_${response.status}`,
    payload.conflictingBooking,
  );
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${input}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      0,
      'Ошибка сети. Проверьте подключение и попробуйте снова.',
      'NETWORK_ERROR',
    );
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export interface BookingsApi {
  getByDate(date: string, signal?: AbortSignal): Promise<Booking[]>;
  create(draft: BookingDraft): Promise<Booking>;
  update(id: string, draft: Partial<BookingDraft>): Promise<Booking>;
  remove(id: string): Promise<void>;
}

export const bookingsApi: BookingsApi = {
  getByDate(date, signal) {
    const params = new URLSearchParams({ date });
    return request<Booking[]>(`/api/bookings?${params.toString()}`, {
      method: 'GET',
      signal,
    });
  },

  create(draft) {
    return request<Booking>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  },

  update(id, draft) {
    return request<Booking>(`/api/bookings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(draft),
    });
  },

  remove(id) {
    return request<void>(`/api/bookings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
