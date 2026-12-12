import 'dotenv/config';

function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret: getEnv('JWT_SECRET', process.env.NODE_ENV === 'test' ? 'test-jwt-secret-key-min-32-characters' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
};
