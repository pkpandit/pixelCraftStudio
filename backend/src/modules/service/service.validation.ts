import { z } from "zod";

/**
 * Validation schema for creating a new service
 */
export const createServiceSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: "Service title is required" })
      .min(2, "Title must be at least 2 characters long")
      .max(150, "Title cannot exceed 150 characters")
      .trim(),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters long")
      .max(150, "Slug cannot exceed 150 characters")
      .toLowerCase()
      .trim()
      .optional(),
    iconName: z
      .string({ required_error: "Icon name is required" })
      .min(1, "Icon name is required")
      .max(50, "Icon name cannot exceed 50 characters")
      .trim(),
    shortDesc: z
      .string({ required_error: "Short description is required" })
      .min(2, "Short description must be at least 2 characters long")
      .max(500, "Short description cannot exceed 500 characters")
      .trim(),
    description: z
      .string({ required_error: "Full description is required" })
      .min(5, "Full description must be at least 5 characters long"),
    ctaText: z
      .string()
      .max(100, "CTA text cannot exceed 100 characters")
      .default("Get Started")
      .optional(),
    ctaHref: z
      .string()
      .max(255, "CTA link cannot exceed 255 characters")
      .default("/contact")
      .optional(),
    deliverables: z.array(z.string()).default([]),
    timeline: z
      .string({ required_error: "Timeline is required" })
      .min(1, "Timeline is required")
      .max(100, "Timeline cannot exceed 100 characters")
      .trim(),
    popular: z.boolean().default(false).optional(),
    isActive: z.boolean().default(true).optional(),
    sortOrder: z.number().int().default(0).optional(),
  }),
});

/**
 * Validation schema for updating a service
 */
export const updateServiceSchema = z.object({
  body: createServiceSchema.shape.body.partial(),
});

/**
 * Validation schema for updating service active status
 */
export const updateServiceStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({ required_error: "isActive boolean is required" }),
  }),
});

/**
 * Validation schema for querying services (search, popular, pagination, sorting)
 */
export const serviceQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 50)),
    search: z.string().optional(),
    popular: z
      .string()
      .optional()
      .transform((val) => (val === "true" ? true : val === "false" ? false : undefined)),
    sort: z.enum(["sortOrder", "newest", "oldest", "title-asc", "title-desc"]).optional(),
    includeInactive: z
      .string()
      .optional()
      .transform((val) => val === "true"),
  }),
});

/**
 * Route parameter validation for ID
 */
export const serviceIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Service ID is required"),
  }),
});

export type CreateServiceInput = z.infer<typeof createServiceSchema>["body"];
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>["body"];
export type UpdateServiceStatusInput = z.infer<typeof updateServiceStatusSchema>["body"];
export type ServiceQueryParams = z.infer<typeof serviceQuerySchema>["query"];
