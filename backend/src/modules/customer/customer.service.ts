import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/appError";
import { CustomerQueryParams } from "./customer.validation";

export class CustomerService {
  /**
   * List customers with pagination, search, and order metrics
   */
  async getAll(params: CustomerQueryParams) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerWhereInput = {};

    if (params.search && params.search.trim().length > 0) {
      const term = params.search.trim();
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { phone: { contains: term, mode: "insensitive" } },
      ];
    }

    const [total, customers] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: { orders: true },
          },
          orders: {
            where: { status: "PAID" },
            select: { totalAmount: true },
          },
        },
      }),
    ]);

    // Format metrics per customer
    const items = customers.map((c) => {
      const totalSpent = c.orders.reduce(
        (sum, ord) => sum.add(ord.totalAmount),
        new Prisma.Decimal(0)
      );
      const { orders, ...rest } = c;
      return {
        ...rest,
        orderCount: c._count.orders,
        totalSpent,
      };
    });

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  /**
   * Get single customer with order history
   */
  async getById(id: string) {
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        orders: {
          orderBy: { createdAt: "desc" },
          include: {
            items: {
              include: {
                product: {
                  select: {
                    id: true,
                    title: true,
                    slug: true,
                    thumbnailUrl: true,
                    downloadUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!customer) {
      throw new AppError("Customer not found.", 404);
    }

    const totalSpent = customer.orders
      .filter((o) => o.status === "PAID")
      .reduce((sum, ord) => sum.add(ord.totalAmount), new Prisma.Decimal(0));

    return {
      ...customer,
      totalSpent,
    };
  }
}

export const customerService = new CustomerService();
