import express, { Application, Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { corsOptions } from "./config/cors";
import { prisma } from "./config/prisma";
import { errorMiddleware } from "./middlewares/error.middleware";
import { AppError } from "./utils/appError";
import { sendResponse } from "./utils/apiResponse";

// Module Route Imports
import authRoutes from "./modules/auth/auth.routes";
import categoryRoutes, { categoryAdminRoutes } from "./modules/category/category.routes";
import productRoutes, { productAdminRoutes } from "./modules/product/product.routes";
import orderRoutes from "./modules/order/order.routes";
import customerRoutes from "./modules/customer/customer.routes";
import testimonialRoutes, { testimonialAdminRoutes } from "./modules/testimonial/testimonial.routes";
import contactRoutes, { contactAdminRoutes } from "./modules/contact/contact.routes";
import dashboardRoutes from "./modules/dashboard/dashboard.routes";
import adminRoutes from "./modules/admin/admin.routes";
import uploadRoutes from "./modules/upload/upload.routes";
import projectRoutes, { projectAdminRoutes } from "./modules/project/project.routes";
import serviceRoutes, { serviceAdminRoutes } from "./modules/service/service.routes";
import faqRoutes, { faqAdminRoutes } from "./modules/faq/faq.routes";
import webhookRoutes from "./modules/webhook/webhook.routes";
import checkoutRoutes from "./modules/checkout/checkout.routes";

const app: Application = express();

// Trust first proxy hop for accurate client IP identification (Rate limiting & Security logging)
app.set("trust proxy", 1);

// =============================================================================
// Security & Core Middlewares
// =============================================================================
app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());

if (env.NODE_ENV !== "test") {
  app.use(morgan(env.NODE_ENV === "development" ? "dev" : "combined"));
}

// =============================================================================
// Webhooks (Must be mounted before global express.json to preserve raw Buffer)
// =============================================================================
app.use(
  "/api/webhooks",
  express.raw({ type: "*/*" }),
  webhookRoutes
);
app.use(
  "/api/v1/webhooks",
  express.raw({ type: "*/*" }),
  webhookRoutes
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// =============================================================================
// Base & Health Routes
// =============================================================================

// Root welcome status
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    name: "PixelCraftStudio Modular REST API",
    version: "1.0.0",
    status: "active",
    healthCheck: "/api/health",
    modules: [
      "/api/auth",
      "/api/categories",
      "/api/admin/categories",
      "/api/products",
      "/api/admin/products",
      "/api/orders",
      "/api/customers",
      "/api/testimonials",
      "/api/admin/testimonials",
      "/api/contact",
      "/api/admin/messages",
      "/api/dashboard",
      "/api/admin",
      "/api/upload",
      "/api/projects",
      "/api/admin/projects",
      "/api/services",
      "/api/admin/services",
      "/api/faqs",
      "/api/admin/faqs",
      "/api/webhooks/stripe",
      "/api/checkout/create-session",
    ],
  });
});

// Health check endpoint: GET /api/health
app.get("/api/health", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    // Ping database through Prisma
    await prisma.$queryRaw`SELECT 1`;

    sendResponse({
      res,
      statusCode: 200,
      message: "PixelCraftStudio API is healthy and operational.",
      data: {
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
        database: "PostgreSQL Connected (Prisma)",
      },
    });
  } catch (error) {
    next(new AppError(`Database health probe failed: ${(error as Error).message}`, 503));
  }
});

// =============================================================================
// API Modules (Mounted on /api and /api/v1 for version resilience)
// =============================================================================
app.use("/api/auth", authRoutes);
app.use("/api/v1/auth", authRoutes);

app.use("/api/categories", categoryRoutes);
app.use("/api/v1/categories", categoryRoutes);

app.use("/api/products", productRoutes);
app.use("/api/v1/products", productRoutes);

app.use("/api/orders", orderRoutes);
app.use("/api/v1/orders", orderRoutes);

app.use("/api/checkout", checkoutRoutes);
app.use("/api/v1/checkout", checkoutRoutes);

app.use("/api/customers", customerRoutes);
app.use("/api/v1/customers", customerRoutes);

app.use("/api/testimonials", testimonialRoutes);
app.use("/api/v1/testimonials", testimonialRoutes);

app.use("/api/contact", contactRoutes);
app.use("/api/v1/contact", contactRoutes);
app.use("/api/inquiries", contactRoutes);
app.use("/api/v1/inquiries", contactRoutes);

app.use("/api/dashboard", dashboardRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);

app.use("/api/admin", adminRoutes);
app.use("/api/v1/admin", adminRoutes);

app.use("/api/upload", uploadRoutes);
app.use("/api/v1/upload", uploadRoutes);

app.use("/api/admin/categories", categoryAdminRoutes);
app.use("/api/v1/admin/categories", categoryAdminRoutes);

app.use("/api/admin/products", productAdminRoutes);
app.use("/api/v1/admin/products", productAdminRoutes);

app.use("/api/projects", projectRoutes);
app.use("/api/v1/projects", projectRoutes);

app.use("/api/admin/projects", projectAdminRoutes);
app.use("/api/v1/admin/projects", projectAdminRoutes);

app.use("/api/services", serviceRoutes);
app.use("/api/v1/services", serviceRoutes);

app.use("/api/admin/services", serviceAdminRoutes);
app.use("/api/v1/admin/services", serviceAdminRoutes);

app.use("/api/faqs", faqRoutes);
app.use("/api/v1/faqs", faqRoutes);

app.use("/api/admin/faqs", faqAdminRoutes);
app.use("/api/v1/admin/faqs", faqAdminRoutes);

app.use("/api/admin/messages", contactAdminRoutes);
app.use("/api/v1/admin/messages", contactAdminRoutes);

app.use("/api/admin/testimonials", testimonialAdminRoutes);
app.use("/api/v1/admin/testimonials", testimonialAdminRoutes);

// =============================================================================
// Unmatched Routes & Error Handling
// =============================================================================
app.all("*", (req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
});

// Centralized Error Handler
app.use(errorMiddleware);

export default app;
