import { Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/payment.service';
import { paymentGateway } from '../infrastructure/payments/gateway';

type RawBodyRequest = Request & { rawBody?: Buffer };

export const paymentController = {
  async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await paymentService.createOrder(req.user!.id, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async verify(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await paymentService.verifyPayment(req.user!.id, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await paymentService.getStatusByOrderId(
        req.user!.id,
        String(req.params.orderId)
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async webhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawBody =
        (req as RawBodyRequest).rawBody?.toString('utf8') ?? JSON.stringify(req.body ?? {});
      const signature =
        req.header('x-eventora-signature') || req.header('x-razorpay-signature');
      const result = await paymentService.handleWebhook(rawBody, signature, req.body ?? {});
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  // Helper endpoint ONLY available in explicit sandbox/test mode so UI sandbox checkout
  // can obtain an HMAC-signed callback payload without exposing secrets to the browser.
  async sandboxSign(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { providerOrderId, providerPaymentId } = req.body as {
        providerOrderId: string;
        providerPaymentId: string;
      };
      if (!paymentGateway.issueSandboxTestSignature) {
        res.status(400).json({
          error: { code: 'SANDBOX_UNAVAILABLE', message: 'Live gateway signature cannot be issued.' },
        });
        return;
      }
      const signature = paymentGateway.issueSandboxTestSignature(
        providerOrderId,
        providerPaymentId
      );
      res.status(200).json({ signature });
    } catch (err) {
      next(err);
    }
  },
};
