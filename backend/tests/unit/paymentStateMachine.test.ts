import { PaymentStatus } from '@prisma/client';
import {
  assertValidPaymentTransition,
  canTransitionPayment,
} from '../../src/domain/paymentStateMachine';

describe('Payment State Machine', () => {
  it('allows valid payment lifecycle transitions', () => {
    expect(canTransitionPayment(PaymentStatus.CREATED, PaymentStatus.CAPTURED)).toBe(true);
    expect(canTransitionPayment(PaymentStatus.CREATED, PaymentStatus.FAILED)).toBe(true);
    expect(canTransitionPayment(PaymentStatus.CAPTURED, PaymentStatus.REFUND_PENDING)).toBe(true);
    expect(canTransitionPayment(PaymentStatus.REFUND_PENDING, PaymentStatus.REFUNDED)).toBe(true);
  });

  it('rejects invalid payment transitions', () => {
    expect(canTransitionPayment(PaymentStatus.FAILED, PaymentStatus.CAPTURED)).toBe(false);
    expect(canTransitionPayment(PaymentStatus.REFUNDED, PaymentStatus.CAPTURED)).toBe(false);
    expect(() =>
      assertValidPaymentTransition(PaymentStatus.REFUNDED, PaymentStatus.CAPTURED)
    ).toThrow(/Cannot transition payment/);
  });
});
