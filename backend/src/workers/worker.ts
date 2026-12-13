import 'dotenv/config';
import { Worker } from 'bullmq';
import { prisma } from '../config/prisma';
import { logger } from '../infrastructure/observability/logger';
import { QUEUE_NAMES, queueProducer } from '../infrastructure/queues/bullmq';
import { cacheService, getRedisClient } from '../infrastructure/redis/client';
import { outboxService } from '../services/outbox.service';
import { seatHoldService } from '../services/seatHold.service';

const workers: Worker[] = [];
let outboxTimer: NodeJS.Timeout | null = null;
let holdCleanupTimer: NodeJS.Timeout | null = null;
let shuttingDown = false;

async function startWorker() {
  logger.info('Starting Eventora background worker');

  const connection = getRedisClient();
  if (connection) {
    const notificationsWorker = new Worker(
      QUEUE_NAMES.NOTIFICATIONS,
      async (job) => {
        logger.debug({ jobId: job.id, name: job.name }, 'Processed BullMQ notification job');
      },
      { connection }
    );

    const maintenanceWorker = new Worker(
      QUEUE_NAMES.MAINTENANCE,
      async (job) => {
        if (job.name === 'SEAT_HOLD_CLEANUP') {
          await seatHoldService.expireStaleHolds();
        }
      },
      { connection }
    );

    workers.push(notificationsWorker, maintenanceWorker);
    logger.info('BullMQ workers registered against Redis');
  } else {
    logger.info('REDIS_URL not configured — running DB transactional outbox + hold sweeper in-process');
  }

  outboxTimer = setInterval(() => {
    void outboxService.processPending().catch((err) => {
      logger.error({ err: err.message }, 'Outbox relay sweep failed');
    });
  }, 5000);

  holdCleanupTimer = setInterval(() => {
    void seatHoldService.expireStaleHolds().catch((err) => {
      logger.error({ err: err.message }, 'Stale seat hold cleanup sweep failed');
    });
  }, 30000);
}

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down Eventora worker gracefully');

  if (outboxTimer) clearInterval(outboxTimer);
  if (holdCleanupTimer) clearInterval(holdCleanupTimer);

  await Promise.all(workers.map((w) => w.close().catch(() => {})));
  await queueProducer.closeAll();
  await cacheService.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

void startWorker();
