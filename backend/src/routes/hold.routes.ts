import { Router } from 'express';
import { Role } from '@prisma/client';
import { holdController } from '../controllers/hold.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { confirmHoldSchema } from '../validators/hold.validator';

const router = Router();

router.use(authenticate);

router.get('/me', holdController.listMine);
router.post('/expire', authorize(Role.ADMIN), holdController.expireStale);
router.get('/:holdId', holdController.getById);
router.delete('/:holdId', holdController.release);
router.post('/:holdId/confirm', validate(confirmHoldSchema), holdController.confirm);

export default router;
