import { AdminRole, Admin } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { hashPassword, comparePassword } from "../../utils/password";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../utils/jwt";
import { AppError } from "../../utils/appError";
import {
  RegisterInput,
  LoginInput,
  UpdateProfileInput,
  ChangePasswordInput,
} from "./auth.validation";

export type SafeAdmin = Omit<Admin, "passwordHash">;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  admin: SafeAdmin;
  tokens: AuthTokens;
}

export class AuthService {
  /**
   * Register a new Administrator
   * If this is the very first admin in the database, automatically promote to SUPER_ADMIN.
   */
  async register(
    input: RegisterInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AuthResult> {
    const { name, email, password, role } = input;
    const normalizedEmail = email.toLowerCase().trim();

    // Check if administrator already exists
    const existing = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new AppError("An administrator with this email address already exists.", 409);
    }

    // Auto-promote first user to SUPER_ADMIN
    const totalAdmins = await prisma.admin.count();
    const assignedRole: AdminRole =
      totalAdmins === 0
        ? AdminRole.SUPER_ADMIN
        : (role as AdminRole) || AdminRole.ADMIN;

    const passwordHash = await hashPassword(password);

    const admin = await prisma.admin.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: assignedRole,
        isActive: true,
      },
    });

    // Record audit trail
    await prisma.activityLog.create({
      data: {
        adminId: admin.id,
        action: "ADMIN_REGISTER",
        entityType: "Admin",
        entityId: admin.id,
        description: `Registered admin "${admin.name}" with role ${assignedRole}`,
        ipAddress,
        userAgent,
      },
    });

    const accessToken = signAccessToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const refreshToken = signRefreshToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const { passwordHash: _, ...safeAdmin } = admin;
    return {
      admin: safeAdmin,
      tokens: { accessToken, refreshToken },
    };
  }

  /**
   * Authenticate Administrator and issue JWT access and refresh tokens
   */
  async login(
    input: LoginInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AuthResult> {
    const { email, password } = input;
    const normalizedEmail = email.toLowerCase().trim();

    const admin = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (!admin) {
      throw new AppError("Invalid email or password.", 401);
    }

    if (!admin.isActive) {
      throw new AppError(
        "Your account has been deactivated. Please contact an administrator.",
        403
      );
    }

    const isValidPassword = await comparePassword(password, admin.passwordHash);
    if (!isValidPassword) {
      throw new AppError("Invalid email or password.", 401);
    }

    // Update lastLoginAt timestamp
    await prisma.admin.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    // Record login in audit trail
    await prisma.activityLog.create({
      data: {
        adminId: admin.id,
        action: "ADMIN_LOGIN",
        entityType: "Admin",
        entityId: admin.id,
        description: `Successful login from ${ipAddress || "unknown"}`,
        ipAddress,
        userAgent,
      },
    });

    const accessToken = signAccessToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const refreshToken = signRefreshToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const { passwordHash: _, ...safeAdmin } = admin;
    return {
      admin: safeAdmin,
      tokens: { accessToken, refreshToken },
    };
  }

  /**
   * Rotate and refresh access token using valid refresh token
   */
  async refreshToken(
    rawRefreshToken: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AuthResult> {
    if (!rawRefreshToken) {
      throw new AppError("Refresh token is required.", 400);
    }

    // Verify token validity
    const decoded = verifyRefreshToken(rawRefreshToken);

    const admin = await prisma.admin.findUnique({
      where: { id: decoded.id },
    });

    if (!admin) {
      throw new AppError("Administrator associated with this token no longer exists.", 401);
    }

    if (!admin.isActive) {
      throw new AppError("Your account has been deactivated.", 403);
    }

    // Record audit trail
    await prisma.activityLog.create({
      data: {
        adminId: admin.id,
        action: "ADMIN_TOKEN_REFRESH",
        entityType: "Admin",
        entityId: admin.id,
        description: `Refreshed session tokens from ${ipAddress || "unknown"}`,
        ipAddress,
        userAgent,
      },
    });

    // Issue newly rotated tokens
    const accessToken = signAccessToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const refreshToken = signRefreshToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const { passwordHash: _, ...safeAdmin } = admin;
    return {
      admin: safeAdmin,
      tokens: { accessToken, refreshToken },
    };
  }

  /**
   * Logout and record action in audit log
   */
  async logout(
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "ADMIN_LOGOUT",
          entityType: "Admin",
          entityId: adminId,
          description: `Logged out from ${ipAddress || "unknown"}`,
          ipAddress,
          userAgent,
        },
      });
    }
  }

  /**
   * Retrieve safe profile of authenticated administrator
   */
  async getProfile(adminId: string): Promise<SafeAdmin> {
    const admin = await prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin) {
      throw new AppError("Administrator not found.", 404);
    }

    const { passwordHash: _, ...safeAdmin } = admin;
    return safeAdmin;
  }

  /**
   * Update profile details (name, avatarUrl)
   */
  async updateProfile(
    adminId: string,
    input: UpdateProfileInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<SafeAdmin> {
    const { name, avatarUrl } = input;

    const updated = await prisma.admin.update({
      where: { id: adminId },
      data: {
        ...(name ? { name } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
      },
    });

    // Record audit trail
    await prisma.activityLog.create({
      data: {
        adminId,
        action: "ADMIN_PROFILE_UPDATE",
        entityType: "Admin",
        entityId: adminId,
        description: "Updated administrator profile information",
        ipAddress,
        userAgent,
      },
    });

    const { passwordHash: _, ...safeAdmin } = updated;
    return safeAdmin;
  }

  /**
   * Change administrator password
   */
  async changePassword(
    adminId: string,
    input: ChangePasswordInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const { currentPassword, newPassword } = input;

    const admin = await prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!admin) {
      throw new AppError("Administrator not found.", 404);
    }

    const isMatch = await comparePassword(currentPassword, admin.passwordHash);
    if (!isMatch) {
      throw new AppError("Current password is incorrect.", 400);
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.admin.update({
      where: { id: adminId },
      data: { passwordHash },
    });

    // Record audit trail
    await prisma.activityLog.create({
      data: {
        adminId,
        action: "ADMIN_PASSWORD_CHANGE",
        entityType: "Admin",
        entityId: adminId,
        description: "Administrator updated account password",
        ipAddress,
        userAgent,
      },
    });
  }
}

export const authService = new AuthService();
