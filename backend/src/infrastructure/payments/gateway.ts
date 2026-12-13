import crypto from 'crypto';
import { env } from '../../config/env';

export interface GatewayOrderResult {
  provider: 'RAZORPAY' | 'HMAC_SANDBOX';
  providerOrderId: string;
  currency: string;
  amountInMinorUnits: number;
  sandboxMode: boolean;
}

export interface PaymentGateway {
  createOrder(params: {
    amountInMinorUnits: number;
    currency: string;
    receipt: string;
  }): Promise<GatewayOrderResult>;
  verifyCallbackSignature(params: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  issueSandboxTestSignature?(providerOrderId: string, providerPaymentId: string): string;
}

function timingSafeHexEquals(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

export const paymentGateway: PaymentGateway = {
  async createOrder({ amountInMinorUnits, currency, receipt }) {
    if (env.razorpayKeyId && env.razorpayKeySecret) {
      const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountInMinorUnits,
          currency,
          receipt,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => 'Razorpay order error');
        throw new Error(`Razorpay order creation failed: ${errText}`);
      }
      const data = (await res.json()) as { id: string; currency: string; amount: number };
      return {
        provider: 'RAZORPAY',
        providerOrderId: data.id,
        currency: data.currency,
        amountInMinorUnits: data.amount,
        sandboxMode: false,
      };
    }

    const providerOrderId = `ord_sbx_${crypto.randomBytes(8).toString('hex')}`;
    return {
      provider: 'HMAC_SANDBOX',
      providerOrderId,
      currency,
      amountInMinorUnits,
      sandboxMode: true,
    };
  },

  verifyCallbackSignature({ providerOrderId, providerPaymentId, signature }) {
    const secret = env.razorpayKeySecret || env.paymentWebhookSecret;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${providerOrderId}|${providerPaymentId}`)
      .digest('hex');
    return timingSafeHexEquals(expected, signature);
  },

  verifyWebhookSignature(rawBody: string, signature: string) {
    const secret = env.razorpayWebhookSecret || env.paymentWebhookSecret;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    return timingSafeHexEquals(expected, signature);
  },

  issueSandboxTestSignature(providerOrderId: string, providerPaymentId: string) {
    const secret = env.razorpayKeySecret || env.paymentWebhookSecret;
    return crypto
      .createHmac('sha256', secret)
      .update(`${providerOrderId}|${providerPaymentId}`)
      .digest('hex');
  },
};
