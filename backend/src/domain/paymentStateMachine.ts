import { PaymentStatus } from '@prisma/client';
import { ConflictError } from '../errors/AppError';

const ALLOWED_PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  CREATED: ['AUTHORIZED', 'CAPTURED', 'FAILED'],
  AUTHORIZED: ['CAPTURED', 'FAILED'],
  CAPTURED: ['REFUND_PENDING', 'REFUNDED', 'PARTIALLY_REFUNDED'],
  FAILED: [],
  REFUND_PENDING: ['REFUNDED', 'PARTIALLY_REFUNDED', 'CAPTURED'],
  PARTIALLY_REFUNDED: ['REFUNDED'],
  REFUNDED: [],
};

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus): boolean {
  return ALLOWED_PAYMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidPaymentTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (!canTransitionPayment(from, to)) {
    throw new ConflictError(
      'INVALID_PAYMENT_TRANSITION',
      `Cannot transition payment from ${from} to ${to}.`
    );
  }
}
