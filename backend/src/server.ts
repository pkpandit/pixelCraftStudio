import http from "http";
import app from "./app";
import { env } from "./config/env";
import { connectDB, disconnectDB } from "./config/prisma";

const server = http.createServer(app);

async function startServer(): Promise<void> {
  // 1. Establish database connection
  await connectDB();

  // 2. Start HTTP server
  server.listen(env.PORT, () => {
    console.log(`🚀 PixelCraftStudio Server listening on http://localhost:${env.PORT} [${env.NODE_ENV}]`);
    console.log(`🔗 Health check available at: http://localhost:${env.PORT}/api/health`);
    console.log(`🌐 CORS allowed origin: ${env.FRONTEND_URL}`);
  });
}

async function gracefulShutdown(signal: string): Promise<void> {
  console.log(`\n🛑 Received ${signal}. Initiating graceful shutdown...`);

  server.close(async () => {
    console.log("🔒 Closed out remaining HTTP connections");
    await disconnectDB();
    process.exit(0);
  });

  // Force close after 10 seconds if hanging
  setTimeout(() => {
    console.error("⚠️ Forcefully terminating server process after timeout");
    process.exit(1);
  }, 10000);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

process.on("unhandledRejection", (reason: Error | unknown) => {
  console.error("💥 Unhandled Rejection at:", reason);
});

process.on("uncaughtException", (error: Error) => {
  console.error("💥 Uncaught Exception:", error);
  process.exit(1);
});

startServer();

export default server;
