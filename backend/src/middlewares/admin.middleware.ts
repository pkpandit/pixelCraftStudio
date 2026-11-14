import { Request, Response, NextFunction } from "express";
import { AdminRole } from "@prisma/client";
import { AppError } from "../utils/appError";

/**
 * Role-based authorization middleware
 */
export function authorize(...roles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      return next(new AppError("Unauthorized: Authentication required.", 401));
    }

    if (!roles.includes(req.admin.role)) {
      return next(
        new AppError(
          `Forbidden: Insufficient privileges. Required role: ${roles.join(" or ")}`,
          403
        )
      );
    }

    next();
  };
}

/**
 * Convenience middleware for SUPER_ADMIN-only routes
 */
export const requireSuperAdmin = authorize(AdminRole.SUPER_ADMIN);

/**
 * Convenience middleware for any active admin (ADMIN or SUPER_ADMIN)
 */
export const requireAdmin = authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN);
