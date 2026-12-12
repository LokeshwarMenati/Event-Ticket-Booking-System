import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/me', bookingController.getMyBookings);
router.post('/:id/cancel', bookingController.cancel);
router.post('/:id/email', bookingController.emailTicket);

export default router;
