import { Router } from 'express';
import { Role } from '@prisma/client';
import { offerController } from '../controllers/offer.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createOfferSchema, updateOfferSchema } from '../validators/offer.validator';

export const offerRouter = Router();
offerRouter.use(authenticate);
offerRouter.get('/', offerController.listActive);

export const adminOfferRouter = Router();
adminOfferRouter.use(authenticate, authorize(Role.ADMIN));
adminOfferRouter.get('/', offerController.listAllAdmin);
adminOfferRouter.post('/', validate(createOfferSchema), offerController.create);
adminOfferRouter.put('/:id', validate(updateOfferSchema), offerController.update);
adminOfferRouter.patch('/:id/toggle', offerController.toggle);
