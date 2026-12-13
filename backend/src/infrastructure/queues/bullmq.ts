import { Queue, JobsOptions } from 'bullmq';
import { getRedisClient } from '../redis/client';
import { logger } from '../observability/logger';

export const QUEUE_NAMES = {
  NOTIFICATIONS: 'eventora-notifications',
  BOOKINGS: 'eventora-bookings',
  MAINTENANCE: 'eventora-maintenance',
  DEAD_LETTER: 'eventora-dlq',
} as const;

type QueueKey = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

const queues = new Map<QueueKey, Queue>();

function getQueue(name: QueueKey): Queue | null {
  const connection = getRedisClient();
  if (!connection) return null;

  const existing = queues.get(name);
  if (existing) return existing;

  const q = new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 500,
      removeOnFail: false,
    },
  });
  queues.set(name, q);
  return q;
}

export const queueProducer = {
  async enqueue(
    queueName: QueueKey,
    jobName: string,
    payload: Record<string, unknown>,
    dedupeKey?: string
  ): Promise<boolean> {
    const queue = getQueue(queueName);
    if (!queue) {
      logger.debug(
        { queueName, jobName, dedupeKey },
        'Redis disabled; relies on PostgreSQL outbox relay'
      );
      return false;
    }

    const opts: JobsOptions = dedupeKey ? { jobId: dedupeKey } : {};
    await queue.add(jobName, payload, opts);
    return true;
  },

  async closeAll(): Promise<void> {
    await Promise.all(Array.from(queues.values()).map((q) => q.close().catch(() => {})));
    queues.clear();
  },
};
