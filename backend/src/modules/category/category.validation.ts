import { z } from "zod";

export const createCategorySchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: "Category name is required" })
      .min(2, "Name must be at least 2 characters long")
      .max(100, "Name cannot exceed 100 characters")
      .trim(),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters long")
      .max(120, "Slug cannot exceed 120 characters")
      .toLowerCase()
      .trim()
      .optional(),
    description: z.string().max(1000).optional().or(z.literal("")).nullable(),
    isActive: z.boolean().default(true).optional(),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters long")
      .max(100)
      .trim()
      .optional(),
    slug: z
      .string()
      .min(2)
      .max(120)
      .toLowerCase()
      .trim()
      .optional(),
    description: z.string().max(1000).optional().or(z.literal("")).nullable(),
    isActive: z.boolean().optional(),
  }),
});

export const updateCategoryStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({ required_error: "isActive boolean is required" }),
  }),
});

export const categoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Category ID is required"),
  }),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>["body"];
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>["body"];
export type UpdateCategoryStatusInput = z.infer<typeof updateCategoryStatusSchema>["body"];
