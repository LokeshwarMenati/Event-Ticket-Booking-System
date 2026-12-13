import http from 'http';
import jwt from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { logger } from '../observability/logger';

let io: Server | null = null;

interface JwtSocketPayload {
  userId?: string;
  id?: string;
  role?: string;
}

export interface SeatAvailabilityPayload {
  eventId: string;
  availableSeats: number;
  bookedSeats?: string[];
  heldSeats?: string[];
}

export function initSocketServer(httpServer: http.Server): Server {
  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : '*',
      credentials: true,
    },
  });

  io.use((socket: Socket, next) => {
    const authToken = socket.handshake.auth?.token as string | undefined;
    const headerAuth = socket.handshake.headers.authorization;
    const bearer = headerAuth?.startsWith('Bearer ') ? headerAuth.slice(7) : undefined;
    const token = authToken || bearer;

    if (!token) {
      next(new Error('UNAUTHORIZED: missing authentication token'));
      return;
    }

    try {
      const decoded = jwt.verify(token, env.jwtSecret) as JwtSocketPayload;
      const userId = decoded.userId || decoded.id;
      if (!userId) {
        next(new Error('UNAUTHORIZED: invalid token payload'));
        return;
      }
      socket.data.userId = userId;
      socket.data.role = decoded.role ?? 'USER';
      next();
    } catch {
      next(new Error('UNAUTHORIZED: invalid or expired token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId as string;
    void socket.join(`user:${userId}`);

    socket.on('subscribe_event', (eventId: unknown) => {
      if (typeof eventId === 'string' && eventId.trim().length > 0) {
        void socket.join(`event:${eventId.trim()}`);
      }
    });

    socket.on('unsubscribe_event', (eventId: unknown) => {
      if (typeof eventId === 'string' && eventId.trim().length > 0) {
        void socket.leave(`event:${eventId.trim()}`);
      }
    });
  });

  logger.info('Socket.IO real-time server initialized');
  return io;
}

export async function closeSocketServer(): Promise<void> {
  if (io) {
    await new Promise<void>((resolve) => {
      io?.close(() => resolve());
    });
    io = null;
  }
}

export const realtimeEmitter = {
  emitSeatAvailabilityChanged(eventId: string, payload: SeatAvailabilityPayload): void {
    if (!io) return;
    io.to(`event:${eventId}`).emit('seat:availability_changed', {
      eventId: payload.eventId,
      availableSeats: payload.availableSeats,
      ...(payload.bookedSeats ? { bookedSeats: payload.bookedSeats } : {}),
      ...(payload.heldSeats ? { heldSeats: payload.heldSeats } : {}),
    });
  },

  emitUserNotification(userId: string, payload: Record<string, unknown>): void {
    if (!io) return;
    io.to(`user:${userId}`).emit('notification:created', payload);
  },

  emitBookingUpdated(userId: string, payload: { bookingId: string; status: string }): void {
    if (!io) return;
    io.to(`user:${userId}`).emit('booking:status_changed', payload);
  },
};

export async function broadcastEventSeatSnapshot(eventId: string): Promise<void> {
  if (!io) return;
  try {
    const now = new Date();
    const [event, bookings, holds] = await Promise.all([
      prisma.event.findUnique({ where: { id: eventId }, select: { availableSeats: true } }),
      prisma.booking.findMany({
        where: { eventId, status: { in: ['CONFIRMED', 'RESERVED', 'PAYMENT_PENDING'] } },
        select: { seatNumbers: true },
      }),
      prisma.seatHoldItem.findMany({
        where: { eventId, isActive: true, hold: { status: 'ACTIVE', expiresAt: { gt: now } } },
        select: { seatLabel: true },
      }),
    ]);
    if (!event) return;

    realtimeEmitter.emitSeatAvailabilityChanged(eventId, {
      eventId,
      availableSeats: event.availableSeats,
      bookedSeats: bookings.flatMap((b) => b.seatNumbers),
      heldSeats: Array.from(new Set(holds.map((h) => h.seatLabel))),
    });
  } catch {
    // Non-fatal best-effort real-time broadcast
  }
}
