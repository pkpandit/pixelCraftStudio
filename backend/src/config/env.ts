import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default("5000").transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required for PostgreSQL and Prisma"),
  FRONTEND_URL: z.string().default("http://localhost:3000"),
  CLIENT_URL: z.string().default("http://localhost:3000"),
  JWT_SECRET: z.string().min(8, "JWT_SECRET or JWT_ACCESS_SECRET must be at least 8 characters"),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default("15m"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_MERCHANT_VPA: z.string().default("pixelcraft@razorpay"),
  SUPER_ADMIN_NAME: z.string().default("Studio Superadmin"),
  SUPER_ADMIN_EMAIL: z.string().email().default("admin@pixelcraftstudio.com"),
  SUPER_ADMIN_PASSWORD: z.string().min(8).default("AdminPassword123!"),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === "production") {
    if (data.SUPER_ADMIN_PASSWORD === "AdminPassword123!") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SUPER_ADMIN_PASSWORD"],
        message:
          "In production, SUPER_ADMIN_PASSWORD must be changed from the default 'AdminPassword123!'",
      });
    }
    const accessSecret = data.JWT_ACCESS_SECRET || data.JWT_SECRET;
    if (!accessSecret || accessSecret.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_ACCESS_SECRET"],
        message:
          "In production, JWT_ACCESS_SECRET (or JWT_SECRET) must be at least 32 characters long.",
      });
    }
    if (!data.JWT_REFRESH_SECRET || data.JWT_REFRESH_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_REFRESH_SECRET"],
        message:
          "In production, JWT_REFRESH_SECRET must be at least 32 characters long.",
      });
    }
  }
});

// Normalize input so CLIENT_URL / JWT_ACCESS_SECRET map cleanly
const rawEnv = {
  ...process.env,
  FRONTEND_URL: process.env.FRONTEND_URL || process.env.CLIENT_URL || "http://localhost:3000",
  CLIENT_URL: process.env.CLIENT_URL || process.env.FRONTEND_URL || "http://localhost:3000",
  JWT_SECRET:
    process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production" ? "" : "default_super_secret_jwt_key_12345"),
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || "15m",
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || "15m",
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_key",
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || "whsec_placeholder_secret",
  STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY || "pk_test_placeholder_key",
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder_key_id",
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || "placeholder_secret_key",
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || "placeholder_webhook_secret",
  RAZORPAY_MERCHANT_VPA: process.env.RAZORPAY_MERCHANT_VPA || "pixelcraft@razorpay",
  SUPER_ADMIN_NAME: process.env.SUPER_ADMIN_NAME || "Studio Superadmin",
  SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL || "admin@pixelcraftstudio.com",
  SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD || "AdminPassword123!",
};

const parsedEnv = envSchema.safeParse(rawEnv);

if (!parsedEnv.success) {
  console.error("❌ Invalid environment variables configuration:");
  console.error(parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
