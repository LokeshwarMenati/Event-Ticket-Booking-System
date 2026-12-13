import '../helpers/db';
import crypto from 'crypto';
import request from 'supertest';
import app from '../../src/app';
import { createTestUser, resetDatabase, testPrisma } from '../helpers/db';

function extractCookie(setCookieHeaders: string[] | undefined, name: string): string | undefined {
  if (!setCookieHeaders) return undefined;
  const found = setCookieHeaders.find((c) => c.startsWith(`${name}=`));
  if (!found) return undefined;
  return found.split(';')[0].slice(name.length + 1);
}

describe('Phase 3: Auth Rotation, Reuse Detection, CSRF, Lifecycle & Rate Limiting', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('sets httpOnly refresh + csrf cookies, rotates refresh tokens, and detects token reuse', async () => {
    const { user } = await createTestUser({
      email: 'sec@eventora.test',
      password: 'Password123!',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'Password123!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toEqual(expect.any(String));

    const setCookies = loginRes.headers['set-cookie'] as unknown as string[] | undefined;
    const refresh1 = extractCookie(setCookies, 'eventora_refresh');
    const csrf1 = extractCookie(setCookies, 'eventora_csrf');
    expect(refresh1).toBeTruthy();
    expect(csrf1).toBeTruthy();

    // Missing CSRF header when using cookie refresh -> 403
    const csrfFail = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`eventora_refresh=${refresh1}`, `eventora_csrf=${csrf1}`]);
    expect(csrfFail.status).toBe(403);
    expect(csrfFail.body.error.code).toBe('CSRF_TOKEN_INVALID');

    // Valid refresh rotates token
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`eventora_refresh=${refresh1}`, `eventora_csrf=${csrf1}`])
      .set('x-csrf-token', csrf1!);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toEqual(expect.any(String));

    const setCookies2 = refreshRes.headers['set-cookie'] as unknown as string[] | undefined;
    const refresh2 = extractCookie(setCookies2, 'eventora_refresh');
    const csrf2 = extractCookie(setCookies2, 'eventora_csrf');
    expect(refresh2).toBeTruthy();
    expect(refresh2).not.toBe(refresh1);

    // Replay OLD refresh1 -> reuse detected, entire family & session revoked!
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`eventora_refresh=${refresh1}`, `eventora_csrf=${csrf1}`])
      .set('x-csrf-token', csrf1!);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_TOKEN_REUSE_DETECTED');

    // Newer token refresh2 must also now be revoked!
    const compromisedRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`eventora_refresh=${refresh2}`, `eventora_csrf=${csrf2}`])
      .set('x-csrf-token', csrf2!);
    expect(compromisedRes.status).toBe(401);

    const audits = await testPrisma.auditLog.findMany({
      where: { userId: user.id, action: 'REFRESH_TOKEN_REUSE_DETECTED' },
    });
    expect(audits).toHaveLength(1);
  });

  it('revokes session on logout', async () => {
    const { user } = await createTestUser({
      email: 'logout@eventora.test',
      password: 'Password123!',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'Password123!',
    });
    const setCookies = loginRes.headers['set-cookie'] as unknown as string[] | undefined;
    const refresh1 = extractCookie(setCookies, 'eventora_refresh');
    const csrf1 = extractCookie(setCookies, 'eventora_csrf');

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [`eventora_refresh=${refresh1}`, `eventora_csrf=${csrf1}`])
      .set('x-csrf-token', csrf1!);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`eventora_refresh=${refresh1}`, `eventora_csrf=${csrf1}`])
      .set('x-csrf-token', csrf1!);
    expect(afterLogout.status).toBe(401);
  });

  it('supports password reset and email verification token flows', async () => {
    const { user } = await createTestUser({
      email: 'reset@eventora.test',
      password: 'OldPassword123!',
    });

    // Request forgot-password (does not reveal existence)
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nonexistent@eventora.test' });
    expect(forgotRes.status).toBe(200);

    // Create deterministic reset token record to test reset endpoint cleanly
    const rawReset = 'raw-reset-token-123456';
    const resetHash = crypto.createHash('sha256').update(rawReset).digest('hex');
    await testPrisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: resetHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawReset, newPassword: 'NewPassword456!' });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'NewPassword456!',
    });
    expect(loginNew.status).toBe(200);

    // Email verification token flow
    const rawVerify = 'raw-verify-token-123456';
    const verifyHash = crypto.createHash('sha256').update(rawVerify).digest('hex');
    await testPrisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: verifyHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: rawVerify });
    expect(verifyRes.status).toBe(200);

    const updatedUser = await testPrisma.user.findUnique({ where: { id: user.id } });
    expect(updatedUser!.emailVerified).toBe(true);
  });

  it('throttles repeated login requests when rate limiting is enabled', async () => {
    const attempts = [];
    for (let i = 0; i < 6; i++) {
      attempts.push(
        await request(app)
          .post('/api/auth/login')
          .set('x-test-rate-limit', 'true')
          .send({ email: 'nobody@eventora.test', password: 'wrong' })
      );
    }
    const throttled = attempts.some((r) => r.status === 429);
    expect(throttled).toBe(true);
  });
});
