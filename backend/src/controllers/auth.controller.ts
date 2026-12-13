import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { authService } from '../services/auth.service';

function setSessionCookies(res: Response, refreshToken: string, csrfToken: string) {
  const isProd = env.nodeEnv === 'production';
  const maxAge = env.refreshTokenDays * 24 * 60 * 60 * 1000;

  res.cookie('eventora_refresh', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
    maxAge,
  });

  res.cookie('eventora_csrf', csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge,
  });
}

function clearSessionCookies(res: Response) {
  const isProd = env.nodeEnv === 'production';
  res.clearCookie('eventora_refresh', {
    path: '/api/auth',
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  });
  res.clearCookie('eventora_csrf', {
    path: '/',
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  });
}

function getMeta(req: Request) {
  return {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  };
}

export const authController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, token, refreshToken, csrfToken } = await authService.register(
        req.body,
        getMeta(req)
      );
      setSessionCookies(res, refreshToken, csrfToken);
      res.status(201).json({ user, token });
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, token, refreshToken, csrfToken } = await authService.login(
        req.body,
        getMeta(req)
      );
      setSessionCookies(res, refreshToken, csrfToken);
      res.status(200).json({ user, token });
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawRefresh = req.cookies?.eventora_refresh || req.body?.refreshToken;
      const { user, token, refreshToken, csrfToken } =
        await authService.refreshSession(rawRefresh, getMeta(req));
      setSessionCookies(res, refreshToken, csrfToken);
      res.status(200).json({ user, token });
    } catch (err) {
      clearSessionCookies(res);
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawRefresh = req.cookies?.eventora_refresh || req.body?.refreshToken;
      await authService.logout(rawRefresh, getMeta(req));
      clearSessionCookies(res);
      res.status(200).json({ message: 'Logged out successfully.' });
    } catch (err) {
      next(err);
    }
  },

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.forgotPassword(req.body.email);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.resetPassword(req.body);
      clearSessionCookies(res);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async requestVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.requestEmailVerification(req.user!.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.verifyEmail(req.body.token);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await authService.getProfile(req.user!.id);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  },

  async updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await authService.updateProfile(req.user!.id, req.body);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  },
};
