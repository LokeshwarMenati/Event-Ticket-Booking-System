import http from 'http';
import jwt from 'jsonwebtoken';
import { io as createClient, Socket } from 'socket.io-client';
import app from '../../src/app';
import { env } from '../../src/config/env';
import {
  closeSocketServer,
  initSocketServer,
  realtimeEmitter,
} from '../../src/infrastructure/realtime/socket';

jest.setTimeout(15000);

describe('Phase 7: Real-Time Socket.IO Auth & Room Isolation', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await closeSocketServer();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rejects unauthenticated socket connections', async () => {
    const client = createClient(baseUrl, {
      autoConnect: true,
      reconnection: false,
    });

    const err = await new Promise<Error>((resolve) => {
      client.on('connect_error', (e) => resolve(e));
    });
    expect(err.message).toMatch(/unauthorized/i);
    client.close();
  });

  it('authenticates valid JWT, isolates user rooms, and broadcasts non-PII seat availability updates', async () => {
    const tokenA = jwt.sign({ userId: 'user-a', role: 'USER', email: 'a@test.com' }, env.jwtSecret);
    const tokenB = jwt.sign({ userId: 'user-b', role: 'USER', email: 'b@test.com' }, env.jwtSecret);

    const clientA: Socket = createClient(baseUrl, {
      auth: { token: tokenA },
      reconnection: false,
    });
    const clientB: Socket = createClient(baseUrl, {
      auth: { token: tokenB },
      reconnection: false,
    });

    await Promise.all([
      new Promise<void>((res) => clientA.on('connect', res)),
      new Promise<void>((res) => clientB.on('connect', res)),
    ]);

    clientA.emit('subscribe_event', 'evt-123');
    await new Promise((r) => setTimeout(r, 80));

    const seatEventPromise = new Promise<Record<string, unknown>>((resolve) => {
      clientA.on('seat:availability_changed', (payload) => resolve(payload));
    });

    const notifAPromise = new Promise<Record<string, unknown>>((resolve) => {
      clientA.on('notification:created', (payload) => resolve(payload));
    });

    let leakedToB = false;
    clientB.on('notification:created', () => {
      leakedToB = true;
    });

    realtimeEmitter.emitSeatAvailabilityChanged('evt-123', {
      eventId: 'evt-123',
      availableSeats: 42,
      bookedSeats: ['A1'],
      heldSeats: ['A2'],
    });

    realtimeEmitter.emitUserNotification('user-a', {
      type: 'BOOKING_CONFIRMED',
      title: 'Confirmed',
    });

    const [seatPayload, notifPayload] = await Promise.all([seatEventPromise, notifAPromise]);
    await new Promise((r) => setTimeout(r, 80));

    expect(seatPayload).toEqual({
      eventId: 'evt-123',
      availableSeats: 42,
      bookedSeats: ['A1'],
      heldSeats: ['A2'],
    });
    expect(seatPayload).not.toHaveProperty('email');
    expect(notifPayload).toEqual({ type: 'BOOKING_CONFIRMED', title: 'Confirmed' });
    expect(leakedToB).toBe(false);

    clientA.close();
    clientB.close();
  });
});
