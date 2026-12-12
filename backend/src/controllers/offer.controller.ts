import { Request, Response, NextFunction } from 'express';
import { offerService } from '../services/offer.service';

export const offerController = {
  async listActive(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const offers = await offerService.listActiveOffers();
      res.status(200).json({ offers });
    } catch (err) {
      next(err);
    }
  },

  async listAllAdmin(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const offers = await offerService.listAllOffersAdmin();
      res.status(200).json({ offers });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const offer = await offerService.createOffer(req.body);
      res.status(201).json({ offer });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const offer = await offerService.updateOffer(String(req.params.id), req.body);
      res.status(200).json({ offer });
    } catch (err) {
      next(err);
    }
  },

  async toggle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const offer = await offerService.toggleOffer(String(req.params.id));
      res.status(200).json({ offer });
    } catch (err) {
      next(err);
    }
  },
};
