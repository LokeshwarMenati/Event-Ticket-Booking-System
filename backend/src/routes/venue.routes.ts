import { Router } from 'express';
import { Role } from '@prisma/client';
import { venueController } from '../controllers/venue.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createVenueSchema } from '../validators/hold.validator';

const router = Router();

router.use(authenticate);

router.get('/', venueController.list);
router.post('/', authorize(Role.ADMIN), validate(createVenueSchema), venueController.create);

export default router;
