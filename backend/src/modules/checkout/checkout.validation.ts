import { z } from "zod";

export const createCheckoutSessionSchema = z.object({
  body: z.object({
    customer: z.object({
      name: z.string().min(2, "Customer name must be at least 2 characters").max(120),
      email: z.string().email("Valid customer email address is required").toLowerCase().trim(),
      phone: z.string().max(50).optional(),
    }),
    items: z
      .array(
        z.object({
          productId: z.string({ required_error: "Product ID or slug is required" }).min(1),
          quantity: z.number().int().min(1, "Quantity must be at least 1").default(1),
        })
      )
      .min(1, "At least one product item is required for checkout"),
    successUrl: z.string().url("Success URL must be a valid URL").optional(),
    cancelUrl: z.string().url("Cancel URL must be a valid URL").optional(),
  }),
});

export type CreateCheckoutSessionInput = z.infer<typeof createCheckoutSessionSchema>["body"];

export const createRazorpayCheckoutSchema = z.object({
  body: z.object({
    customer: z.object({
      name: z.string().min(2, "Customer name must be at least 2 characters").max(120),
      email: z.string().email("Valid customer email address is required").toLowerCase().trim(),
      phone: z.string().max(50).optional(),
    }),
    items: z
      .array(
        z.object({
          productId: z.string({ required_error: "Product ID or slug is required" }).min(1),
          quantity: z.number().int().min(1, "Quantity must be at least 1").default(1),
        })
      )
      .min(1, "At least one product item is required for checkout"),
  }),
});

export type CreateRazorpayCheckoutInput = z.infer<typeof createRazorpayCheckoutSchema>["body"];
