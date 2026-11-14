import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";

export class DashboardService {
  /**
   * Aggregate key metrics for the admin dashboard
   */
  async getMetrics() {
    const [
      totalProducts,
      totalCategories,
      totalOrders,
      pendingOrders,
      paidOrdersData,
      totalCustomers,
      newMessages,
      pendingReviews,
      recentOrders,
      recentActivity,
    ] = await Promise.all([
      prisma.product.count({ where: { deletedAt: null, isActive: true } }),
      prisma.category.count({ where: { isActive: true } }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.aggregate({
        where: { status: "PAID" },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.customer.count(),
      prisma.contactMessage.count({ where: { status: "NEW" } }),
      prisma.testimonial.count({ where: { isApproved: false } }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          customer: { select: { name: true, email: true } },
          items: {
            include: {
              product: { select: { title: true, slug: true } },
            },
          },
        },
      }),
      prisma.activityLog.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          admin: { select: { name: true, email: true, role: true } },
        },
      }),
    ]);

    const totalRevenue = paidOrdersData._sum.totalAmount || new Prisma.Decimal(0);

    return {
      overview: {
        totalProducts,
        totalCategories,
        totalOrders,
        pendingOrders,
        paidOrdersCount: paidOrdersData._count.id,
        totalRevenue,
        totalCustomers,
        unreadMessages: newMessages,
        pendingReviews,
      },
      recentOrders,
      recentActivity,
    };
  }
}

export const dashboardService = new DashboardService();
