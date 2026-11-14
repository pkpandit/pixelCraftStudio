import { Request, Response, NextFunction } from "express";
import { authService } from "./auth.service";
import { sendResponse } from "../../utils/apiResponse";
import { env } from "../../config/env";
import { AppError } from "../../utils/appError";
import {
  RegisterInput,
  LoginInput,
  UpdateProfileInput,
  ChangePasswordInput,
} from "./auth.validation";

// Helper to set HTTP-only, secure, SameSite, path-scoped cookie for refresh token
const setRefreshTokenCookie = (res: Response, token: string): void => {
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/api/auth", // Scoped exclusively to authentication endpoints
  });
};

// Helper to clear refresh token cookie
const clearRefreshTokenCookie = (res: Response): void => {
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
    path: "/api/auth",
  });
};

export class AuthController {
  /**
   * POST /api/auth/register
   */
  async register(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const body = req.body as RegisterInput;
      const result = await authService.register(
        body,
        req.ip,
        req.headers["user-agent"]
      );

      setRefreshTokenCookie(res, result.tokens.refreshToken);

      sendResponse({
        res,
        statusCode: 201,
        message: "Administrator registered successfully.",
        data: {
          admin: result.admin,
          accessToken: result.tokens.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/login
   */
  async login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const body = req.body as LoginInput;
      const result = await authService.login(
        body,
        req.ip,
        req.headers["user-agent"]
      );

      setRefreshTokenCookie(res, result.tokens.refreshToken);

      sendResponse({
        res,
        statusCode: 200,
        message: "Authenticated successfully.",
        data: {
          admin: result.admin,
          accessToken: result.tokens.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/refresh
   */
  async refresh(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      // Extract from HTTP-only cookie first, fallback to request body
      const rawRefreshToken =
        req.cookies?.refreshToken || req.body?.refreshToken;

      if (!rawRefreshToken) {
        throw new AppError("Refresh token is required.", 401);
      }

      const result = await authService.refreshToken(
        rawRefreshToken,
        req.ip,
        req.headers["user-agent"]
      );

      setRefreshTokenCookie(res, result.tokens.refreshToken);

      sendResponse({
        res,
        statusCode: 200,
        message: "Session refreshed successfully.",
        data: {
          admin: result.admin,
          accessToken: result.tokens.accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/logout
   */
  async logout(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      clearRefreshTokenCookie(res);

      await authService.logout(
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Logged out successfully.",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/auth/me
   */
  async getMe(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const admin = await authService.getProfile(req.admin!.id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Administrator profile retrieved successfully.",
        data: { admin },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/auth/profile
   */
  async updateProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const body = req.body as UpdateProfileInput;
      const admin = await authService.updateProfile(
        req.admin!.id,
        body,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Profile updated successfully.",
        data: { admin },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/auth/change-password
   */
  async changePassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const body = req.body as ChangePasswordInput;
      await authService.changePassword(
        req.admin!.id,
        body,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Password changed successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
