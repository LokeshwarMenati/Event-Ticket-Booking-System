import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Role, User } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../errors/AppError';
import { userRepository } from '../repositories/user.repository';
import {
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '../validators/auth.validator';
import { auditService } from './audit.service';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  createdAt: Date;
}

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user: User): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn } as SignOptions
  );
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

async function createSessionTokens(user: User, meta?: SessionMeta) {
  const rawRefresh = generateOpaqueToken();
  const csrfToken = generateOpaqueToken();
  const expiresAt = new Date(
    Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000
  );
  const familyId = crypto.randomUUID();

  await prisma.$transaction(async (tx) => {
    const session = await tx.session.create({
      data: {
        userId: user.id,
        userAgent: meta?.userAgent ?? null,
        ipAddress: meta?.ipAddress ?? null,
        expiresAt,
      },
    });

    await tx.refreshToken.create({
      data: {
        sessionId: session.id,
        userId: user.id,
        tokenHash: hashToken(rawRefresh),
        familyId,
        expiresAt,
      },
    });
  });

  return {
    token: signAccessToken(user),
    refreshToken: rawRefresh,
    csrfToken,
  };
}

export const authService = {
  async register(input: RegisterInput, meta?: SessionMeta) {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictError(
        'EMAIL_ALREADY_EXISTS',
        'An account with this email already exists.'
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    // Always assign USER role on public registration to prevent privilege escalation.
    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: Role.USER,
    });

    const tokens = await createSessionTokens(user, meta);
    await auditService.log({
      userId: user.id,
      action: 'AUTH_REGISTER',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: meta?.ipAddress,
    });

    return { user: toPublicUser(user), ...tokens };
  },

  async login(input: LoginInput, meta?: SessionMeta) {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      await auditService.log({
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'User',
        ipAddress: meta?.ipAddress,
        metadata: { email: input.email },
      });
      throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      await auditService.log({
        userId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user.id,
        ipAddress: meta?.ipAddress,
      });
      throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const tokens = await createSessionTokens(user, meta);
    await auditService.log({
      userId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: meta?.ipAddress,
    });

    return { user: toPublicUser(user), ...tokens };
  },

  async refreshSession(rawRefreshToken: string | undefined, meta?: SessionMeta) {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Missing refresh token.', 'REFRESH_TOKEN_MISSING');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true, session: true },
    });

    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token.', 'INVALID_REFRESH_TOKEN');
    }

    // If the session itself was already revoked (e.g. logout or prior reuse event),
    // reject cleanly without logging duplicate reuse alerts.
    if (existing.session.revokedAt) {
      throw new UnauthorizedError(
        'Session has been revoked. Please sign in again.',
        'SESSION_REVOKED'
      );
    }

    // Reuse detection: if an already-revoked or replaced token is replayed while the
    // session is active, revoke the entire token family & session immediately!
    if (existing.revokedAt || existing.replacedByTokenId) {
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.session.update({
          where: { id: existing.sessionId },
          data: { revokedAt: now },
        });
        await auditService.log(
          {
            userId: existing.userId,
            action: 'REFRESH_TOKEN_REUSE_DETECTED',
            resourceType: 'Session',
            resourceId: existing.sessionId,
            ipAddress: meta?.ipAddress,
            metadata: { familyId: existing.familyId },
          },
          tx
        );
      });

      throw new UnauthorizedError(
        'Refresh token reuse detected. Session has been revoked.',
        'REFRESH_TOKEN_REUSE_DETECTED'
      );
    }

    if (existing.expiresAt <= new Date()) {
      throw new UnauthorizedError('Refresh token expired.', 'REFRESH_TOKEN_EXPIRED');
    }

    const nextRawRefresh = generateOpaqueToken();
    const nextCsrf = generateOpaqueToken();
    const nextExpiresAt = new Date(
      Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000
    );

    await prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          sessionId: existing.sessionId,
          userId: existing.userId,
          tokenHash: hashToken(nextRawRefresh),
          familyId: existing.familyId,
          expiresAt: nextExpiresAt,
        },
      });

      await tx.refreshToken.update({
        where: { id: existing.id },
        data: {
          revokedAt: new Date(),
          replacedByTokenId: created.id,
        },
      });
    });

    return {
      user: toPublicUser(existing.user),
      token: signAccessToken(existing.user),
      refreshToken: nextRawRefresh,
      csrfToken: nextCsrf,
    };
  },

  async logout(rawRefreshToken: string | undefined, meta?: SessionMeta) {
    if (!rawRefreshToken) return;
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawRefreshToken) },
    });
    if (!existing) return;

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.session.update({
        where: { id: existing.sessionId },
        data: { revokedAt: now },
      });
      await auditService.log(
        {
          userId: existing.userId,
          action: 'AUTH_LOGOUT',
          resourceType: 'Session',
          resourceId: existing.sessionId,
          ipAddress: meta?.ipAddress,
        },
        tx
      );
    });
  },

  async forgotPassword(email: string) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      return { message: 'If that account exists, password reset instructions have been prepared.' };
    }

    const rawToken = generateOpaqueToken();
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    await auditService.log({
      userId: user.id,
      action: 'AUTH_FORGOT_PASSWORD',
      resourceType: 'User',
      resourceId: user.id,
    });

    return { message: 'If that account exists, password reset instructions have been prepared.' };
  },

  async resetPassword(input: ResetPasswordInput) {
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(input.token) },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestError('INVALID_RESET_TOKEN', 'Password reset token is invalid or expired.');
    }

    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });
      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      });
      // Revoke all active sessions after password reset
      await tx.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await auditService.log(
        {
          userId: record.userId,
          action: 'AUTH_PASSWORD_RESET',
          resourceType: 'User',
          resourceId: record.userId,
        },
        tx
      );
    });

    return { message: 'Password updated successfully.' };
  },

  async requestEmailVerification(userId: string) {
    const rawToken = generateOpaqueToken();
    await prisma.emailVerificationToken.create({
      data: {
        userId,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    return { message: 'Verification token generated.' };
  },

  async verifyEmail(rawToken: string) {
    const record = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });
    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestError(
        'INVALID_VERIFICATION_TOKEN',
        'Email verification token is invalid or expired.'
      );
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      });
      await tx.emailVerificationToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      });
      await auditService.log(
        {
          userId: record.userId,
          action: 'AUTH_EMAIL_VERIFIED',
          resourceType: 'User',
          resourceId: record.userId,
        },
        tx
      );
    });

    return { message: 'Email verified successfully.' };
  },

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User account not found.');
    }
    return toPublicUser(user);
  },

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
    const updated = await userRepository.updateName(userId, input.name);
    return toPublicUser(updated);
  },
};
