import { z } from "zod";

export const productTypeEnum = [
  "NEXTJS_TEMPLATE",
  "REACT_TEMPLATE",
  "ADMIN_DASHBOARD",
  "FIGMA_UI_KIT",
  "GRAPHIC_TEMPLATE",
  "CUSTOM_SERVICE",
] as const;

export const stockStatusEnum = [
  "IN_STOCK",
  "OUT_OF_STOCK",
  "COMING_SOON",
] as const;

export const createProductSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: "Title is required" })
      .min(2, "Title must be at least 2 characters long")
      .max(200, "Title cannot exceed 200 characters")
      .trim(),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters long")
      .max(150)
      .toLowerCase()
      .trim()
      .optional(),
    shortDescription: z.string().max(500).optional().or(z.literal("")),
    description: z
      .string({ required_error: "Description is required" })
      .min(10, "Description must be at least 10 characters long"),
    categoryId: z.string().optional(),
    category: z.string().optional(),
    productType: z.enum(productTypeEnum, {
      required_error: "Product type is required",
    }),
    price: z
      .number({ required_error: "Price is required" })
      .nonnegative("Price cannot be negative"),
    salePrice: z.number().nonnegative().optional().nullable(),
    currency: z.string().default("USD").optional(),
    thumbnailUrl: z.string().url("Thumbnail must be a valid URL").optional().or(z.literal("")),
    demoUrl: z.string().url("Demo URL must be a valid URL").optional().or(z.literal("")).nullable(),
    downloadUrl: z.string().url("Download URL must be a valid URL").optional().or(z.literal("")).nullable(),
    
    // Rich Storefront Attributes
    targetCustomer: z.string().max(150).optional().or(z.literal("")).nullable(),
    mainBenefit: z.string().max(200).optional().or(z.literal("")).nullable(),
    tagline: z.string().max(255).optional().or(z.literal("")).nullable(),
    badge: z.string().max(50).optional().or(z.literal("")).nullable(),
    rating: z.number().min(0).max(5).default(5.0).optional(),
    reviewsCount: z.number().int().nonnegative().default(0).optional(),
    salesCount: z.number().int().nonnegative().default(0).optional(),

    features: z.array(z.string()).default([]),
    technologies: z.array(z.string()).default([]),
    included: z.array(z.string()).default([]),
    notIncluded: z.array(z.string()).default([]),
    keyFeatures: z.any().optional().nullable(),
    whoIsItFor: z.any().optional().nullable(),
    faqs: z.any().optional().nullable(),
    license: z.any().optional().nullable(),
    highlights: z.any().optional().nullable(),

    isFeatured: z.boolean().default(false).optional(),
    isActive: z.boolean().default(true).optional(),
    stockStatus: z.enum(stockStatusEnum).default("IN_STOCK").optional(),
    seoTitle: z.string().max(200).optional().or(z.literal("")).nullable(),
    seoDescription: z.string().max(320).optional().or(z.literal("")).nullable(),
  }),
});

export const updateProductSchema = z.object({
  body: createProductSchema.shape.body.partial(),
});

export const updateProductStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({ required_error: "isActive boolean is required" }),
  }),
});

export const updateProductFeaturedSchema = z.object({
  body: z.object({
    isFeatured: z.boolean({ required_error: "isFeatured boolean is required" }),
  }),
});

export const productQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
    category: z.string().optional(),
    productType: z.enum(productTypeEnum).optional(),
    stockStatus: z.enum(stockStatusEnum).optional(),
    search: z.string().optional(),
    sort: z.enum(["newest", "price-low", "price-high", "popular", "bestsellers", "rating"]).optional(),
    featured: z.string().optional().transform((val) => (val === "true" ? true : val === "false" ? false : undefined)),
    includeInactive: z.string().optional().transform((val) => val === "true"),
  }),
});

export const productIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Product ID is required"),
  }),
});

export type CreateProductInput = z.infer<typeof createProductSchema>["body"];
export type UpdateProductInput = z.infer<typeof updateProductSchema>["body"];
export type UpdateProductStatusInput = z.infer<typeof updateProductStatusSchema>["body"];
export type UpdateProductFeaturedInput = z.infer<typeof updateProductFeaturedSchema>["body"];
export type ProductQueryParams = z.infer<typeof productQuerySchema>["query"];
