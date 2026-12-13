import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError } from '../errors/AppError';

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const val = (value as Record<string, unknown>)[key];
      if (val !== undefined) {
        sorted[key] = canonicalize(val);
      }
    }
    return sorted;
  }
  return value;
}

export function computeRequestHash(payload: unknown): string {
  const normalized = JSON.stringify(canonicalize(payload ?? {}));
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export const idempotencyService = {
  async findExisting(userId: string, scope: string, key: string, requestHash: string) {
    const existing = await prisma.idempotencyKey.findUnique({
      where: { userId_scope_key: { userId, scope, key } },
    });

    if (!existing || existing.expiresAt <= new Date()) {
      return null;
    }

    if (existing.requestHash !== requestHash) {
      throw new ConflictError(
        'IDEMPOTENCY_KEY_REUSE_MISMATCH',
        'Idempotency-Key was already used with a different request payload.'
      );
    }

    return {
      statusCode: existing.statusCode,
      responseBody: existing.responseBody,
    };
  },

  async saveInTx(
    tx: Prisma.TransactionClient,
    params: {
      userId: string;
      scope: string;
      key: string;
      requestHash: string;
      statusCode: number;
      responseBody: unknown;
      ttlHours?: number;
    }
  ) {
    const expiresAt = new Date(
      Date.now() + (params.ttlHours ?? 24) * 60 * 60 * 1000
    );

    await tx.idempotencyKey.upsert({
      where: {
        userId_scope_key: {
          userId: params.userId,
          scope: params.scope,
          key: params.key,
        },
      },
      create: {
        userId: params.userId,
        scope: params.scope,
        key: params.key,
        requestHash: params.requestHash,
        statusCode: params.statusCode,
        responseBody: JSON.parse(JSON.stringify(params.responseBody)) as Prisma.InputJsonValue,
        expiresAt,
      },
      update: {
        requestHash: params.requestHash,
        statusCode: params.statusCode,
        responseBody: JSON.parse(JSON.stringify(params.responseBody)) as Prisma.InputJsonValue,
        expiresAt,
      },
    });
  },
};
