import { Prisma, ContactMessageStatus } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/appError";
import { CreateContactInput, ContactQueryParams } from "./contact.validation";

export class ContactService {
  /**
   * Save public contact message
   */
  async create(input: CreateContactInput) {
    if (input.honeypot && input.honeypot.trim() !== "") {
      throw new AppError("Spam bot activity detected. Submission rejected.", 400);
    }

    let resolvedSubject = input.subject?.trim() || null;
    if (!resolvedSubject && input.service) {
      resolvedSubject = `Inquiry: ${input.service}`;
    }

    let resolvedMessage = input.message.trim();
    const metadataParts: string[] = [];
    if (input.service && !resolvedSubject?.includes(input.service)) {
      metadataParts.push(`Service: ${input.service}`);
    }
    if (input.budget) {
      metadataParts.push(`Budget: ${input.budget}`);
    }
    if (metadataParts.length > 0) {
      resolvedMessage = `${metadataParts.join(" | ")}\n\n${resolvedMessage}`;
    }

    return prisma.contactMessage.create({
      data: {
        name: input.name.trim(),
        email: input.email.toLowerCase().trim(),
        phone: input.phone?.trim() || null,
        subject: resolvedSubject,
        message: resolvedMessage,
        status: "NEW",
      },
    });
  }

  /**
   * Admin: List messages with filtering and pagination
   */
  async getAll(params: ContactQueryParams) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ContactMessageWhereInput = {};

    if (params.status) {
      where.status = params.status;
    }

    if (params.search && params.search.trim().length > 0) {
      const term = params.search.trim();
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { subject: { contains: term, mode: "insensitive" } },
        { message: { contains: term, mode: "insensitive" } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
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

  /**
   * Admin: Read single message (auto-marks NEW to READ)
   */
  async getById(id: string) {
    const message = await prisma.contactMessage.findUnique({ where: { id } });

    if (!message) {
      throw new AppError("Message not found.", 404);
    }

    if (message.status === "NEW") {
      return prisma.contactMessage.update({
        where: { id },
        data: { status: "READ" },
      });
    }

    return message;
  }

  /**
   * Admin: Update message status (e.g. REPLIED, ARCHIVED)
   */
  async updateStatus(
    id: string,
    status: ContactMessageStatus,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.contactMessage.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Message not found.", 404);
    }

    const updated = await prisma.contactMessage.update({
      where: { id },
      data: { status },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "CONTACT_STATUS_UPDATE",
        entityType: "ContactMessage",
        entityId: id,
        description: `Marked message from "${existing.name}" as ${status}`,
        ipAddress,
        userAgent,
      },
    });

    return updated;
  }

  /**
   * Admin: Delete message
   */
  async delete(id: string, adminId?: string, ipAddress?: string, userAgent?: string) {
    const existing = await prisma.contactMessage.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError("Message not found.", 404);
    }

    await prisma.contactMessage.delete({ where: { id } });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "CONTACT_DELETE",
        entityType: "ContactMessage",
        entityId: id,
        description: `Deleted message from "${existing.name}"`,
        ipAddress,
        userAgent,
      },
    });
  }
}

export const contactService = new ContactService();
