import { Prisma, Service } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { slugify } from "../../utils/slugify";
import { AppError } from "../../utils/appError";
import { getPaginationMeta, PaginationMeta } from "../../utils/pagination";
import {
  CreateServiceInput,
  UpdateServiceInput,
  ServiceQueryParams,
} from "./service.validation";

export interface PaginatedServices {
  items: Service[];
  meta: PaginationMeta;
}

export class ServiceService {
  /**
   * Search, filter, sort, and paginate services
   */
  async getAll(params: ServiceQueryParams): Promise<PaginatedServices> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 50));
    const skip = (page - 1) * limit;

    const where: Prisma.ServiceWhereInput = {};

    // Filter by active status (public views enforce isActive: true)
    if (!params.includeInactive) {
      where.isActive = true;
    }

    // Filter by popular flag
    if (params.popular !== undefined) {
      where.popular = params.popular;
    }

    // Keyword search across title, shortDesc, description
    if (params.search && params.search.trim().length > 0) {
      const query = params.search.trim();
      where.OR = [
        { title: { contains: query, mode: "insensitive" } },
        { shortDesc: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ];
    }

    // Determine sorting order (default: sorted by sortOrder ascending, then newest)
    let orderBy: Prisma.ServiceOrderByWithRelationInput | Prisma.ServiceOrderByWithRelationInput[] = [
      { sortOrder: "asc" },
      { createdAt: "desc" },
    ];

    if (params.sort === "newest") {
      orderBy = { createdAt: "desc" };
    } else if (params.sort === "oldest") {
      orderBy = { createdAt: "asc" };
    } else if (params.sort === "sortOrder") {
      orderBy = [{ sortOrder: "asc" }, { createdAt: "desc" }];
    } else if (params.sort === "title-asc") {
      orderBy = { title: "asc" };
    } else if (params.sort === "title-desc") {
      orderBy = { title: "desc" };
    }

    // Parallel count and fetch
    const [total, items] = await Promise.all([
      prisma.service.count({ where }),
      prisma.service.findMany({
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
   * Find service by unique slug
   */
  async getBySlug(slug: string, includeInactive: boolean = false): Promise<Service> {
    const service = await prisma.service.findUnique({
      where: { slug },
    });

    if (!service || (!includeInactive && !service.isActive)) {
      throw new AppError(`Service not found with slug: "${slug}"`, 404);
    }

    return service;
  }

  /**
   * Find service by primary ID
   */
  async getById(id: string): Promise<Service> {
    const service = await prisma.service.findUnique({
      where: { id },
    });

    if (!service) {
      throw new AppError(`Service not found with ID: "${id}"`, 404);
    }

    return service;
  }

  /**
   * Create a new service with auto-generated unique slug and audit log
   */
  async create(
    input: CreateServiceInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Service> {
    // 1. Generate unique slug automatically from input slug or title
    const rawSlugSource = input.slug?.trim() || input.title;
    const baseSlug = slugify(rawSlugSource);

    if (!baseSlug) {
      throw new AppError("A valid service title is required to generate a slug.", 400);
    }

    let finalSlug = baseSlug;
    let counter = 1;

    while (await prisma.service.findUnique({ where: { slug: finalSlug } })) {
      finalSlug = `${baseSlug}-${counter}`;
      counter++;
    }

    // 2. Insert record into database
    const service = await prisma.service.create({
      data: {
        slug: finalSlug,
        title: input.title,
        iconName: input.iconName,
        shortDesc: input.shortDesc,
        description: input.description,
        ctaText: input.ctaText || "Get Started",
        ctaHref: input.ctaHref || "/contact",
        deliverables: input.deliverables || [],
        timeline: input.timeline,
        popular: input.popular ?? false,
        isActive: input.isActive ?? true,
        sortOrder: input.sortOrder ?? 0,
      },
    });

    // 3. Record audit log
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "SERVICE_CREATE",
          entityType: "Service",
          entityId: service.id,
          description: `Created studio service "${service.title}" (${service.slug})`,
          ipAddress,
          userAgent,
        },
      });
    }

    return service;
  }

  /**
   * Update an existing service with collision checks and audit log
   */
  async update(
    id: string,
    input: UpdateServiceInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Service> {
    // 1. Verify existence
    const existing = await this.getById(id);

    // 2. Handle slug modification and ensure uniqueness
    let finalSlug = existing.slug;
    if (input.slug && input.slug.trim().toLowerCase() !== existing.slug) {
      const candidateSlug = slugify(input.slug);
      const duplicate = await prisma.service.findFirst({
        where: {
          slug: candidateSlug,
          id: { not: id },
        },
      });

      if (duplicate) {
        throw new AppError(`A service with slug "${candidateSlug}" already exists.`, 409);
      }
      finalSlug = candidateSlug;
    } else if (!input.slug && input.title && input.title !== existing.title) {
      const candidateSlug = slugify(input.title);
      let resolvedSlug = candidateSlug;
      let counter = 1;

      while (
        await prisma.service.findFirst({
          where: { slug: resolvedSlug, id: { not: id } },
        })
      ) {
        resolvedSlug = `${candidateSlug}-${counter}`;
        counter++;
      }
      finalSlug = resolvedSlug;
    }

    // 3. Update record
    const updated = await prisma.service.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        slug: finalSlug,
        ...(input.iconName !== undefined ? { iconName: input.iconName } : {}),
        ...(input.shortDesc !== undefined ? { shortDesc: input.shortDesc } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.ctaText !== undefined ? { ctaText: input.ctaText } : {}),
        ...(input.ctaHref !== undefined ? { ctaHref: input.ctaHref } : {}),
        ...(input.deliverables !== undefined ? { deliverables: input.deliverables } : {}),
        ...(input.timeline !== undefined ? { timeline: input.timeline } : {}),
        ...(input.popular !== undefined ? { popular: input.popular } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });

    // 4. Audit log
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "SERVICE_UPDATE",
          entityType: "Service",
          entityId: id,
          description: `Updated service "${updated.title}" (${updated.slug})`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }

  /**
   * Delete a service
   */
  async delete(
    id: string,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Service> {
    const existing = await this.getById(id);

    const deleted = await prisma.service.delete({
      where: { id },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "SERVICE_DELETE",
          entityType: "Service",
          entityId: id,
          description: `Deleted service "${existing.title}" (${existing.slug})`,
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
  ): Promise<Service> {
    const existing = await this.getById(id);

    const updated = await prisma.service.update({
      where: { id },
      data: { isActive },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "SERVICE_STATUS_UPDATE",
          entityType: "Service",
          entityId: id,
          description: `Changed service "${existing.title}" active status to ${isActive}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }
}

export const serviceService = new ServiceService();
