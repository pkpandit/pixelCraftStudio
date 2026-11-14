import { Prisma, Product, ProductImage } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { slugify } from "../../utils/slugify";
import { AppError } from "../../utils/appError";
import { CreateProductInput, UpdateProductInput, ProductQueryParams } from "./product.validation";

export interface PaginatedProducts {
  items: (Product & {
    category: { id: string; name: string; slug: string };
    images: ProductImage[];
  })[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export class ProductService {
  /**
   * Search, filter, and paginate products
   */
  async getAll(params: ProductQueryParams): Promise<PaginatedProducts> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      deletedAt: null, // Always exclude soft-deleted items
    };

    // Filter by active status (and active category on public queries)
    if (!params.includeInactive) {
      where.isActive = true;
      where.category = { isActive: true };
    }

    // Filter by category slug, name, or ID
    if (params.category && params.category !== "All") {
      const catParam = params.category.trim();
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          OR: [
            { category: { slug: catParam.toLowerCase() } },
            { category: { name: { equals: catParam, mode: "insensitive" } } },
            { categoryId: catParam },
          ],
        },
      ];
    }

    // Filter by product type
    if (params.productType) {
      where.productType = params.productType;
    }

    // Filter by stock status
    if (params.stockStatus) {
      where.stockStatus = params.stockStatus;
    }

    // Filter by featured flag
    if (params.featured !== undefined) {
      where.isFeatured = params.featured;
    }

    // Keyword search across title, shortDescription, description
    if (params.search && params.search.trim().length > 0) {
      const query = params.search.trim();
      const searchCondition = {
        OR: [
          { title: { contains: query, mode: "insensitive" as Prisma.QueryMode } },
          { shortDescription: { contains: query, mode: "insensitive" as Prisma.QueryMode } },
          { description: { contains: query, mode: "insensitive" as Prisma.QueryMode } },
        ],
      };
      where.AND = where.AND
        ? Array.isArray(where.AND)
          ? [...where.AND, searchCondition]
          : [where.AND, searchCondition]
        : [searchCondition];
    }

    // Determine sorting order
    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
    if (params.sort === "price-low") {
      orderBy = { price: "asc" };
    } else if (params.sort === "price-high") {
      orderBy = { price: "desc" };
    } else if (params.sort === "popular") {
      orderBy = { orderItems: { _count: "desc" } };
    } else if (params.sort === "bestsellers") {
      orderBy = { salesCount: "desc" };
    } else if (params.sort === "rating") {
      orderBy = { rating: "desc" };
    }

    // Parallel fetch for items and total count
    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
          images: {
            orderBy: { sortOrder: "asc" },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    // Public query safety: omit downloadUrl and deletedAt from public responses
    const sanitizedItems = !params.includeInactive
      ? items.map((p) => {
          const { downloadUrl, deletedAt, ...rest } = p;
          return {
            ...rest,
            downloadUrl: null,
            deletedAt: null,
          };
        })
      : items;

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
   * Get product by slug
   */
  async getBySlug(slug: string, includeInactive: boolean = false) {
    const product = await prisma.product.findFirst({
      where: {
        slug: slug.toLowerCase().trim(),
        deletedAt: null,
        ...(includeInactive
          ? {}
          : {
              isActive: true,
              category: { isActive: true },
            }),
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        images: {
          orderBy: { sortOrder: "asc" },
        },
        testimonials: {
          where: { isApproved: true },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!product) {
      throw new AppError("Product not found.", 404);
    }

    // Public query safety: omit downloadUrl and deletedAt from public response
    if (!includeInactive) {
      const { downloadUrl, deletedAt, ...rest } = product;
      return {
        ...rest,
        downloadUrl: null,
        deletedAt: null,
      };
    }

    return product;
  }

  /**
   * Get product by ID (downloadUrl and sensitive fields stripped for public callers)
   */
  async getById(id: string, includePrivate = false) {
    const product = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        images: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!product) {
      throw new AppError("Product not found.", 404);
    }

    // Public query safety: omit downloadUrl and deletedAt from public responses
    if (!includePrivate) {
      const { downloadUrl, deletedAt, ...rest } = product;
      return {
        ...rest,
        downloadUrl: null,
        deletedAt: null,
      };
    }

    return product;
  }

  /**
   * Create a new product
   */
  async create(
    input: CreateProductInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Product> {
    // 1. Resolve category
    let categoryId = input.categoryId;
    if (!categoryId && input.category) {
      const found = await prisma.category.findFirst({
        where: {
          OR: [
            { slug: input.category.toLowerCase().trim() },
            { name: { equals: input.category, mode: "insensitive" } },
          ],
        },
      });
      if (found) {
        categoryId = found.id;
      }
    }

    if (!categoryId) {
      throw new AppError("A valid category ID or category name is required.", 400);
    }

    const categoryExists = await prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!categoryExists) {
      throw new AppError("Selected category does not exist.", 404);
    }

    // 2. Slug generation and collision resolution
    let baseSlug = input.slug ? slugify(input.slug) : slugify(input.title);
    let finalSlug = baseSlug;
    let counter = 1;

    while (await prisma.product.findUnique({ where: { slug: finalSlug } })) {
      finalSlug = `${baseSlug}-${counter}`;
      counter++;
    }

    // 3. Fallback for thumbnail
    const defaultThumbnail =
      input.thumbnailUrl ||
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80";

    // 4. Create Product
    const product = await prisma.product.create({
      data: {
        title: input.title,
        slug: finalSlug,
        shortDescription: input.shortDescription || null,
        description: input.description,
        categoryId,
        productType: input.productType,
        price: new Prisma.Decimal(input.price),
        salePrice:
          input.salePrice !== undefined && input.salePrice !== null
            ? new Prisma.Decimal(input.salePrice)
            : null,
        currency: input.currency || "USD",
        thumbnailUrl: defaultThumbnail,
        demoUrl: input.demoUrl || null,
        downloadUrl: input.downloadUrl || null,
        targetCustomer: input.targetCustomer || null,
        mainBenefit: input.mainBenefit || null,
        tagline: input.tagline || null,
        badge: input.badge || null,
        rating: input.rating !== undefined ? input.rating : 5.0,
        reviewsCount: input.reviewsCount ?? 0,
        salesCount: input.salesCount ?? 0,
        features: input.features || [],
        technologies: input.technologies || [],
        included: input.included || [],
        notIncluded: input.notIncluded || [],
        keyFeatures: input.keyFeatures !== undefined ? (input.keyFeatures as Prisma.InputJsonValue) : Prisma.JsonNull,
        whoIsItFor: input.whoIsItFor !== undefined ? (input.whoIsItFor as Prisma.InputJsonValue) : Prisma.JsonNull,
        faqs: input.faqs !== undefined ? (input.faqs as Prisma.InputJsonValue) : Prisma.JsonNull,
        license: input.license !== undefined ? (input.license as Prisma.InputJsonValue) : Prisma.JsonNull,
        highlights: input.highlights !== undefined ? (input.highlights as Prisma.InputJsonValue) : Prisma.JsonNull,
        isFeatured: input.isFeatured ?? false,
        isActive: input.isActive ?? true,
        stockStatus: input.stockStatus ?? "IN_STOCK",
        seoTitle: input.seoTitle || null,
        seoDescription: input.seoDescription || null,
      },
      include: {
        category: true,
        images: true,
      },
    });

    // 5. Audit log
    await prisma.activityLog.create({
      data: {
        adminId,
        action: "PRODUCT_CREATE",
        entityType: "Product",
        entityId: product.id,
        description: `Created product "${product.title}" (${product.slug})`,
        ipAddress,
        userAgent,
      },
    });

    return product;
  }

  /**
   * Update an existing product
   */
  async update(
    id: string,
    input: UpdateProductInput,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Product> {
    const existing = await this.getById(id);

    // Resolve category if updating category
    let categoryId = input.categoryId || existing.categoryId;
    if (input.category && !input.categoryId) {
      const found = await prisma.category.findFirst({
        where: {
          OR: [
            { slug: input.category.toLowerCase().trim() },
            { name: { equals: input.category, mode: "insensitive" } },
          ],
        },
      });
      if (!found) throw new AppError("Category does not exist.", 404);
      categoryId = found.id;
    }

    // Slug update if requested
    let finalSlug = existing.slug;
    if (input.slug && input.slug !== existing.slug) {
      finalSlug = slugify(input.slug);
      const collision = await prisma.product.findUnique({ where: { slug: finalSlug } });
      if (collision && collision.id !== id) {
        throw new AppError(`Product with slug "${finalSlug}" already exists.`, 409);
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title } : {}),
        slug: finalSlug,
        categoryId,
        ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription || null } : {}),
        ...(input.description ? { description: input.description } : {}),
        ...(input.productType ? { productType: input.productType } : {}),
        ...(input.price !== undefined ? { price: new Prisma.Decimal(input.price) } : {}),
        ...(input.salePrice !== undefined
          ? { salePrice: input.salePrice !== null ? new Prisma.Decimal(input.salePrice) : null }
          : {}),
        ...(input.currency ? { currency: input.currency } : {}),
        ...(input.thumbnailUrl !== undefined ? { thumbnailUrl: input.thumbnailUrl } : {}),
        ...(input.demoUrl !== undefined ? { demoUrl: input.demoUrl || null } : {}),
        ...(input.downloadUrl !== undefined ? { downloadUrl: input.downloadUrl || null } : {}),
        ...(input.targetCustomer !== undefined ? { targetCustomer: input.targetCustomer || null } : {}),
        ...(input.mainBenefit !== undefined ? { mainBenefit: input.mainBenefit || null } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline || null } : {}),
        ...(input.badge !== undefined ? { badge: input.badge || null } : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.reviewsCount !== undefined ? { reviewsCount: input.reviewsCount } : {}),
        ...(input.salesCount !== undefined ? { salesCount: input.salesCount } : {}),
        ...(input.features !== undefined ? { features: input.features } : {}),
        ...(input.technologies !== undefined ? { technologies: input.technologies } : {}),
        ...(input.included !== undefined ? { included: input.included } : {}),
        ...(input.notIncluded !== undefined ? { notIncluded: input.notIncluded } : {}),
        ...(input.keyFeatures !== undefined
          ? { keyFeatures: input.keyFeatures ? (input.keyFeatures as Prisma.InputJsonValue) : Prisma.JsonNull }
          : {}),
        ...(input.whoIsItFor !== undefined
          ? { whoIsItFor: input.whoIsItFor ? (input.whoIsItFor as Prisma.InputJsonValue) : Prisma.JsonNull }
          : {}),
        ...(input.faqs !== undefined
          ? { faqs: input.faqs ? (input.faqs as Prisma.InputJsonValue) : Prisma.JsonNull }
          : {}),
        ...(input.license !== undefined
          ? { license: input.license ? (input.license as Prisma.InputJsonValue) : Prisma.JsonNull }
          : {}),
        ...(input.highlights !== undefined
          ? { highlights: input.highlights ? (input.highlights as Prisma.InputJsonValue) : Prisma.JsonNull }
          : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.stockStatus ? { stockStatus: input.stockStatus } : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle || null } : {}),
        ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription || null } : {}),
      },
      include: {
        category: true,
        images: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "PRODUCT_UPDATE",
        entityType: "Product",
        entityId: id,
        description: `Updated product "${updated.title}"`,
        ipAddress,
        userAgent,
      },
    });

    return updated;
  }

  /**
   * Update product active status
   */
  async updateStatus(
    id: string,
    isActive: boolean,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Product> {
    const existing = await this.getById(id);

    const updated = await prisma.product.update({
      where: { id },
      data: { isActive },
      include: {
        category: true,
        images: true,
      },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PRODUCT_STATUS_UPDATE",
          entityType: "Product",
          entityId: id,
          description: `Changed product "${existing.title}" active status to ${isActive}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }

  /**
   * Update product featured status
   */
  async updateFeatured(
    id: string,
    isFeatured: boolean,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Product> {
    const existing = await this.getById(id);

    const updated = await prisma.product.update({
      where: { id },
      data: { isFeatured },
      include: {
        category: true,
        images: true,
      },
    });

    if (adminId) {
      await prisma.activityLog.create({
        data: {
          adminId,
          action: "PRODUCT_FEATURED_UPDATE",
          entityType: "Product",
          entityId: id,
          description: `Changed product "${existing.title}" featured status to ${isFeatured}`,
          ipAddress,
          userAgent,
        },
      });
    }

    return updated;
  }

  /**
   * Soft-delete product
   */
  async delete(
    id: string,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const product = await this.getById(id);

    await prisma.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    await prisma.activityLog.create({
      data: {
        adminId,
        action: "PRODUCT_DELETE",
        entityType: "Product",
        entityId: id,
        description: `Soft-deleted product "${product.title}" (${product.slug})`,
        ipAddress,
        userAgent,
      },
    });
  }

  /**
   * Add gallery images to a product
   */
  async addImages(
    productId: string,
    images: { imageUrl: string; altText?: string; sortOrder?: number }[]
  ): Promise<ProductImage[]> {
    await this.getById(productId);

    const createdImages: ProductImage[] = [];
    for (const img of images) {
      const created = await prisma.productImage.create({
        data: {
          productId,
          imageUrl: img.imageUrl,
          altText: img.altText || null,
          sortOrder: img.sortOrder ?? 0,
        },
      });
      createdImages.push(created);
    }

    return createdImages;
  }

  /**
   * Delete an image from product gallery
   */
  async deleteImage(productId: string, imageId: string): Promise<void> {
    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });

    if (!image) {
      throw new AppError("Product image not found.", 404);
    }

    await prisma.productImage.delete({ where: { id: imageId } });
  }
}

export const productService = new ProductService();
