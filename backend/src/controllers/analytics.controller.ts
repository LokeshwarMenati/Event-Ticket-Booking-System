import { NextFunction, Request, Response } from 'express';
import { analyticsService } from '../services/analytics.service';

export const analyticsController = {
  async getStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await analyticsService.getDashboardStats();
      res.status(200).json({ stats });
    } catch (err) {
      next(err);
    }
  },
};
