import { Router } from 'express';
import { Role } from '@prisma/client';
import { analyticsController } from '../controllers/analytics.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate, authorize(Role.ADMIN));

router.get('/stats', analyticsController.getStats);

export default router;
