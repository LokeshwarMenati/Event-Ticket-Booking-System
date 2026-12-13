import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { logger } from '../infrastructure/observability/logger';
import {
  httpRequestDurationSeconds,
  httpRequestsTotal,
} from '../infrastructure/observability/metrics';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim().length > 0
      ? incomingId.trim()
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationSec = Number(process.hrtime.bigint() - startedAt) / 1_000_000_000;
    const durationMs = durationSec * 1000;
    const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path;
    const status = String(res.statusCode);

    httpRequestDurationSeconds
      .labels(req.method, route, status)
      .observe(durationSec);
    httpRequestsTotal.labels(req.method, route, status).inc();

    logger.info({
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
    });
  });

  next();
}
