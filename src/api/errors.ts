import type { Booking } from '../domain/types';

export type ApiErrorPayload = {
  code?: string;
  message?: string;
  conflictingBooking?: Booking;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly conflictingBooking?: Booking;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    conflictingBooking?: Booking,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.conflictingBooking = conflictingBooking;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isConflictError(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 409;
}
