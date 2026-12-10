import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const connectionString = process.env.DATABASE_URL?.trim();

if (!connectionString) {
  throw new Error("DATABASE_URL is required. Copy .env.example to .env and configure PostgreSQL.");
}

const databaseProtocol = new URL(connectionString).protocol;
if (databaseProtocol !== "postgres:" && databaseProtocol !== "postgresql:") {
  throw new Error("DATABASE_URL must use the postgres:// or postgresql:// protocol.");
}

const adapter = new PrismaPg({ connectionString });
export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
