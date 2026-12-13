import { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../errors/AppError';

export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const hasRefreshCookie = Boolean(req.cookies?.eventora_refresh);
  if (!hasRefreshCookie) {
    // Allow non-cookie explicit token body clients if no cookie is present
    next();
    return;
  }

  const csrfCookie = req.cookies?.eventora_csrf;
  const csrfHeader = req.headers['x-csrf-token'];

  if (
    !csrfCookie ||
    typeof csrfHeader !== 'string' ||
    csrfCookie !== csrfHeader
  ) {
    next(new ForbiddenError('Invalid or missing CSRF token.', 'CSRF_TOKEN_INVALID'));
    return;
  }

  next();
}
