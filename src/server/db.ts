import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL?.trim();

if (!connectionString) {
  throw new Error("DATABASE_URL is required. Copy .env.example to .env and configure PostgreSQL.");
}

const databaseProtocol = new URL(connectionString).protocol;
if (databaseProtocol !== "postgres:" && databaseProtocol !== "postgresql:") {
  throw new Error("DATABASE_URL must use the postgres:// or postgresql:// protocol.");
}

const adapter = new PrismaPg({ connectionString });

// Private user fields. The app's client never returns them unless a query selects them
// explicitly, so an `include: { user: true }` can't leak emails or password hashes.
const makeAppDb = () => new PrismaClient({ adapter, omit: { user: { email: true, passwordHash: true, emailVerified: true } } });
export type AppDb = ReturnType<typeof makeAppDb>;

const globalForPrisma = globalThis as unknown as { prisma?: AppDb; authPrisma?: PrismaClient };

/** Client for tRPC procedures: private user fields are omitted by default. */
export const db = globalForPrisma.prisma ?? makeAppDb();
/** Full client, only for Auth.js (its adapter and sign-in need email and the password hash). */
export const authDb = globalForPrisma.authPrisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") { globalForPrisma.prisma = db; globalForPrisma.authPrisma = authDb; }
