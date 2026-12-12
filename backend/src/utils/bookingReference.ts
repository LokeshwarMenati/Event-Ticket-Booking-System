import crypto from 'crypto';

export function generateBookingReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `EVT-${year}-${suffix}`;
}
