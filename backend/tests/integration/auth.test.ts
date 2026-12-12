import '../helpers/db';
import request from 'supertest';
import app from '../../src/app';
import { resetDatabase, testPrisma, createTestUser } from '../helpers/db';
import { Role } from '@prisma/client';

describe('Health, Authentication & RBAC API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('GET /api/health', () => {
    it('returns ok and database connected status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', database: 'connected' });
    });
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user with USER role, hashes password, and returns JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'USER',
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const saved = await testPrisma.user.findUnique({ where: { email: 'aarav@example.com' } });
      expect(saved).not.toBeNull();
      expect(saved!.passwordHash).not.toBe('StrongPassword123!');
    });

    it('prevents role escalation even if role=ADMIN is supplied', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'StrongPassword123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('USER');
    });

    it('rejects duplicate email with 409 and standard error contract', async () => {
      await createTestUser({ email: 'dup@example.com' });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Duplicate',
        email: 'dup@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: expect.any(String),
        },
      });
    });

    it('rejects invalid input with 400 validation error', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in valid user and returns JWT', async () => {
      await createTestUser({
        name: 'Priya',
        email: 'priya@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'priya@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe('priya@example.com');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password with 401', async () => {
      await createTestUser({
        email: 'priya2@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'priya2@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('Protected Profile & RBAC', () => {
    it('rejects unauthenticated GET /api/auth/me with 401', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns and updates profile for authenticated user without changing role', async () => {
      await createTestUser({
        name: 'Old Name',
        email: 'me@example.com',
        password: 'Password123!',
        role: Role.USER,
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'me@example.com',
        password: 'Password123!',
      });
      const token = loginRes.body.token;

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.email).toBe('me@example.com');

      const updateRes = await request(app)
        .put('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Updated Name', role: 'ADMIN' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.user.name).toBe('Updated Name');
      expect(updateRes.body.user.role).toBe('USER');
    });
  });
});
