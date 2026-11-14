import { z } from "zod";

export const contactStatusEnum = ["NEW", "READ", "REPLIED", "ARCHIVED"] as const;

export const createContactSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters").max(120),
    email: z.string().email("Valid email address is required").toLowerCase().trim(),
    phone: z.string().max(50).optional().or(z.literal("")),
    subject: z.string().max(200).optional().or(z.literal("")),
    service: z.string().max(100).optional().or(z.literal("")),
    budget: z.string().max(100).optional().or(z.literal("")),
    message: z.string().min(10, "Message must be at least 10 characters"),
    honeypot: z.string().optional().or(z.literal("")),
  }),
});

export const updateContactStatusSchema = z.object({
  body: z.object({
    status: z.enum(contactStatusEnum, {
      required_error: "Status is required",
    }),
  }),
});

export const contactQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
    status: z.enum(contactStatusEnum).optional(),
    search: z.string().optional(),
  }),
});

export type CreateContactInput = z.infer<typeof createContactSchema>["body"];
export type UpdateContactStatusInput = z.infer<typeof updateContactStatusSchema>["body"];
export type ContactQueryParams = z.infer<typeof contactQuerySchema>["query"];
