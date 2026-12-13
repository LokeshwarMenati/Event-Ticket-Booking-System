import { Request, Response, NextFunction } from 'express';
import { bookingService } from '../services/booking.service';

export const bookingController = {
  async book(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idempotencyKey = req.header('idempotency-key')?.trim() || undefined;
      const booking = await bookingService.bookTickets(
        req.user!.id,
        String(req.params.id),
        req.body,
        idempotencyKey
      );
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  },

  async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await bookingService.addSeats(
        String(req.params.id),
        req.body.seats
      );
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  },

  async getMyBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const bookings = await bookingService.getMyBookings(req.user!.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const booking = await bookingService.cancelBooking(
        req.user!.id,
        String(req.params.id)
      );
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  },

  async emailTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await bookingService.emailBookingTicket(
        req.user!.id,
        String(req.params.id)
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
};
