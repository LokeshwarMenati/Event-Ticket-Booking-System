import { Request, Response, NextFunction } from 'express';
import { wishlistService } from '../services/wishlist.service';

export const wishlistController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const wishlist = await wishlistService.list(req.user!.id);
      res.status(200).json({ wishlist });
    } catch (err) {
      next(err);
    }
  },

  async add(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await wishlistService.add(req.user!.id, String(req.params.eventId));
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await wishlistService.remove(req.user!.id, String(req.params.eventId));
      res.status(200).json({ message: 'Removed from wishlist.' });
    } catch (err) {
      next(err);
    }
  },
};
