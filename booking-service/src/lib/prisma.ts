import { PrismaClient } from '@prisma/client';

/**
 * Prisma singleton.
 *
 * Serverless runtimes (Vercel) may reuse a warm Node.js process between
 * invocations. Caching the client on `globalThis` prevents exhausting the
 * database connection pool with a new PrismaClient per request.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
