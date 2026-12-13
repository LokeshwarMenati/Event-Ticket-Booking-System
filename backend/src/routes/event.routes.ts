import { Router } from 'express';
import { Role } from '@prisma/client';
import { bookingController } from '../controllers/booking.controller';
import { eventController } from '../controllers/event.controller';
import { holdController } from '../controllers/hold.controller';
import { subscriptionController } from '../controllers/subscription.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { addSeatsSchema, bookTicketsSchema } from '../validators/booking.validator';
import { createHoldSchema } from '../validators/hold.validator';
import {
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/event.validator';

const router = Router();

router.use(authenticate);

router.get('/', eventController.listUpcoming);
router.get('/admin/all', authorize(Role.ADMIN), eventController.listAllAdmin);
router.get('/search', validate(searchEventsSchema, 'query'), eventController.search);
router.get('/:id', eventController.getById);

router.post('/', authorize(Role.ADMIN), validate(createEventSchema), eventController.create);
router.post('/:id/holds', validate(createHoldSchema), holdController.createForEvent);
router.post('/:id/book', validate(bookTicketsSchema), bookingController.book);
router.post('/:id/add-seats', authorize(Role.ADMIN), validate(addSeatsSchema), bookingController.addSeats);
router.post('/:id/subscribe', subscriptionController.subscribe);
router.delete('/:id/subscribe', subscriptionController.unsubscribe);
router.put('/:id', authorize(Role.ADMIN), validate(updateEventSchema), eventController.update);
router.delete('/:id', authorize(Role.ADMIN), eventController.remove);

export default router;
