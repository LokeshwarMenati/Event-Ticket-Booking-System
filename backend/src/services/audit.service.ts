import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface AuditInput {
  userId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export const auditService = {
  async log(input: AuditInput, tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? prisma;
    await client.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        ipAddress: input.ipAddress ?? null,
        metadata: input.metadata ?? undefined,
      },
    });
  },
};
