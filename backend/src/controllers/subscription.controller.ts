import { Request, Response, NextFunction } from 'express';
import { subscriptionService } from '../services/subscription.service';

export const subscriptionController = {
  async subscribe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subscription = await subscriptionService.subscribe(
        req.user!.id,
        String(req.params.id)
      );
      res.status(201).json({ subscription });
    } catch (err) {
      next(err);
    }
  },

  async unsubscribe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await subscriptionService.unsubscribe(req.user!.id, String(req.params.id));
      res.status(200).json({ message: 'Unsubscribed from availability alerts.' });
    } catch (err) {
      next(err);
    }
  },

  async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const subscriptions = await subscriptionService.listMySubscriptions(req.user!.id);
      res.status(200).json({ subscriptions });
    } catch (err) {
      next(err);
    }
  },
};
