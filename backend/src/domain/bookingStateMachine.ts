import { BookingStatus } from '@prisma/client';
import { ConflictError } from '../errors/AppError';

const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['RESERVED', 'PAYMENT_PENDING', 'CONFIRMED', 'RESERVATION_EXPIRED', 'CANCELLED'],
  RESERVED: ['PAYMENT_PENDING', 'CONFIRMED', 'RESERVATION_EXPIRED', 'CANCELLED'],
  PAYMENT_PENDING: ['CONFIRMED', 'PAYMENT_FAILED', 'RESERVATION_EXPIRED', 'CANCELLED'],
  PAYMENT_FAILED: ['PAYMENT_PENDING', 'RESERVATION_EXPIRED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED', 'REFUND_PENDING', 'REFUNDED'],
  REFUND_PENDING: ['REFUNDED', 'CONFIRMED'],
  RESERVATION_EXPIRED: [],
  CANCELLED: [],
  REFUNDED: [],
};

export const ACTIVE_SEAT_HOLDING_BOOKING_STATUSES: BookingStatus[] = [
  BookingStatus.RESERVED,
  BookingStatus.PAYMENT_PENDING,
  BookingStatus.CONFIRMED,
];

export function canTransitionBooking(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidBookingTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransitionBooking(from, to)) {
    throw new ConflictError(
      'INVALID_BOOKING_TRANSITION',
      `Cannot transition booking from ${from} to ${to}.`
    );
  }
}
