import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createPaymentOrderSchema,
  verifyPaymentSchema,
} from '../validators/payment.validator';

const router = Router();

// Webhook endpoint uses HMAC signature verification on raw body (no user JWT)
router.post('/webhooks', paymentController.webhook);

router.use(authenticate);

router.post('/orders', validate(createPaymentOrderSchema), paymentController.createOrder);
router.post('/verify', validate(verifyPaymentSchema), paymentController.verify);
router.post('/sandbox-sign', paymentController.sandboxSign);
router.get('/:orderId/status', paymentController.getStatus);

export default router;
