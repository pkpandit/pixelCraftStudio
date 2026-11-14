import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/appError";
import {
  CreateTestimonialInput,
  AdminCreateTestimonialInput,
  UpdateTestimonialInput,
  TestimonialQueryParams,
} from "./testimonial.validation";

export class TestimonialService {
  /**
   * List testimonials with pagination and approval filters
   */
  async getAll(params: TestimonialQueryParams, forceApproved: boolean = true) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.TestimonialWhereInput = {};

    if (forceApproved) {
      where.isApproved = true;
    } else if (params.isApproved !== undefined) {
      where.isApproved = params.isApproved;
    }

    if (params.productId) {
      where.productId = params.productId;
    }

    const [total, items] = await Promise.all([
      prisma.testimonial.count({ where }),
      prisma.testimonial.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            select: { id: true, title: true, slug: true },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    const sanitizedItems = forceApproved
      ? items.map((item) => ({
          ...item,
          customerEmail: null,
          status: "APPROVED" as const,
        }))
      : items.map((item) => ({
          ...item,
          status: item.isApproved ? ("APPROVED" as const) : ("PENDING" as const),
        }));

    return {
      items: sanitizedItems,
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

  /**
   * Submit new testimonial (defaults to unapproved for moderation)
   */
  async create(input: CreateTestimonialInput) {
    // If productId provided, verify it exists
    if (input.productId) {
      const product = await prisma.product.findUnique({
        where: { id: input.productId },
      });
      if (!product) {
        throw new AppError("Referenced product does not exist.", 404);
      }
    }

    return prisma.testimonial.create({
      data: {
        customerName: input.customerName,
        customerEmail: input.customerEmail || null,
        avatarUrl: input.avatarUrl || null,
        rating: input.rating,
        message: input.message,
        productId: input.productId || null,
        isApproved: false, // Default status: PENDING (requires admin moderation)
      },
    });
  }

  /**
   * Directly create a testimonial as an administrator
   */
  async createByAdmin(
    input: AdminCreateTestimonialInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (input.productId) {
      const product = await prisma.product.findUnique({
        where: { id: input.productId },
      });
      if (!product) {
        throw new AppError("Referenced product does not exist.", 404);
      }
    }

    const created = await prisma.testimonial.create({
      data: {
        customerName: input.customerName,
        customerEmail: input.customerEmail || null,
        avatarUrl: input.avatarUrl || null,
        rating: input.rating,
        message: input.message,
        productId: input.productId || null,
        isApproved: input.isApproved !== undefined ? input.isApproved : true,
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "TESTIMONIAL_ADMIN_CREATE",
        entityType: "Testimonial",
        entityId: created.id,
        description: `Admin created testimonial by "${created.customerName}" (Approved: ${created.isApproved})`,
        ipAddress,
        userAgent,
      },
    });

    return created;
  }

  /**
   * Moderate/approve testimonial
   */
  async update(
    id: string,
    input: UpdateTestimonialInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.testimonial.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Testimonial not found.", 404);
    }

    const updated = await prisma.testimonial.update({
      where: { id },
      data: {
        ...(input.isApproved !== undefined ? { isApproved: input.isApproved } : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.message ? { message: input.message } : {}),
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "TESTIMONIAL_UPDATE",
        entityType: "Testimonial",
        entityId: id,
        description: `Updated testimonial from "${existing.customerName}" (Approved: ${updated.isApproved})`,
        ipAddress,
        userAgent,
      },
    });

    return {
      ...updated,
      status: updated.isApproved ? ("APPROVED" as const) : ("PENDING" as const),
    };
  }

  /**
   * Dedicated approve testimonial
   */
  async approve(id: string, adminId?: string, ipAddress?: string, userAgent?: string) {
    const existing = await prisma.testimonial.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Testimonial not found.", 404);
    }

    const updated = await prisma.testimonial.update({
      where: { id },
      data: { isApproved: true },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "TESTIMONIAL_APPROVE",
        entityType: "Testimonial",
        entityId: id,
        description: `Approved testimonial from "${existing.customerName}"`,
        ipAddress,
        userAgent,
      },
    });

    return {
      ...updated,
      status: "APPROVED" as const,
    };
  }

  /**
   * Dedicated reject / unapprove testimonial
   */
  async reject(id: string, adminId?: string, ipAddress?: string, userAgent?: string) {
    const existing = await prisma.testimonial.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Testimonial not found.", 404);
    }

    const updated = await prisma.testimonial.update({
      where: { id },
      data: { isApproved: false },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "TESTIMONIAL_REJECT",
        entityType: "Testimonial",
        entityId: id,
        description: `Rejected testimonial from "${existing.customerName}"`,
        ipAddress,
        userAgent,
      },
    });

    return {
      ...updated,
      status: "REJECTED" as const,
    };
  }

  /**
   * Delete testimonial
   */
  async delete(id: string, adminId?: string, ipAddress?: string, userAgent?: string) {
    const existing = await prisma.testimonial.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Testimonial not found.", 404);
    }

    await prisma.testimonial.delete({ where: { id } });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "TESTIMONIAL_DELETE",
        entityType: "Testimonial",
        entityId: id,
        description: `Deleted testimonial by "${existing.customerName}"`,
        ipAddress,
        userAgent,
      },
    });
  }
}

export const testimonialService = new TestimonialService();
