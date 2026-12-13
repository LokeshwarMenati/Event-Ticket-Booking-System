import { Request, Response, NextFunction } from 'express';
import { venueService } from '../services/venue.service';

export const venueController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const venue = await venueService.createVenue(req.body);
      res.status(201).json({ venue });
    } catch (err) {
      next(err);
    }
  },

  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const venues = await venueService.listVenues();
      res.status(200).json({ venues });
    } catch (err) {
      next(err);
    }
  },
};
