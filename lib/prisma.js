import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) {
  console.warn('[prisma] DATABASE_URL is not set. Copy .env.example to .env and add your PostgreSQL connection string.');
}

const globalForPrisma = global;

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
