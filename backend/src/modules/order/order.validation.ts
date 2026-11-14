import { z } from "zod";

export const orderStatusEnum = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
  "CANCELLED",
] as const;

export const createOrderSchema = z.object({
  body: z.object({
    customer: z.object({
      name: z.string().min(2, "Name must be at least 2 characters").max(120),
      email: z.string().email("Valid email address is required").toLowerCase().trim(),
      phone: z.string().max(50).optional(),
    }),
    items: z
      .array(
        z.object({
          productId: z.string({ required_error: "Product ID is required" }),
          quantity: z.number().int().min(1, "Quantity must be at least 1").default(1),
        })
      )
      .min(1, "At least one product item is required"),
    paymentProvider: z.string().max(50).optional(),
    paymentReference: z.string().max(255).optional(),
    currency: z.string().max(10).default("USD").optional(),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.enum(orderStatusEnum, {
      required_error: "Status is required",
    }),
    paymentReference: z.string().max(255).optional(),
  }),
});

export const orderQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
    status: z.enum(orderStatusEnum).optional(),
    customerId: z.string().optional(),
    search: z.string().optional(),
  }),
});

export const verifyOrderEmailSchema = z.object({
  body: z.object({
    email: z.string().email("Valid email address is required").toLowerCase().trim(),
  }),
});

export const lookupOrderSchema = z.object({
  body: z.object({
    orderNumber: z.string().min(3, "Order number is required").trim(),
    email: z.string().email("Valid customer email address is required").toLowerCase().trim(),
  }),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>["body"];
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>["body"];
export type OrderQueryParams = z.infer<typeof orderQuerySchema>["query"];
export type VerifyOrderEmailInput = z.infer<typeof verifyOrderEmailSchema>["body"];
export type LookupOrderInput = z.infer<typeof lookupOrderSchema>["body"];

