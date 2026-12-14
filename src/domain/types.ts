export type Booking = {
  id: string;
  date: string;
  start: string;
  end: string;
  title?: string;
};

export type BookingDraft = {
  date: string;
  start: string;
  end: string;
  title?: string;
};

export type ValidationErrorCode =
  | 'INVALID_DATE'
  | 'INVALID_TIME_FORMAT'
  | 'PAST_DATE'
  | 'PAST_TIME'
  | 'OUT_OF_WORK_HOURS'
  | 'START_AFTER_END'
  | 'DURATION_TOO_SHORT'
  | 'DURATION_TOO_LONG'
  | 'OVERLAP'
  | 'TITLE_TOO_LONG';

export type ValidationError = {
  code: ValidationErrorCode;
  field?: 'date' | 'start' | 'end' | 'title';
  message: string;
  conflictingBooking?: Booking;
};

export type ValidationResult =
  | { valid: true; errors: [] }
  | { valid: false; errors: ValidationError[] };
