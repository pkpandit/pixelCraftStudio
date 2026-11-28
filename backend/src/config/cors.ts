import { CorsOptions } from "cors";
import { env } from "./env";

// Exact origin whitelist:
// In development: http://localhost:3000 (and configured FRONTEND_URL/CLIENT_URL)
// In production: strictly the configured frontend domain(s)
// Automatically strips trailing slashes and supports comma-separated domains
const rawOrigins: string[] =
  env.NODE_ENV === "production"
    ? [env.FRONTEND_URL, env.CLIENT_URL]
    : ["http://localhost:3000", env.FRONTEND_URL, env.CLIENT_URL];

const allowedOrigins: string[] = Array.from(
  new Set(
    rawOrigins
      .filter((url): url is string => Boolean(url && typeof url === "string"))
      .flatMap((url) => url.split(","))
      .map((url) => url.trim().replace(/\/+$/, ""))
      .filter((url) => url.length > 0)
  )
);

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Non-browser server-to-server requests (e.g. Stripe webhooks, curl, internal jobs)
    // do not send an Origin header.
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked: Origin "${origin}" is not authorized.`));
  },
  // Keep credentials: true only because HTTP-only refresh token cookies are used for admin auth
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "x-order-token",
    "x-download-token",
  ],
  exposedHeaders: [
    "X-RateLimit-Limit",
    "X-RateLimit-Remaining",
    "X-RateLimit-Reset",
    "Retry-After",
  ],
  maxAge: 86400, // 24 hours preflight cache
};
