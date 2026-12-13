import { trace, SpanStatusCode } from '@opentelemetry/api';
import { logger } from './logger';

export const tracer = trace.getTracer('eventora-api', '2.0.0');

export async function withSpan<T>(
  name: string,
  attributes: Record<string, string | number | boolean>,
  fn: () => Promise<T>
): Promise<T> {
  return tracer.startActiveSpan(name, async (span) => {
    span.setAttributes(attributes);
    try {
      const result = await fn();
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      throw err;
    } finally {
      span.end();
    }
  });
}

export function reportExceptionToSentry(
  err: unknown,
  context?: Record<string, unknown>
): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;

  try {
    const parsed = new URL(dsn);
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\//, '');
    const ingestUrl = `${parsed.protocol}//${parsed.host}/api/${projectId}/store/`;
    const message = err instanceof Error ? err.message : String(err);

    void fetch(ingestUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=eventora-api/2.0.0`,
      },
      body: JSON.stringify({
        platform: 'node',
        level: 'error',
        environment: process.env.NODE_ENV ?? 'development',
        exception: {
          values: [{ type: err instanceof Error ? err.name : 'Error', value: message }],
        },
        extra: context ?? {},
      }),
    }).catch((sendErr) => {
      logger.warn({ err: String(sendErr) }, 'Sentry capture delivery failed');
    });
  } catch {
    // Malformed SENTRY_DSN should never crash request handling
  }
}
