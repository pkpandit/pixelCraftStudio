import { Category } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { slugify } from "../../utils/slugify";
import { AppError } from "../../utils/appError";
import { CreateCategoryInput, UpdateCategoryInput } from "./category.validation";

export interface CategoryWithCount extends Category {
  _count?: {
    products: number;
  };
}

export class CategoryService {
  /**
   * Get all active categories with published product count
   */
  async getAll(includeInactive: boolean = false): Promise<CategoryWithCount[]> {
    const where = includeInactive ? {} : { isActive: true };

    return prisma.category.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            products: {
              where: { isActive: true, deletedAt: null },
            },
          },
        },
      },
    });
  }

  /**
   * Get category by slug with product count and top products
   */
  async getBySlug(slug: string, includeInactive: boolean = false): Promise<CategoryWithCount> {
    const category = await prisma.category.findUnique({
      where: { slug: slug.toLowerCase().trim() },
      include: {
        _count: {
          select: {
            products: {
              where: { isActive: true, deletedAt: null },
            },
          },
        },
      },
    });

    if (!category || (!includeInactive && !category.isActive)) {
      throw new AppError("Category not found.", 404);
    }

    return category;
  }

  /**
   * Get category by ID
   */
  async getById(id: string): Promise<Category> {
    const category = await prisma.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new AppError("Category not found.", 404);
    }

    return category;
  }

  /**
   * Create a new category
   */
  async create(
    input: CreateCategoryInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Category> {
    const { name, description, isActive = true } = input;
    const finalSlug = input.slug ? slugify(input.slug) : slugify(name);

    // Check slug or name collision
    const existing = await prisma.category.findFirst({
      where: {
        OR: [{ slug: finalSlug }, { name: { equals: name, mode: "insensitive" } }],
      },
    });

    if (existing) {
      throw new AppError(`A category with this name or slug "${finalSlug}" already exists.`, 409);
    }

    const category = await prisma.category.create({
      data: {
        name,
        slug: finalSlug,
        description: description || null,
        isActive,
      },
    });

    // Record audit trail
    await prisma.activityLog.create({
      data: {
        adminId,
        action: "CATEGORY_CREATE",
        entityType: "Category",
        entityId: category.id,
        description: `Created category "${category.name}" (${category.slug})`,
        ipAddress,
        userAgent,
      },
    });

    return category;
  }

  /**
   * Update category
   */
  async update(
    id: string,
    input: UpdateCategoryInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Category> {
    const existing = await this.getById(id);

    let finalSlug = existing.slug;
    if (input.slug) {
      finalSlug = slugify(input.slug);
    } else if (input.name && input.name !== existing.name) {
      finalSlug = slugify(input.name);
    }

    // Check slug collision if slug changed
    if (finalSlug !== existing.slug) {
      const collision = await prisma.category.findUnique({
        where: { slug: finalSlug },
      });
      if (collision && collision.id !== id) {
        throw new AppError(`A category with slug "${finalSlug}" already exists.`, 409);
      }
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        slug: finalSlug,
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "CATEGORY_UPDATE",
        entityType: "Category",
        entityId: id,
        description: `Updated category "${updated.name}"`,
        ipAddress,
        userAgent,
      },
    });

    return updated;
  }

  /**
   * Delete category (safe: checks if active products exist)
   */
  async delete(
    id: string,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const category = await this.getById(id);

    // Guard: Prevent deletion if products exist
    const productsCount = await prisma.product.count({
      where: { categoryId: id, deletedAt: null },
    });

    if (productsCount > 0) {
      throw new AppError(
        `Cannot delete category "${category.name}" because it contains ${productsCount} active product(s). Please reassign or delete them first.`,
        400
      );
    }

    await prisma.category.delete({ where: { id } });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "CATEGORY_DELETE",
        entityType: "Category",
        entityId: id,
        description: `Deleted category "${category.name}"`,
        ipAddress,
        userAgent,
      },
    });
  }

  /**
   * Update category active status
   */
  async updateStatus(
    id: string,
    isActive: boolean,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Category> {
    const existing = await this.getById(id);

    const updated = await prisma.category.update({
      where: { id },
      data: { isActive },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "CATEGORY_STATUS_UPDATE",
          entityType: "Category",
          entityId: id,
          description: `Changed category "${existing.name}" active status to ${isActive}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }
}

export const categoryService = new CategoryService();
