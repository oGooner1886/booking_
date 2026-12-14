import { addDaysToISO, formatDateToISO } from '../domain/booking';
import type { Booking } from '../domain/types';

const STORAGE_KEY = 'meeting-room-bookings-v1';

export type MockSimulationState = {
  forceNextConflict: boolean;
  forceNextServerError: boolean;
  latencyMs: number;
};

export const mockSimulation: MockSimulationState = {
  forceNextConflict: false,
  forceNextServerError: false,
  latencyMs: 280,
};

function createSeedBookings(): Booking[] {
  const today = formatDateToISO(new Date());
  const tomorrow = addDaysToISO(today, 1);

  return [
    {
      id: 'seed-1',
      date: today,
      start: '10:00',
      end: '11:00',
      title: 'Ежедневный стендап',
    },
    {
      id: 'seed-2',
      date: today,
      start: '13:00',
      end: '14:30',
      title: 'Ревью архитектуры фронтенда',
    },
    {
      id: 'seed-3',
      date: today,
      start: '16:00',
      end: '17:00',
      title: 'Синк с продуктовой командой',
    },
    {
      id: 'seed-4',
      date: tomorrow,
      start: '09:30',
      end: '11:00',
      title: 'Планирование спринта',
    },
    {
      id: 'seed-5',
      date: tomorrow,
      start: '14:00',
      end: '15:00',
      title: 'Техническое интервью',
    },
  ];
}

function loadFromStorage(): Booking[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedBookings();
      saveToStorage(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed as Booking[];
    }
  } catch {
    return createSeedBookings();
  }
  return createSeedBookings();
}

function saveToStorage(bookings: Booking[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    return;
  }
}

let bookingsStore: Booking[] = loadFromStorage();

export function getAllBookings(): Booking[] {
  return bookingsStore;
}

export function getBookingsByDate(date: string): Booking[] {
  return bookingsStore
    .filter((b) => b.date === date)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function findBookingById(id: string): Booking | undefined {
  return bookingsStore.find((b) => b.id === id);
}

export function addBookingToStore(booking: Booking): Booking {
  bookingsStore = [...bookingsStore, booking];
  saveToStorage(bookingsStore);
  return booking;
}

export function updateBookingInStore(id: string, updated: Booking): Booking {
  bookingsStore = bookingsStore.map((b) => (b.id === id ? updated : b));
  saveToStorage(bookingsStore);
  return updated;
}

export function removeBookingFromStore(id: string): boolean {
  const before = bookingsStore.length;
  bookingsStore = bookingsStore.filter((b) => b.id !== id);
  if (bookingsStore.length !== before) {
    saveToStorage(bookingsStore);
    return true;
  }
  return false;
}

export function resetMockStore(): void {
  bookingsStore = createSeedBookings();
  saveToStorage(bookingsStore);
  mockSimulation.forceNextConflict = false;
  mockSimulation.forceNextServerError = false;
}

export function generateBookingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `booking-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
