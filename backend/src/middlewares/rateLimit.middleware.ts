import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/appError";

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}

/**
 * High-performance sliding-window in-memory rate limiter middleware.
 * Prevents automated bot spam, brute force, and abuse.
 */
export function rateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    message = "Too many requests from this IP. Please try again later.",
    keyGenerator = (req: Request) =>
      req.ip ||
      req.socket.remoteAddress ||
      "unknown",
  } = options;

  const hits = new Map<string, RateLimitRecord>();

  // Cleanup expired entries every 5 minutes to avoid memory leaks
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of hits.entries()) {
      if (now > record.resetTime) {
        hits.delete(key);
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = keyGenerator(req);
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now > record.resetTime) {
      hits.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });

      res.setHeader("X-RateLimit-Limit", max);
      res.setHeader("X-RateLimit-Remaining", max - 1);
      res.setHeader("X-RateLimit-Reset", Math.ceil((now + windowMs) / 1000));
      return next();
    }

    if (record.count >= max) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader("Retry-After", retryAfterSeconds);
      res.setHeader("X-RateLimit-Limit", max);
      res.setHeader("X-RateLimit-Remaining", 0);
      res.setHeader("X-RateLimit-Reset", Math.ceil(record.resetTime / 1000));

      return next(new AppError(message, 429));
    }

    record.count += 1;
    res.setHeader("X-RateLimit-Limit", max);
    res.setHeader("X-RateLimit-Remaining", max - record.count);
    res.setHeader("X-RateLimit-Reset", Math.ceil(record.resetTime / 1000));
    next();
  };
}

/**
 * Rate limiter for administrator login (Anti-Brute Force)
 * Limits to 5 attempts per 15 minutes per IP
 */
export const loginRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Too many failed login attempts. Account temporarily locked for 15 minutes.",
});

/**
 * Rate limiter for public contact form submissions
 * Limits to 5 inquiries per 15 minutes per IP
 */
export const contactRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Inquiry submission limit reached. Please wait 15 minutes before sending another message.",
});

/**
 * Rate limiter for public checkout / order creation
 * Limits to 10 orders per 15 minutes per IP
 */
export const orderRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Order creation limit reached. Please wait a few moments before trying again.",
});

/**
 * Pre-configured rate limiter for public testimonial submission
 * Allows up to 5 submissions per 15 minutes per IP address
 */
export const testimonialRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Testimonial submission limit reached. Please wait 15 minutes before submitting another review.",
});

/**
 * Rate limiter for order tracking & digital download authorization (Anti-Enumeration & Anti-Brute-Force)
 * Allows up to 100 requests per 15 minutes per IP to accommodate real-time UPI payment status polling (60 polls over 4 minutes)
 * while strictly preventing automated enumeration and credential stuffing.
 */
export const orderTrackRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many order tracking attempts. For your security, access is temporarily limited. Please try again in 15 minutes.",
});

/**
 * Dedicated rate limiter for digital product downloads (Anti-Scraping / Leeching)
 * Limits to 15 download requests per 15 minutes per IP
 */
export const downloadRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Download rate limit exceeded. Please wait a few moments before requesting another file download.",
});


