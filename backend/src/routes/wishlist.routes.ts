import { Router } from 'express';
import { wishlistController } from '../controllers/wishlist.controller';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', wishlistController.list);
router.post('/:eventId', wishlistController.add);
router.delete('/:eventId', wishlistController.remove);

export default router;
