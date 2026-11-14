import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/prisma";
import { verifyAccessToken } from "../utils/jwt";
import { AppError } from "../utils/appError";

/**
 * Validates JWT Bearer access token and attaches authenticated admin to req.admin
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined;

    // 1. Check Authorization Bearer header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }
    // 2. Check cookies fallback
    else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      throw new AppError("Access denied. Please provide a valid Bearer authentication token.", 401);
    }

    // Verify token
    const decoded = verifyAccessToken(token);

    // Look up administrator in PostgreSQL via Prisma
    const currentAdmin = await prisma.admin.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!currentAdmin) {
      throw new AppError("The administrator belonging to this session no longer exists.", 401);
    }

    if (!currentAdmin.isActive) {
      throw new AppError("Your account has been deactivated. Please contact support.", 403);
    }

    req.admin = currentAdmin;
    next();
  } catch (error) {
    next(error);
  }
}
