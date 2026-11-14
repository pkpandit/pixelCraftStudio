import { z } from "zod";

/**
 * Validation schema for creating a new portfolio project
 */
export const createProjectSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: "Project title is required" })
      .min(2, "Title must be at least 2 characters long")
      .max(200, "Title cannot exceed 200 characters")
      .trim(),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters long")
      .max(150, "Slug cannot exceed 150 characters")
      .toLowerCase()
      .trim()
      .optional(),
    client: z
      .string({ required_error: "Client name is required" })
      .min(2, "Client name must be at least 2 characters long")
      .max(150, "Client name cannot exceed 150 characters")
      .trim(),
    category: z
      .string({ required_error: "Category is required" })
      .min(2, "Category must be at least 2 characters long")
      .max(100, "Category cannot exceed 100 characters")
      .trim(),
    year: z
      .string({ required_error: "Year is required" })
      .min(2, "Year must be at least 2 characters long")
      .max(20, "Year cannot exceed 20 characters")
      .trim(),
    image: z
      .string({ required_error: "Cover image URL is required" })
      .min(1, "Image path or URL is required")
      .max(500, "Image URL cannot exceed 500 characters")
      .trim(),
    summary: z
      .string({ required_error: "Summary is required" })
      .min(5, "Summary must be at least 5 characters long"),
    challenge: z
      .string({ required_error: "Challenge description is required" })
      .min(5, "Challenge description must be at least 5 characters long"),
    solution: z
      .string({ required_error: "Solution description is required" })
      .min(5, "Solution description must be at least 5 characters long"),
    results: z.array(z.string()).default([]),
    techStack: z.array(z.string()).default([]),
    liveUrl: z.string().url("Live URL must be a valid URL").optional().or(z.literal("")).nullable(),
    githubUrl: z.string().url("GitHub URL must be a valid URL").optional().or(z.literal("")).nullable(),
    featured: z.boolean().default(false).optional(),
    isActive: z.boolean().default(true).optional(),
    sortOrder: z.number().int().default(0).optional(),
  }),
});

/**
 * Validation schema for updating a project
 */
export const updateProjectSchema = z.object({
  body: createProjectSchema.shape.body.partial(),
});

/**
 * Validation schema for updating project active status
 */
export const updateProjectStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({ required_error: "isActive boolean is required" }),
  }),
});

/**
 * Validation schema for updating project featured status
 */
export const updateProjectFeaturedSchema = z.object({
  body: z.object({
    featured: z.boolean({ required_error: "featured boolean is required" }),
  }),
});

/**
 * Validation schema for querying projects (search, filter, pagination, sorting)
 */
export const projectQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
    category: z.string().optional(),
    featured: z
      .string()
      .optional()
      .transform((val) => (val === "true" ? true : val === "false" ? false : undefined)),
    search: z.string().optional(),
    sort: z.enum(["newest", "oldest", "sortOrder", "title-asc", "title-desc"]).optional(),
    includeInactive: z
      .string()
      .optional()
      .transform((val) => val === "true"),
  }),
});

/**
 * Route parameter validation for ID
 */
export const projectIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Project ID is required"),
  }),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>["body"];
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>["body"];
export type UpdateProjectStatusInput = z.infer<typeof updateProjectStatusSchema>["body"];
export type UpdateProjectFeaturedInput = z.infer<typeof updateProjectFeaturedSchema>["body"];
export type ProjectQueryParams = z.infer<typeof projectQuerySchema>["query"];
