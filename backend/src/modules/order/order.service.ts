import { Prisma, Order, OrderStatus } from "@prisma/client";
import Stripe from "stripe";
import { prisma } from "../../config/prisma";
import { stripe, isStripeConfigured } from "../../config/stripe";
import { env } from "../../config/env";
import { AppError } from "../../utils/appError";
import {
  signOrderAccessToken,
  verifyOrderAccessToken,
  signDownloadToken,
  verifyDownloadToken,
} from "../../utils/jwt";
import { CreateOrderInput, OrderQueryParams } from "./order.validation";

export interface OrderAuthContext {
  token?: string;
  adminRole?: string;
}

export class OrderService {
  /**
   * Helper to generate unique human-readable order number
   */
  private generateOrderNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.floor(1000 + Math.random() * 9000);
    return `PCS-${timestamp}-${random}`;
  }

  /**
   * Place a new order with line items
   */
  async create(input: CreateOrderInput, ipAddress?: string, userAgent?: string) {
    const { customer: customerData, items: requestedItems, paymentProvider, paymentReference, currency = "USD" } = input;

    // 1. Validate requested products and check availability (by ID or Slug)
    const productKeys = requestedItems.map((item) => item.productId);
    const products = await prisma.product.findMany({
      where: {
        OR: [
          { id: { in: productKeys } },
          { slug: { in: productKeys } },
        ],
        deletedAt: null,
      },
    });

    if (products.length === 0) {
      throw new AppError("One or more items in your cart could not be found.", 404);
    }

    const productMap = new Map<string, (typeof products)[0]>();
    for (const p of products) {
      productMap.set(p.id, p);
      productMap.set(p.slug, p);
    }

    // Check stock/active status
    for (const item of requestedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new AppError(`Item "${item.productId}" could not be found.`, 404);
      }
      if (!product.isActive || product.stockStatus === "OUT_OF_STOCK") {
        throw new AppError(`Product "${product.title}" is currently unavailable.`, 400);
      }
    }

    // 2. Find or create customer
    const customer = await prisma.customer.upsert({
      where: { email: customerData.email.toLowerCase().trim() },
      update: {
        name: customerData.name,
        ...(customerData.phone ? { phone: customerData.phone } : {}),
      },
      create: {
        name: customerData.name,
        email: customerData.email.toLowerCase().trim(),
        phone: customerData.phone || null,
      },
    });

    // 3. Compute item prices and total
    let totalAmount = new Prisma.Decimal(0);
    const orderItemsData: {
      productId: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      totalPrice: Prisma.Decimal;
    }[] = [];

    for (const item of requestedItems) {
      const product = productMap.get(item.productId)!;
      // Use salePrice if present and valid, otherwise standard price
      const effectivePrice = product.salePrice && Number(product.salePrice) > 0
        ? product.salePrice
        : product.price;

      const itemTotal = effectivePrice.mul(new Prisma.Decimal(item.quantity));
      totalAmount = totalAmount.add(itemTotal);

      orderItemsData.push({
        productId: product.id,
        quantity: item.quantity,
        unitPrice: effectivePrice,
        totalPrice: itemTotal,
      });
    }

    const orderNumber = this.generateOrderNumber();

    // 4. Create Order and OrderItems in transaction
    const order = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          // STRICT SECURITY: Never mark an order paid based on frontend input.
          // Orders always initialize as PENDING. Only verified Stripe webhook or authenticated admin can mark PAID!
          status: "PENDING",
          totalAmount,
          currency,
          paymentProvider: paymentProvider || "stripe",
          paymentReference: null,
          paidAt: null,
          items: {
            create: orderItemsData.map((d) => ({
              productId: d.productId,
              quantity: d.quantity,
              unitPrice: d.unitPrice,
              totalPrice: d.totalPrice,
            })),
          },
        },
        include: {
          customer: true,
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  thumbnailUrl: true,
                  productType: true,
                  downloadUrl: true,
                },
              },
            },
          },
        },
      });

      return createdOrder;
    });

    // Security check: Only paid orders expose secure signed 15-minute download URLs
    if (order.status === "PAID") {
      order.items = order.items.map((item) => {
        const hasUrl = Boolean(item.product.downloadUrl);
        const signedDownloadUrl = hasUrl
          ? `/api/orders/download?token=${signDownloadToken({
              orderId: order.id,
              orderNumber: order.orderNumber,
              productId: item.product.id,
              email: customer.email,
            })}`
          : null;

        return {
          ...item,
          product: {
            ...item.product,
            downloadUrl: signedDownloadUrl,
          },
        };
      });
    } else {
      order.items = order.items.map((item) => ({
        ...item,
        product: {
          ...item.product,
          downloadUrl: null,
        },
      }));
    }

    // Generate cryptographically signed access token for the buyer
    const orderAccessToken = signOrderAccessToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: customer.email,
    });

    return {
      ...order,
      orderAccessToken,
    };
  }

  /**
   * Get all orders with pagination and filtering
   */
  async getAll(params: OrderQueryParams) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {};

    if (params.status) {
      where.status = params.status;
    }

    if (params.customerId) {
      where.customerId = params.customerId;
    }

    if (params.search && params.search.trim().length > 0) {
      const term = params.search.trim();
      where.OR = [
        { orderNumber: { contains: term, mode: "insensitive" } },
        { customer: { email: { contains: term, mode: "insensitive" } } },
        { customer: { name: { contains: term, mode: "insensitive" } } },
        { paymentReference: { contains: term, mode: "insensitive" } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          customer: {
            select: { id: true, name: true, email: true, phone: true },
          },
          items: {
            include: {
              product: {
                select: { id: true, title: true, slug: true, thumbnailUrl: true },
              },
            },
          },
        },
      }),
    ]);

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
   * Get order by ID
   */
  async getById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                thumbnailUrl: true,
                productType: true,
                downloadUrl: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      throw new AppError("Order not found.", 404);
    }

    return order;
  }

  /**
   * Get order by orderNumber (with strict cryptographic token or email authorization)
   */
  /**
   * Helper to format tracked order and attach signed 15-minute download URLs if PAID
   */
  private formatTrackedOrder(order: any, orderAccessToken: string) {
    if (order.status === "PAID") {
      order.items = order.items.map((item: any) => {
        const hasUrl = Boolean(item.product.downloadUrl);
        const signedDownloadUrl = hasUrl
          ? `/api/orders/download?token=${signDownloadToken({
              orderId: order.id,
              orderNumber: order.orderNumber,
              productId: item.product.id,
              email: order.customer.email,
            })}`
          : null;

        return {
          ...item,
          product: {
            ...item.product,
            downloadUrl: signedDownloadUrl,
          },
        };
      });
    } else {
      order.items = order.items.map((item: any) => ({
        ...item,
        product: {
          ...item.product,
          downloadUrl: null,
        },
      }));
    }

    return {
      ...order,
      orderAccessToken,
    };
  }

  /**
   * Get order by orderNumber (Requires valid signed order access token or authenticated admin session)
   */
  async getByOrderNumber(orderNumber: string, auth?: OrderAuthContext) {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        customer: {
          select: { name: true, email: true },
        },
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
    });

    if (!order) {
      throw new AppError("Order not found.", 404);
    }

    // -------------------------------------------------------------------------
    // SECURITY AUTHORIZATION CHECK:
    // Email alone never authorizes order access.
    // Requester must provide:
    // 1. Authenticated Admin role (ADMIN / SUPER_ADMIN)
    // 2. Short-lived cryptographically signed orderAccessToken matching this order and email
    // -------------------------------------------------------------------------
    let isAuthorized = false;

    // Check 1: Admin session authorization
    if (auth?.adminRole === "ADMIN" || auth?.adminRole === "SUPER_ADMIN") {
      isAuthorized = true;
    }

    // Check 2: Signed Order Access Token (bound to order and customer email)
    if (!isAuthorized && auth?.token) {
      try {
        const decoded = verifyOrderAccessToken(auth.token);
        if (
          (decoded.orderNumber === order.orderNumber || decoded.orderId === order.id) &&
          decoded.email.toLowerCase().trim() === order.customer.email.toLowerCase().trim()
        ) {
          isAuthorized = true;
        }
      } catch {
        // Token was invalid or expired
      }
    }

    if (!isAuthorized) {
      throw new AppError(
        "Access denied. A valid signed order access token is required to view this order. Please verify your email first.",
        401
      );
    }

    // Generate fresh signed orderAccessToken for the authorized session
    const orderAccessToken = signOrderAccessToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: order.customer.email,
    });

    return this.formatTrackedOrder(order, orderAccessToken);
  }

  /**
   * Verify order access using both orderNumber and customer email.
   * On match, issues a short-lived signed order-access token and returns sanitized order details.
   */
  async verifyOrderAccess(orderNumber: string, email: string) {
    const normalizedEmail = email.toLowerCase().trim();

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        customer: {
          select: { name: true, email: true },
        },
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
    });

    if (!order) {
      throw new AppError("Order not found. Please verify your order number.", 404);
    }

    if (order.customer.email.toLowerCase().trim() !== normalizedEmail) {
      throw new AppError("Email address does not match this order. Please verify your purchase email.", 401);
    }

    // Issue fresh short-lived signed order access token
    const orderAccessToken = signOrderAccessToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: order.customer.email,
    });

    return this.formatTrackedOrder(order, orderAccessToken);
  }

  /**
   * Process a secure digital download request with 15-minute token verification and audit logging
   */
  async processDownload(token: string, ipAddress?: string, userAgent?: string): Promise<{ downloadUrl: string; filename: string }> {
    if (!token) {
      throw new AppError("Download token is required.", 400);
    }

    // 1. Verify token & 15m expiration
    const decoded = verifyDownloadToken(token);

    // 2. Fetch order and line item
    const order = await prisma.order.findUnique({
      where: { id: decoded.orderId },
      include: {
        customer: true,
        items: {
          where: { productId: decoded.productId },
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                downloadUrl: true,
              },
            },
          },
        },
      },
    });

    if (
      !order ||
      order.orderNumber !== decoded.orderNumber ||
      order.customer.email.toLowerCase().trim() !== decoded.email.toLowerCase().trim()
    ) {
      throw new AppError("Order not found or token mismatched.", 404);
    }

    // 3. Strictly verify order status is PAID and not REFUNDED, CANCELLED, or FAILED
    if (order.status === "REFUNDED") {
      throw new AppError(
        "This order has been refunded. Access to digital downloads has been revoked.",
        403
      );
    }

    if (order.status === "CANCELLED") {
      throw new AppError(
        "This order has been cancelled. Access to digital downloads has been revoked.",
        403
      );
    }

    if (order.status === "FAILED") {
      throw new AppError(
        "Payment for this order failed. Access to digital downloads is blocked.",
        403
      );
    }

    if (order.status !== "PAID") {
      throw new AppError("Payment is required before digital products can be downloaded.", 403);
    }

    const orderItem = order.items[0];
    if (!orderItem || !orderItem.product) {
      throw new AppError("Product not found in this order.", 404);
    }

    const product = orderItem.product;
    const rawDownloadUrl = product.downloadUrl;

    if (!rawDownloadUrl) {
      throw new AppError(`Digital package for "${product.title}" is currently being prepared. Please contact support.`, 404);
    }

    // 4. Log each download request in activity_logs
    await prisma.activityLog.create({
      data: {
        action: "ORDER_DIGITAL_DOWNLOAD",
        entityType: "Order",
        entityId: order.id,
        description: `Customer ${order.customer.email} downloaded product "${product.title}" (${order.orderNumber}) via signed 15m token`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : null,
      },
    });

    const safeSlug = product.slug.replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `${safeSlug}-package.zip`;

    return {
      downloadUrl: rawDownloadUrl,
      filename,
    };
  }

  /**
   * Update order status
   */
  async updateStatus(
    id: string,
    status: OrderStatus,
    paymentReference?: string,
    adminId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Order> {
    const existing = await this.getById(id);

    const isNowPaid = status === "PAID" && existing.status !== "PAID";

    const updated = await prisma.order.update({
      where: { id },
      data: {
        status,
        ...(paymentReference ? { paymentReference } : {}),
        ...(isNowPaid ? { paidAt: new Date() } : {}),
      },
      include: {
        customer: true,
        items: true,
      },
    });

    // Record audit log
    await prisma.activityLog.create({
      data: {
        adminId,
        action: "ORDER_STATUS_UPDATE",
        entityType: "Order",
        entityId: id,
        description: `Changed status of order ${existing.orderNumber} from ${existing.status} to ${status}`,
        ipAddress,
        userAgent,
      },
    });

    return updated;
  }

  /**
   * Fulfill a completed Stripe checkout session (Idempotent)
   * Only marks matching order as PAID, sets paidAt, logs activity, and prevents duplicate processing.
   */
  async fulfillStripeCheckoutSession(
    session: Stripe.Checkout.Session,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ order: Order; alreadyProcessed: boolean }> {
    const orderNumber =
      (session.metadata && session.metadata.orderNumber) ||
      session.client_reference_id;

    const orderId = session.metadata && session.metadata.orderId;
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id || session.id;

    // Find the matching order
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(orderNumber ? [{ orderNumber }] : []),
          ...(orderId ? [{ id: orderId }] : []),
          { paymentReference: session.id },
          ...(paymentIntentId ? [{ paymentReference: paymentIntentId }] : []),
        ],
      },
      include: {
        customer: true,
      },
    });

    if (!order) {
      throw new AppError(
        `No matching order found for Stripe checkout session: ${session.id}`,
        404
      );
    }

    // Verify Stripe session payment status
    if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
      console.log(
        `ℹ️ [Stripe Webhook] Order ${order.orderNumber}: Stripe session payment_status is "${session.payment_status}". Order remains PENDING until payment settlement.`
      );
      return {
        order,
        alreadyProcessed: false,
      };
    }

    // Terminal State Protection: Never revert a REFUNDED or CANCELLED order back to PAID
    if (order.status === "REFUNDED" || order.status === "CANCELLED") {
      console.warn(
        `⚠️ [Terminal State Protection] Order ${order.orderNumber} is in terminal status '${order.status}'. Ignoring checkout.session.completed.`
      );
      return {
        order,
        alreadyProcessed: true,
      };
    }

    // Idempotency: Prevent duplicate processing and duplicate activity logs
    if (order.status === "PAID") {
      console.log(
        `ℹ️ [Idempotency] Order ${order.orderNumber} is already marked as PAID. Skipping duplicate processing.`
      );
      return {
        order,
        alreadyProcessed: true,
      };
    }

    // Mark ONLY the matching order as PAID and set paidAt
    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paidAt: new Date(),
        paymentProvider: "stripe",
        paymentReference: paymentIntentId,
      },
      include: {
        customer: true,
      },
    });

    // Log the webhook fulfillment event in activity_logs
    await prisma.activityLog.create({
      data: {
        action: "STRIPE_WEBHOOK_PROCESSED",
        entityType: "Order",
        entityId: order.id,
        description: `Stripe checkout.session.completed: Order ${order.orderNumber} marked as PAID. Session: ${session.id}, PaymentIntent: ${paymentIntentId}`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : "Stripe-Webhook/1.0",
      },
    });

    return {
      order: updatedOrder,
      alreadyProcessed: false,
    };
  }

  /**
   * Fulfill a Stripe refund event (charge.refunded / payment_intent.refunded)
   * Transitions matching order to REFUNDED and permanently revokes digital file access.
   */
  async refundStripeOrder(
    chargeOrIntent: Stripe.Charge | Stripe.PaymentIntent,
    eventId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ order: Order; alreadyProcessed: boolean }> {
    const paymentIntentId =
      typeof (chargeOrIntent as any).payment_intent === "string"
        ? (chargeOrIntent as any).payment_intent
        : chargeOrIntent.id;

    const orderNumber = chargeOrIntent.metadata?.orderNumber;
    const orderId = chargeOrIntent.metadata?.orderId;

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(orderNumber ? [{ orderNumber }] : []),
          ...(orderId ? [{ id: orderId }] : []),
          ...(paymentIntentId ? [{ paymentReference: paymentIntentId }] : []),
        ],
      },
      include: {
        customer: true,
      },
    });

    if (!order) {
      console.warn(`⚠️ [Stripe Refund] No matching order found for payment intent: ${paymentIntentId}`);
      throw new AppError(`No matching order found for payment intent: ${paymentIntentId}`, 404);
    }

    // Idempotency check: Already marked as REFUNDED
    if (order.status === "REFUNDED") {
      console.log(`ℹ️ [Idempotency] Order ${order.orderNumber} is already marked as REFUNDED.`);
      return { order, alreadyProcessed: true };
    }

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "REFUNDED",
      },
      include: {
        customer: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "STRIPE_CHARGE_REFUNDED",
        entityType: "Order",
        entityId: order.id,
        description: `Order ${order.orderNumber} marked as REFUNDED via Stripe webhook. Digital file downloads revoked. [Event ID: ${eventId}]`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : "Stripe-Webhook/1.0",
      },
    });

    return {
      order: updatedOrder,
      alreadyProcessed: false,
    };
  }

  /**
   * Cancel or fail pending order when Stripe session expires or payment fails
   */
  async cancelStripeOrder(
    session: Stripe.Checkout.Session,
    reason: "EXPIRED" | "FAILED",
    eventId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ order: Order | null; alreadyProcessed: boolean }> {
    const orderNumber =
      (session.metadata && session.metadata.orderNumber) ||
      session.client_reference_id;

    const orderId = session.metadata && session.metadata.orderId;

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(orderNumber ? [{ orderNumber }] : []),
          ...(orderId ? [{ id: orderId }] : []),
          { paymentReference: session.id },
        ],
      },
    });

    if (!order) return { order: null, alreadyProcessed: true };

    // Terminal State Protection: Never cancel an order that was completed as PAID or REFUNDED
    if (order.status !== "PENDING") {
      return { order, alreadyProcessed: true };
    }

    const newStatus = reason === "FAILED" ? "FAILED" : "CANCELLED";

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: { status: newStatus },
    });

    await prisma.activityLog.create({
      data: {
        action: `STRIPE_ORDER_${reason}`,
        entityType: "Order",
        entityId: order.id,
        description: `Order ${order.orderNumber} marked as ${newStatus} due to Stripe session ${session.id} ${reason.toLowerCase()}. [Event ID: ${eventId}]`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : "Stripe-Webhook/1.0",
      },
    });

    return { order: updatedOrder, alreadyProcessed: false };
  }

  /**
   * Fulfill a verified Razorpay payment webhook (payment.captured / order.paid)
   * Only marks matching order as PAID, sets paidAt, logs activity, and prevents duplicate processing.
   */
  async fulfillRazorpayPayment(
    paymentEntity: any,
    eventId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ order: Order; alreadyProcessed: boolean }> {
    const razorpayOrderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;
    const orderNumber =
      paymentEntity?.notes?.orderNumber ||
      paymentEntity?.description?.replace("Order ", "").trim();
    const orderId = paymentEntity?.notes?.orderId;
    const paymentLinkId = paymentEntity?.payment_link_id;

    // Find the matching order
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(razorpayOrderId
            ? [
                { razorpayOrderId: razorpayOrderId },
                { paymentReference: razorpayOrderId },
              ]
            : []),
          ...(paymentLinkId
            ? [
                { paymentLinkId: paymentLinkId },
                { paymentReference: paymentLinkId },
              ]
            : []),
          ...(orderNumber ? [{ orderNumber }] : []),
          ...(orderId ? [{ id: orderId }] : []),
        ],
      },
      include: {
        customer: true,
      },
    });

    if (!order) {
      throw new AppError(
        `No matching order found for Razorpay reference: ${razorpayOrderId || paymentId || orderNumber}`,
        404
      );
    }

    // Terminal State Protection: Never revert a REFUNDED or CANCELLED order back to PAID
    if (order.status === "REFUNDED" || order.status === "CANCELLED") {
      console.warn(
        `⚠️ [Terminal State Protection] Order ${order.orderNumber} is in terminal status '${order.status}'. Ignoring Razorpay payment.`
      );
      return {
        order,
        alreadyProcessed: true,
      };
    }

    // Idempotency: Prevent duplicate processing and duplicate activity logs
    if (order.status === "PAID") {
      console.log(
        `ℹ️ [Idempotency] Order ${order.orderNumber} is already marked as PAID. Skipping duplicate processing.`
      );
      return {
        order,
        alreadyProcessed: true,
      };
    }

    // Mark ONLY the matching order as PAID and set paidAt
    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paidAt: new Date(),
        paymentProvider: "razorpay",
        paymentReference: paymentId || razorpayOrderId || order.paymentReference,
        razorpayOrderId: razorpayOrderId || order.razorpayOrderId,
      },
      include: {
        customer: true,
      },
    });

    // Log the webhook fulfillment event in activity_logs
    await prisma.activityLog.create({
      data: {
        action: "RAZORPAY_PAYMENT_CAPTURED",
        entityType: "Order",
        entityId: order.id,
        description: `Razorpay payment ${paymentId || "captured"} verified for order ${order.orderNumber}. Event: ${eventId}. Status marked PAID.`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : "Razorpay-Webhook/1.0",
      },
    });

    return {
      order: updatedOrder,
      alreadyProcessed: false,
    };
  }

  /**
   * Handle a Razorpay payment failure event (payment.failed)
   */
  async failRazorpayPayment(
    paymentEntity: any,
    eventId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ order: Order; alreadyProcessed: boolean }> {
    const razorpayOrderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;
    const orderNumber = paymentEntity?.notes?.orderNumber;
    const orderId = paymentEntity?.notes?.orderId;
    const paymentLinkId = paymentEntity?.payment_link_id;

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(razorpayOrderId
            ? [
                { razorpayOrderId: razorpayOrderId },
                { paymentReference: razorpayOrderId },
              ]
            : []),
          ...(paymentLinkId
            ? [
                { paymentLinkId: paymentLinkId },
                { paymentReference: paymentLinkId },
              ]
            : []),
          ...(orderNumber ? [{ orderNumber }] : []),
          ...(orderId ? [{ id: orderId }] : []),
        ],
      },
      include: {
        customer: true,
      },
    });

    if (!order) {
      throw new AppError(
        `No matching order found for Razorpay reference: ${razorpayOrderId || paymentId || orderNumber}`,
        404
      );
    }

    // Never fail an already paid or refunded order
    if (order.status === "PAID" || order.status === "REFUNDED") {
      return {
        order,
        alreadyProcessed: true,
      };
    }

    if (order.status === "FAILED") {
      return {
        order,
        alreadyProcessed: true,
      };
    }

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "FAILED",
        paymentProvider: "razorpay",
      },
      include: {
        customer: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "RAZORPAY_PAYMENT_FAILED",
        entityType: "Order",
        entityId: order.id,
        description: `Razorpay payment failed for order ${order.orderNumber}. Event: ${eventId}. Reason: ${paymentEntity?.error_description || "Payment failed"}`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : "Razorpay-Webhook/1.0",
      },
    });

    return {
      order: updatedOrder,
      alreadyProcessed: false,
    };
  }

  /**
   * Handle a Razorpay payment/refund event (refund.processed, refund.created, payment.refunded)
   * Idempotently marks order as REFUNDED and immediately revokes digital file downloads.
   */
  async refundRazorpayPayment(
    refundOrPaymentEntity: any,
    eventId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ order: Order; alreadyProcessed: boolean }> {
    const razorpayOrderId = refundOrPaymentEntity?.order_id;
    const paymentId = refundOrPaymentEntity?.payment_id || refundOrPaymentEntity?.id;
    const orderNumber = refundOrPaymentEntity?.notes?.orderNumber;
    const orderId = refundOrPaymentEntity?.notes?.orderId;
    const refundId = refundOrPaymentEntity?.id;

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(razorpayOrderId
            ? [
                { razorpayOrderId: razorpayOrderId },
                { paymentReference: razorpayOrderId },
              ]
            : []),
          ...(paymentId
            ? [
                { paymentReference: paymentId },
              ]
            : []),
          ...(orderNumber ? [{ orderNumber }] : []),
          ...(orderId ? [{ id: orderId }] : []),
        ],
      },
      include: {
        customer: true,
      },
    });

    if (!order) {
      throw new AppError(
        `No matching order found for Razorpay refund reference: ${razorpayOrderId || paymentId || orderNumber}`,
        404
      );
    }

    // Idempotency: Already marked as REFUNDED
    if (order.status === "REFUNDED") {
      return {
        order,
        alreadyProcessed: true,
      };
    }

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "REFUNDED",
      },
      include: {
        customer: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "RAZORPAY_PAYMENT_REFUNDED",
        entityType: "Order",
        entityId: order.id,
        description: `Order ${order.orderNumber} marked as REFUNDED via Razorpay webhook. Digital file downloads revoked. [Event ID: ${eventId}, Refund ID: ${refundId || "N/A"}]`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : "Razorpay-Webhook/1.0",
      },
    });

    return {
      order: updatedOrder,
      alreadyProcessed: false,
    };
  }

  /**
   * Create a Stripe Hosted Checkout Session for a pending order
   */
  async createCheckoutSession(
    orderNumber: string,
    cancelUrl?: string,
    successUrl?: string
  ): Promise<{ url: string; sessionId: string }> {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError("Order not found.", 404);
    }

    if (order.status === "PAID") {
      throw new AppError("Order has already been paid.", 400);
    }

    const frontendBase = env.FRONTEND_URL || "http://localhost:3000";
    const defaultSuccessUrl = `${frontendBase}/orders/${order.orderNumber}?success=true&session_id={CHECKOUT_SESSION_ID}`;
    const defaultCancelUrl = `${frontendBase}/checkout?product=${order.items[0]?.product?.slug || ""}&cancelled=true`;

    if (!isStripeConfigured) {
      throw new AppError(
        "Stripe payment gateway is not configured. Please add a valid STRIPE_SECRET_KEY (starting with sk_test_...) to backend/.env",
        500
      );
    }

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = order.items.map((item) => {
      const hasValidImage =
        item.product.thumbnailUrl &&
        (item.product.thumbnailUrl.startsWith("http://") || item.product.thumbnailUrl.startsWith("https://"));

      return {
        price_data: {
          currency: order.currency.toLowerCase(),
          product_data: {
            name: item.product.title,
            description: item.product.shortDescription || item.product.tagline || undefined,
            images: hasValidImage ? [item.product.thumbnailUrl!] : undefined,
          },
          unit_amount: Math.round(Number(item.unitPrice) * 100),
        },
        quantity: item.quantity,
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: order.customer.email,
      client_reference_id: order.orderNumber,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
      },
      payment_intent_data: {
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
        },
      },
      line_items: lineItems,
      success_url: successUrl || defaultSuccessUrl,
      cancel_url: cancelUrl || defaultCancelUrl,
    });

    if (!session.url) {
      throw new AppError("Failed to generate Stripe checkout session URL.", 500);
    }

    // Associate the checkout session ID on the order
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentReference: session.id,
        paymentProvider: "stripe",
      },
    });

    return {
      url: session.url,
      sessionId: session.id,
    };
  }
}

export const orderService = new OrderService();