import { z } from "zod";

/**
 * Public Testimonial Submission Schema
 * Includes spam protection: honeypot field, max length constraints, and strict typing.
 */
export const createTestimonialSchema = z.object({
  body: z.object({
    customerName: z
      .string({ required_error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),
    customerEmail: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .max(191, "Email cannot exceed 191 characters")
      .optional()
      .or(z.literal("")),
    avatarUrl: z
      .string()
      .trim()
      .url("Avatar must be a valid URL")
      .max(500, "Avatar URL cannot exceed 500 characters")
      .optional()
      .or(z.literal("")),
    rating: z
      .number({ required_error: "Rating is required" })
      .int("Rating must be an integer")
      .min(1, "Rating must be between 1 and 5")
      .max(5, "Rating must be between 1 and 5")
      .default(5),
    message: z
      .string({ required_error: "Testimonial message is required" })
      .trim()
      .min(10, "Message must be at least 10 characters")
      .max(1000, "Message cannot exceed 1,000 characters"),
    productId: z.string().optional().or(z.literal("")),
    // Anti-spam Honeypot field (hidden in UI, bot traps)
    honeypot: z.string().optional().or(z.literal("")),
  }),
});

/**
 * Admin Testimonial Creation Schema
 * Allows direct creation and immediate approval by administrators
 */
export const adminCreateTestimonialSchema = z.object({
  body: z.object({
    customerName: z
      .string({ required_error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),
    customerEmail: z
      .string()
      .trim()
      .email("Valid email address is required")
      .max(191)
      .optional()
      .or(z.literal("")),
    avatarUrl: z
      .string()
      .trim()
      .url("Avatar must be a valid URL")
      .max(500)
      .optional()
      .or(z.literal("")),
    rating: z
      .number()
      .int()
      .min(1)
      .max(5)
      .default(5),
    message: z
      .string({ required_error: "Message is required" })
      .trim()
      .min(10, "Message must be at least 10 characters")
      .max(2000, "Message cannot exceed 2,000 characters"),
    productId: z.string().optional().or(z.literal("")),
    isApproved: z.boolean().default(true),
  }),
});

export const updateTestimonialSchema = z.object({
  body: z.object({
    isApproved: z.boolean().optional(),
    rating: z.number().int().min(1).max(5).optional(),
    message: z.string().min(10).max(2000).optional(),
    customerName: z.string().min(2).max(100).optional(),
  }),
});

export const testimonialQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
    isApproved: z.string().optional().transform((val) => (val !== undefined ? val === "true" : undefined)),
    productId: z.string().optional(),
  }),
});

export type CreateTestimonialInput = z.infer<typeof createTestimonialSchema>["body"];
export type AdminCreateTestimonialInput = z.infer<typeof adminCreateTestimonialSchema>["body"];
export type UpdateTestimonialInput = z.infer<typeof updateTestimonialSchema>["body"];
export type TestimonialQueryParams = z.infer<typeof testimonialQuerySchema>["query"];
