import { PrismaClient } from '../src/generated/prisma/index.js';
import dotenv from 'dotenv';

// Load environment variables first
dotenv.config();

// Global variable to store the Prisma client instance
// In Node.js ESM, we use globalThis instead of global
const globalForPrisma = globalThis;

// Create a singleton instance of Prisma Client
// Only log queries if DEBUG_PRISMA=true, otherwise only errors
const shouldLogQueries = process.env.DEBUG_PRISMA === 'true' || 
  (process.env.NODE_ENV === 'development' && process.env.PRISMA_LOG_QUERIES === 'true');
const prisma = globalForPrisma.__prisma || new PrismaClient({
  log: shouldLogQueries ? ['query', 'error', 'warn'] : ['error', 'warn'],
});

// In development, store the client on the global object to prevent
// multiple instances during hot reloads
if (process.env.NODE_ENV === 'development') {
  globalForPrisma.__prisma = prisma;
}

// Export the Prisma client instance
export default prisma;

