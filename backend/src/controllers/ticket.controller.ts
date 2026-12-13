import { Request, Response, NextFunction } from 'express';
import { ticketService } from '../services/ticket.service';

export const ticketController = {
  async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tickets = await ticketService.getMyTickets(req.user!.id);
      res.status(200).json({ tickets });
    } catch (err) {
      next(err);
    }
  },
};
