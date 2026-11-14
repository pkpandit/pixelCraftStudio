import { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "../utils/appError";
import { env } from "../config/env";

/**
 * Centralized Global Error Handler Middleware
 */
export function errorMiddleware(
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  let statusCode = 500;
  let message = "Internal server error";
  let errors: unknown = undefined;

  // Custom AppError
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  }
  // Zod Validation Errors
  else if (err instanceof ZodError) {
    statusCode = 400;
    message = "Request validation failed";
    errors = err.errors.map((e) => ({
      field: e.path.join("."),
      message: e.message,
    }));
  }
  // Prisma Known Database Errors
  else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002": {
        statusCode = 409;
        const target = (err.meta?.target as string[]) || ["field"];
        message = `Unique constraint violation: A record with this ${target.join(", ")} already exists.`;
        errors = { fields: target };
        break;
      }
      case "P2025": {
        statusCode = 404;
        message = (err.meta?.cause as string) || "The requested database record was not found.";
        break;
      }
      case "P2003": {
        statusCode = 400;
        message = "Foreign key constraint failure: Referenced entity does not exist.";
        break;
      }
      case "P2000": {
        statusCode = 400;
        message = "Provided input value is too long for the database column.";
        break;
      }
      default: {
        statusCode = 400;
        message = `Database query error [${err.code}]: ${err.message}`;
        break;
      }
    }
  }
  // Prisma Schema Validation Errors
  else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    message = "Invalid database query parameters or payload structure.";
    errors = err.message;
  }
  // JWT Errors
  else if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token. Please sign in again.";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Authentication token expired. Please sign in again.";
  }
  // General Fallback
  else if (err.message) {
    message = err.message;
  }

  if (env.NODE_ENV === "development") {
    console.error("💥 [Error] Caught:", err);
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(errors ? { errors } : {}),
    ...(env.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
}
