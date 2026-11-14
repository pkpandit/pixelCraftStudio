import { Prisma, AdminRole } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/appError";
import { hashPassword } from "../../utils/password";
import {
  CreateAdminInput,
  UpdateAdminInput,
  ActivityLogQueryParams,
} from "./admin.validation";

export class AdminService {
  /**
   * List all admins without exposing password hashes
   */
  async getAllAdmins() {
    return prisma.admin.findMany({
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
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Create a new administrator account (Super Admin only)
   */
  async createAdmin(
    input: CreateAdminInput,
    currentAdminId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const { name, email, password, role = "ADMIN", avatarUrl } = input;
    const normalizedEmail = email.toLowerCase().trim();

    // Check if administrator already exists
    const existing = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new AppError("An administrator with this email address already exists.", 409);
    }

    const passwordHash = await hashPassword(password);

    const created = await prisma.admin.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: (role as AdminRole) || AdminRole.ADMIN,
        avatarUrl: avatarUrl || null,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId: currentAdminId,
        action: "ADMIN_CREATE",
        entityType: "Admin",
        entityId: created.id,
        description: `Created new admin account "${created.email}" with role "${created.role}"`,
        ipAddress,
        userAgent,
      },
    });

    return created;
  }

  /**
   * Update admin role or active status (Super Admin only)
   */
  async updateAdmin(
    targetAdminId: string,
    input: UpdateAdminInput,
    currentAdminId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (currentAdminId === targetAdminId && input.isActive === false) {
      throw new AppError("You cannot deactivate your own account.", 400);
    }

    if (
      currentAdminId === targetAdminId &&
      input.role &&
      input.role !== AdminRole.SUPER_ADMIN
    ) {
      throw new AppError("You cannot demote yourself from Super Admin.", 400);
    }

    const existing = await prisma.admin.findUnique({
      where: { id: targetAdminId },
    });

    if (!existing) {
      throw new AppError("Admin not found.", 404);
    }

    const updated = await prisma.admin.update({
      where: { id: targetAdminId },
      data: {
        ...(input.role ? { role: input.role as AdminRole } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId: currentAdminId,
        action: "ADMIN_UPDATE",
        entityType: "Admin",
        entityId: targetAdminId,
        description: `Updated admin "${existing.name}" status (Role: ${updated.role}, Active: ${updated.isActive})`,
        ipAddress,
        userAgent,
      },
    });

    return updated;
  }

  /**
   * Query system audit logs
   */
  async getActivityLogs(params: ActivityLogQueryParams) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ActivityLogWhereInput = {};

    if (params.adminId) {
      where.adminId = params.adminId;
    }

    if (params.action) {
      where.action = { contains: params.action, mode: "insensitive" };
    }

    if (params.entityType) {
      where.entityType = { contains: params.entityType, mode: "insensitive" };
    }

    const [total, items] = await Promise.all([
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          admin: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }
}

export const adminService = new AdminService();
