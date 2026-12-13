import http from 'http';
import { env } from './config/env';
import app from './app';
import { logger } from './infrastructure/observability/logger';
import { initSocketServer } from './infrastructure/realtime/socket';

const httpServer = http.createServer(app);
initSocketServer(httpServer);

httpServer.listen(env.port, () => {
  logger.info({ port: env.port }, `Eventora API + Socket.IO server running on http://localhost:${env.port}`);
});
