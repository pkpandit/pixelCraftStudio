import { PrismaClient } from "@prisma/client";

declare global {
  // Allow global `var` declarations for Node.js process singleton
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

/**
 * Prisma Client Singleton
 * Prevents multiple instances of Prisma Client in development during hot-reloads.
 */
export const prisma =
  globalThis.prismaGlobal ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.prismaGlobal = prisma;
}

/**
 * Connect to PostgreSQL database and verify connection
 */
export async function connectDB(): Promise<void> {
  try {
    await prisma.$connect();
    console.log("[Database] PostgreSQL connected successfully via Prisma.");
  } catch (error) {
    console.error("[Database] PostgreSQL connection failed:", error);
    process.exit(1);
  }
}

/**
 * Disconnect from PostgreSQL on shutdown
 */
export async function disconnectDB(): Promise<void> {
  await prisma.$disconnect();
  console.log("[Database] PostgreSQL disconnected cleanly.");
}
