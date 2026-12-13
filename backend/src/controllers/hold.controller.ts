import { Request, Response, NextFunction } from 'express';
import { seatHoldService } from '../services/seatHold.service';

export const holdController = {
  async createForEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const hold = await seatHoldService.createHold(
        req.user!.id,
        String(req.params.id),
        req.body
      );
      res.status(201).json({ hold });
    } catch (err) {
      next(err);
    }
  },

  async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const holds = await seatHoldService.listMyHolds(req.user!.id);
      res.status(200).json({ holds });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const hold = await seatHoldService.getHold(req.user!.id, String(req.params.holdId));
      res.status(200).json({ hold });
    } catch (err) {
      next(err);
    }
  },

  async release(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const hold = await seatHoldService.releaseHold(req.user!.id, String(req.params.holdId));
      res.status(200).json({ hold });
    } catch (err) {
      next(err);
    }
  },

  async confirm(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idempotencyKey = req.header('idempotency-key')?.trim() || undefined;
      const result = await seatHoldService.confirmHold(
        req.user!.id,
        String(req.params.holdId),
        req.body,
        idempotencyKey
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async expireStale(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const expiredCount = await seatHoldService.expireStaleHolds();
      res.status(200).json({ expiredCount });
    } catch (err) {
      next(err);
    }
  },
};
