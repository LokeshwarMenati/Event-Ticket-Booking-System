import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be set before running tests.');
}

// Point Prisma at the isolated test branch so development data is never touched.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

export const testPrisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL,
    },
  },
});

export async function resetDatabase(): Promise<void> {
  await testPrisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      notifications,
      event_subscriptions,
      wishlists,
      bookings,
      offers,
      events,
      users
    RESTART IDENTITY CASCADE;
  `);
}

export async function createTestUser(overrides?: {
  name?: string;
  email?: string;
  password?: string;
  role?: Role;
}) {
  const password = overrides?.password ?? 'Password123!';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await testPrisma.user.create({
    data: {
      name: overrides?.name ?? 'Test User',
      email: overrides?.email ?? `user-${Date.now()}-${Math.random()}@example.com`,
      passwordHash,
      role: overrides?.role ?? Role.USER,
    },
  });

  return { user, password };
}
