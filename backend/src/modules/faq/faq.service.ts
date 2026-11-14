import { Prisma, Faq } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/appError";
import { getPaginationMeta, PaginationMeta } from "../../utils/pagination";
import {
  CreateFaqInput,
  UpdateFaqInput,
  FaqQueryParams,
} from "./faq.validation";

export interface PaginatedFaqs {
  items: Faq[];
  meta: PaginationMeta;
}

export class FaqService {
  /**
   * Search, filter, sort, and paginate FAQs
   */
  async getAll(params: FaqQueryParams): Promise<PaginatedFaqs> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 50));
    const skip = (page - 1) * limit;

    const where: Prisma.FaqWhereInput = {};

    // Filter by active status (public views enforce isActive: true)
    if (!params.includeInactive) {
      where.isActive = true;
    }

    // Filter by category
    if (params.category && params.category.trim() !== "" && params.category !== "All") {
      where.category = {
        equals: params.category.trim(),
        mode: "insensitive",
      };
    }

    // Keyword search across question, answer, category
    if (params.search && params.search.trim().length > 0) {
      const query = params.search.trim();
      where.OR = [
        { question: { contains: query, mode: "insensitive" } },
        { answer: { contains: query, mode: "insensitive" } },
        { category: { contains: query, mode: "insensitive" } },
      ];
    }

    // Determine sorting order (default: sortOrder ascending, then newest)
    let orderBy: Prisma.FaqOrderByWithRelationInput | Prisma.FaqOrderByWithRelationInput[] = [
      { sortOrder: "asc" },
      { createdAt: "desc" },
    ];

    if (params.sort === "newest") {
      orderBy = { createdAt: "desc" };
    } else if (params.sort === "oldest") {
      orderBy = { createdAt: "asc" };
    } else if (params.sort === "sortOrder") {
      orderBy = [{ sortOrder: "asc" }, { createdAt: "desc" }];
    } else if (params.sort === "question-asc") {
      orderBy = { question: "asc" };
    } else if (params.sort === "question-desc") {
      orderBy = { question: "desc" };
    }

    // Parallel count and fetch
    const [total, items] = await Promise.all([
      prisma.faq.count({ where }),
      prisma.faq.findMany({
        where,
        skip,
        take: limit,
        orderBy,
      }),
    ]);

    const meta = getPaginationMeta(total, page, limit);

    return {
      items,
      meta,
    };
  }

  /**
   * Find FAQ by primary ID
   */
  async getById(id: string): Promise<Faq> {
    const faq = await prisma.faq.findUnique({
      where: { id },
    });

    if (!faq) {
      throw new AppError(`FAQ not found with ID: "${id}"`, 404);
    }

    return faq;
  }

  /**
   * Create a new FAQ with duplicate question check and audit log
   */
  async create(
    input: CreateFaqInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Faq> {
    // 1. Prevent duplicate question
    const normalizedQuestion = input.question.trim();
    const existing = await prisma.faq.findFirst({
      where: {
        question: {
          equals: normalizedQuestion,
          mode: "insensitive",
        },
      },
    });

    if (existing) {
      throw new AppError(`An FAQ with the question "${normalizedQuestion}" already exists.`, 409);
    }

    // 2. Insert record into database
    const faq = await prisma.faq.create({
      data: {
        question: normalizedQuestion,
        answer: input.answer.trim(),
        category: input.category.trim(),
        isActive: input.isActive ?? true,
        sortOrder: input.sortOrder ?? 0,
      },
    });

    // 3. Record audit log
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "FAQ_CREATE",
          entityType: "Faq",
          entityId: faq.id,
          description: `Created FAQ "${faq.question}" in category "${faq.category}"`,
          ipAddress,
          userAgent,
        },
      });
    }

    return faq;
  }

  /**
   * Update an existing FAQ with collision checks and audit log
   */
  async update(
    id: string,
    input: UpdateFaqInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Faq> {
    // 1. Verify existence
    const existing = await this.getById(id);

    // 2. Handle duplicate question check
    if (input.question && input.question.trim().toLowerCase() !== existing.question.toLowerCase()) {
      const duplicate = await prisma.faq.findFirst({
        where: {
          question: {
            equals: input.question.trim(),
            mode: "insensitive",
          },
          id: { not: id },
        },
      });

      if (duplicate) {
        throw new AppError(`An FAQ with the question "${input.question.trim()}" already exists.`, 409);
      }
    }

    // 3. Update record
    const updated = await prisma.faq.update({
      where: { id },
      data: {
        ...(input.question !== undefined ? { question: input.question.trim() } : {}),
        ...(input.answer !== undefined ? { answer: input.answer.trim() } : {}),
        ...(input.category !== undefined ? { category: input.category.trim() } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });

    // 4. Audit log
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "FAQ_UPDATE",
          entityType: "Faq",
          entityId: id,
          description: `Updated FAQ "${updated.question}"`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }

  /**
   * Delete an FAQ
   */
  async delete(
    id: string,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Faq> {
    const existing = await this.getById(id);

    const deleted = await prisma.faq.delete({
      where: { id },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "FAQ_DELETE",
          entityType: "Faq",
          entityId: id,
          description: `Deleted FAQ "${existing.question}"`,
          ipAddress,
          userAgent,
        },
      });
    }

    return deleted;
  }

  /**
   * Update active status
   */
  async updateStatus(
    id: string,
    isActive: boolean,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Faq> {
    const existing = await this.getById(id);

    const updated = await prisma.faq.update({
      where: { id },
      data: { isActive },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "FAQ_STATUS_UPDATE",
          entityType: "Faq",
          entityId: id,
          description: `Changed FAQ "${existing.question}" active status to ${isActive}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }
}

export const faqService = new FaqService();
