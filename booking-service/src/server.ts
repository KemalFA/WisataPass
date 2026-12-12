import app from './app';
import { env } from './config/env';
import prisma from './lib/prisma';

const server = app.listen(env.PORT, () => {
  console.log(
    `[booking-service] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
});

const shutdown = (signal: NodeJS.Signals): void => {
  console.log(`[booking-service] received ${signal}, shutting down...`);

  const forceExit = setTimeout(() => {
    console.error('[booking-service] shutdown timeout, forcing exit');
    process.exit(1);
  }, 10000);
  forceExit.unref();

  server.close(() => {
    prisma
      .$disconnect()
      .catch((error) => console.error('[booking-service] prisma disconnect error:', error))
      .finally(() => {
        clearTimeout(forceExit);
        process.exit(0);
      });
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export default server;
