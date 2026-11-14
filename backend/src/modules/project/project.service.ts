import { Prisma, Project } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { slugify } from "../../utils/slugify";
import { AppError } from "../../utils/appError";
import { getPaginationMeta, PaginationMeta } from "../../utils/pagination";
import {
  CreateProjectInput,
  UpdateProjectInput,
  ProjectQueryParams,
} from "./project.validation";

export interface PaginatedProjects {
  items: Project[];
  meta: PaginationMeta;
}

export class ProjectService {
  /**
   * Search, filter, sort, and paginate projects
   */
  async getAll(params: ProjectQueryParams): Promise<PaginatedProjects> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ProjectWhereInput = {};

    // Filter by active status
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

    // Filter by featured
    if (params.featured !== undefined) {
      where.featured = params.featured;
    }

    // Keyword search across title, client, summary, challenge, solution, and category
    if (params.search && params.search.trim().length > 0) {
      const query = params.search.trim();
      where.OR = [
        { title: { contains: query, mode: "insensitive" } },
        { client: { contains: query, mode: "insensitive" } },
        { summary: { contains: query, mode: "insensitive" } },
        { challenge: { contains: query, mode: "insensitive" } },
        { solution: { contains: query, mode: "insensitive" } },
        { category: { contains: query, mode: "insensitive" } },
      ];
    }

    // Determine sorting order
    let orderBy: Prisma.ProjectOrderByWithRelationInput | Prisma.ProjectOrderByWithRelationInput[] = [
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
      prisma.project.count({ where }),
      prisma.project.findMany({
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
   * Find project by unique slug
   */
  async getBySlug(slug: string, includeInactive: boolean = false): Promise<Project> {
    const project = await prisma.project.findUnique({
      where: { slug },
    });

    if (!project || (!includeInactive && !project.isActive)) {
      throw new AppError(`Project not found with slug: "${slug}"`, 404);
    }

    return project;
  }

  /**
   * Find project by primary ID
   */
  async getById(id: string): Promise<Project> {
    const project = await prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      throw new AppError(`Project not found with ID: "${id}"`, 404);
    }

    return project;
  }

  /**
   * Create a new project with auto-generated unique slug and audit log
   */
  async create(
    input: CreateProjectInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Project> {
    // 1. Generate unique slug automatically from input slug or title
    const rawSlugSource = input.slug?.trim() || input.title;
    const baseSlug = slugify(rawSlugSource);

    if (!baseSlug) {
      throw new AppError("A valid project title is required to generate a slug.", 400);
    }

    let finalSlug = baseSlug;
    let counter = 1;

    while (await prisma.project.findUnique({ where: { slug: finalSlug } })) {
      finalSlug = `${baseSlug}-${counter}`;
      counter++;
    }

    // 2. Insert record into database
    const project = await prisma.project.create({
      data: {
        slug: finalSlug,
        title: input.title,
        client: input.client,
        category: input.category,
        year: input.year,
        image: input.image,
        summary: input.summary,
        challenge: input.challenge,
        solution: input.solution,
        results: input.results || [],
        techStack: input.techStack || [],
        liveUrl: input.liveUrl || null,
        githubUrl: input.githubUrl || null,
        featured: input.featured ?? false,
        isActive: input.isActive ?? true,
        sortOrder: input.sortOrder ?? 0,
      },
    });

    // 3. Record audit log
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PROJECT_CREATE",
          entityType: "Project",
          entityId: project.id,
          description: `Created portfolio project "${project.title}" (${project.slug})`,
          ipAddress,
          userAgent,
        },
      });
    }

    return project;
  }

  /**
   * Update an existing project with collision checks and audit log
   */
  async update(
    id: string,
    input: UpdateProjectInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Project> {
    // 1. Verify existence
    const existing = await this.getById(id);

    // 2. Handle slug modification and ensure uniqueness
    let finalSlug = existing.slug;
    if (input.slug && input.slug.trim().toLowerCase() !== existing.slug) {
      const candidateSlug = slugify(input.slug);
      const duplicate = await prisma.project.findFirst({
        where: {
          slug: candidateSlug,
          id: { not: id },
        },
      });

      if (duplicate) {
        throw new AppError(`A project with slug "${candidateSlug}" already exists.`, 409);
      }
      finalSlug = candidateSlug;
    } else if (!input.slug && input.title && input.title !== existing.title) {
      // If title changed without explicit slug, regenerate slug with collision check
      const candidateSlug = slugify(input.title);
      let resolvedSlug = candidateSlug;
      let counter = 1;

      while (
        await prisma.project.findFirst({
          where: { slug: resolvedSlug, id: { not: id } },
        })
      ) {
        resolvedSlug = `${candidateSlug}-${counter}`;
        counter++;
      }
      finalSlug = resolvedSlug;
    }

    // 3. Update record
    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        slug: finalSlug,
        ...(input.client !== undefined ? { client: input.client } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.year !== undefined ? { year: input.year } : {}),
        ...(input.image !== undefined ? { image: input.image } : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        ...(input.challenge !== undefined ? { challenge: input.challenge } : {}),
        ...(input.solution !== undefined ? { solution: input.solution } : {}),
        ...(input.results !== undefined ? { results: input.results } : {}),
        ...(input.techStack !== undefined ? { techStack: input.techStack } : {}),
        ...(input.liveUrl !== undefined ? { liveUrl: input.liveUrl || null } : {}),
        ...(input.githubUrl !== undefined ? { githubUrl: input.githubUrl || null } : {}),
        ...(input.featured !== undefined ? { featured: input.featured } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });

    // 4. Audit log
    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PROJECT_UPDATE",
          entityType: "Project",
          entityId: id,
          description: `Updated project "${updated.title}" (${updated.slug})`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }

  /**
   * Delete a project
   */
  async delete(
    id: string,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Project> {
    const existing = await this.getById(id);

    const deleted = await prisma.project.delete({
      where: { id },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PROJECT_DELETE",
          entityType: "Project",
          entityId: id,
          description: `Deleted project "${existing.title}" (${existing.slug})`,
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
  ): Promise<Project> {
    const existing = await this.getById(id);

    const updated = await prisma.project.update({
      where: { id },
      data: { isActive },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PROJECT_STATUS_UPDATE",
          entityType: "Project",
          entityId: id,
          description: `Changed project "${existing.title}" active status to ${isActive}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }

  /**
   * Update featured status
   */
  async updateFeatured(
    id: string,
    featured: boolean,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Project> {
    const existing = await this.getById(id);

    const updated = await prisma.project.update({
      where: { id },
      data: { featured },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PROJECT_FEATURED_UPDATE",
          entityType: "Project",
          entityId: id,
          description: `Changed project "${existing.title}" featured status to ${featured}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }
}

export const projectService = new ProjectService();
