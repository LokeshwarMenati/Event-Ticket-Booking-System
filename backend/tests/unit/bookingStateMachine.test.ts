import { BookingStatus } from '@prisma/client';
import {
  assertValidBookingTransition,
  canTransitionBooking,
} from '../../src/domain/bookingStateMachine';

describe('Booking State Machine', () => {
  it('allows valid booking progression and failure/refund paths', () => {
    expect(canTransitionBooking(BookingStatus.PENDING, BookingStatus.RESERVED)).toBe(true);
    expect(canTransitionBooking(BookingStatus.RESERVED, BookingStatus.PAYMENT_PENDING)).toBe(true);
    expect(canTransitionBooking(BookingStatus.PAYMENT_PENDING, BookingStatus.CONFIRMED)).toBe(true);
    expect(canTransitionBooking(BookingStatus.PAYMENT_PENDING, BookingStatus.PAYMENT_FAILED)).toBe(true);
    expect(canTransitionBooking(BookingStatus.CONFIRMED, BookingStatus.REFUND_PENDING)).toBe(true);
    expect(canTransitionBooking(BookingStatus.REFUND_PENDING, BookingStatus.REFUNDED)).toBe(true);
  });

  it('rejects invalid terminal transitions', () => {
    expect(canTransitionBooking(BookingStatus.CANCELLED, BookingStatus.CONFIRMED)).toBe(false);
    expect(canTransitionBooking(BookingStatus.REFUNDED, BookingStatus.CONFIRMED)).toBe(false);
    expect(() =>
      assertValidBookingTransition(BookingStatus.RESERVATION_EXPIRED, BookingStatus.CONFIRMED)
    ).toThrow(/Cannot transition booking/);
  });
});
