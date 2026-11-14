import { z } from "zod";

export const createAdminSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: "Name is required" })
      .min(2, "Name must be at least 2 characters long")
      .max(100, "Name cannot exceed 100 characters")
      .trim(),
    email: z
      .string({ required_error: "Email is required" })
      .email("Please provide a valid email address")
      .toLowerCase()
      .trim(),
    password: z
      .string({ required_error: "Password is required" })
      .min(8, "Password must be at least 8 characters long")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      ),
    role: z.enum(["SUPER_ADMIN", "ADMIN"]).default("ADMIN"),
    avatarUrl: z.string().url("Avatar must be a valid URL").optional().or(z.literal("")),
  }),
});

export const updateAdminSchema = z.object({
  body: z.object({
    role: z.enum(["ADMIN", "SUPER_ADMIN"]).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const activityLogQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
    adminId: z.string().optional(),
    action: z.string().optional(),
    entityType: z.string().optional(),
  }),
});

export type CreateAdminInput = z.infer<typeof createAdminSchema>["body"];
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>["body"];
export type ActivityLogQueryParams = z.infer<typeof activityLogQuerySchema>["query"];
