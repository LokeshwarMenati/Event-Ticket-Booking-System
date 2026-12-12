import { Request, Response, NextFunction } from 'express';
import { eventService } from '../services/event.service';

export const eventController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.createEvent(req.body);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  },

  async listUpcoming(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const events = await eventService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  },

  async listAllAdmin(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const events = await eventService.listAllEventsAdmin();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.getEventDetails(String(req.params.id), req.user!.id);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  },

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const events = await eventService.searchEvents(req.query as Record<string, never>);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventService.updateEvent(String(req.params.id), req.body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully.' });
    } catch (err) {
      next(err);
    }
  },
};
