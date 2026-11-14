import { z } from "zod";

/**
 * Validation schema for creating a new FAQ
 */
export const createFaqSchema = z.object({
  body: z.object({
    question: z
      .string({ required_error: "Question is required" })
      .min(3, "Question must be at least 3 characters long")
      .max(300, "Question cannot exceed 300 characters")
      .trim(),
    answer: z
      .string({ required_error: "Answer is required" })
      .min(5, "Answer must be at least 5 characters long")
      .trim(),
    category: z
      .string({ required_error: "Category is required" })
      .min(2, "Category must be at least 2 characters long")
      .max(100, "Category cannot exceed 100 characters")
      .trim(),
    isActive: z.boolean().default(true).optional(),
    sortOrder: z.number().int().default(0).optional(),
  }),
});

/**
 * Validation schema for updating a FAQ
 */
export const updateFaqSchema = z.object({
  body: createFaqSchema.shape.body.partial(),
});

/**
 * Validation schema for updating FAQ active status
 */
export const updateFaqStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({ required_error: "isActive boolean is required" }),
  }),
});

/**
 * Validation schema for querying FAQs (search, category filter, pagination, sorting)
 */
export const faqQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 50)),
    category: z.string().optional(),
    search: z.string().optional(),
    sort: z.enum(["sortOrder", "newest", "oldest", "question-asc", "question-desc"]).optional(),
    includeInactive: z
      .string()
      .optional()
      .transform((val) => val === "true"),
  }),
});

/**
 * Route parameter validation for ID
 */
export const faqIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "FAQ ID is required"),
  }),
});

export type CreateFaqInput = z.infer<typeof createFaqSchema>["body"];
export type UpdateFaqInput = z.infer<typeof updateFaqSchema>["body"];
export type UpdateFaqStatusInput = z.infer<typeof updateFaqStatusSchema>["body"];
export type FaqQueryParams = z.infer<typeof faqQuerySchema>["query"];
