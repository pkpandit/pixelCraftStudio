import { z } from "zod";

export const customerQuerySchema = z.object({
  query: z.object({
    page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
    limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
    search: z.string().optional(),
  }),
});

export type CustomerQueryParams = z.infer<typeof customerQuerySchema>["query"];
