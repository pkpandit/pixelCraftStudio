import { Prisma } from "@prisma/client";
import Stripe from "stripe";
import QRCode from "qrcode";
import { prisma } from "../../config/prisma";
import { stripe, isStripeConfigured } from "../../config/stripe";
import { razorpay, RAZORPAY_CONFIG, isRazorpayConfigured } from "../../config/razorpay";
import { env } from "../../config/env";
import { AppError } from "../../utils/appError";
import { signOrderAccessToken } from "../../utils/jwt";
import { CreateCheckoutSessionInput, CreateRazorpayCheckoutInput } from "./checkout.validation";

export class CheckoutService {
  /**
   * Helper to generate unique human-readable order number
   */
  private generateOrderNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.floor(1000 + Math.random() * 9000);
    return `PCS-${timestamp}-${random}`;
  }

  /**
   * POST /api/checkout/create-session
   * - Validates customer and items
   * - Fetches product prices from PostgreSQL (never trusts frontend prices)
   * - Creates an Order with status: PENDING
   * - Creates a real Stripe Checkout Session
   * - Stores Stripe session ID as paymentReference on the order
   * - Returns the Stripe Checkout URL
   */
  async createSession(
    input: CreateCheckoutSessionInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ url: string; sessionId: string; orderNumber: string; orderAccessToken: string }> {
    const { customer: customerData, items: requestedItems, successUrl, cancelUrl } = input;

    // 1. Fetch product prices from PostgreSQL (Never trust frontend prices)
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

    // Verify availability
    for (const item of requestedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new AppError(`Item "${item.productId}" could not be found.`, 404);
      }
      if (!product.isActive || product.stockStatus === "OUT_OF_STOCK") {
        throw new AppError(`Product "${product.title}" is currently unavailable.`, 400);
      }
    }

    // 2. Find or create Customer in PostgreSQL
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

    // 3. Compute item prices and total strictly from PostgreSQL database prices
    let totalAmount = new Prisma.Decimal(0);
    const orderItemsData: {
      productId: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      totalPrice: Prisma.Decimal;
      productTitle: string;
      productDescription?: string;
      thumbnailUrl?: string | null;
    }[] = [];

    for (const item of requestedItems) {
      const product = productMap.get(item.productId)!;
      // Sale price takes precedence if valid and positive
      const effectivePrice =
        product.salePrice && Number(product.salePrice) > 0
          ? product.salePrice
          : product.price;

      const itemTotal = effectivePrice.mul(new Prisma.Decimal(item.quantity));
      totalAmount = totalAmount.add(itemTotal);

      orderItemsData.push({
        productId: product.id,
        quantity: item.quantity,
        unitPrice: effectivePrice,
        totalPrice: itemTotal,
        productTitle: product.title,
        productDescription: product.shortDescription || product.tagline || undefined,
        thumbnailUrl: product.thumbnailUrl,
      });
    }

    const orderNumber = this.generateOrderNumber();

    // 4. Create Order strictly with status: PENDING
    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        status: "PENDING",
        totalAmount,
        currency: "USD",
        paymentProvider: "stripe",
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
    });

    const orderAccessToken = signOrderAccessToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: customer.email,
    });

    const frontendBase = env.FRONTEND_URL || "http://localhost:3000";
    const defaultSuccessUrl = `${frontendBase}/orders/${order.orderNumber}?success=true&token=${encodeURIComponent(orderAccessToken)}&session_id={CHECKOUT_SESSION_ID}`;
    const defaultCancelUrl = `${frontendBase}/checkout?product=${requestedItems[0]?.productId || ""}&cancelled=true`;

    // 5. Handle Stripe Checkout Session creation
    if (!isStripeConfigured) {
      throw new AppError(
        "Stripe payment gateway is not configured. Please add a valid STRIPE_SECRET_KEY (starting with sk_test_...) to backend/.env",
        500
      );
    }

    // 6. Real Stripe Checkout Session creation with official SDK
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = orderItemsData.map((item) => {
      const hasValidImage =
        item.thumbnailUrl &&
        (item.thumbnailUrl.startsWith("http://") || item.thumbnailUrl.startsWith("https://"));

      return {
        price_data: {
          currency: "usd",
          product_data: {
            name: item.productTitle,
            description: item.productDescription,
            images: hasValidImage ? [item.thumbnailUrl!] : undefined,
          },
          unit_amount: Math.round(Number(item.unitPrice) * 100),
        },
        quantity: item.quantity,
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: customer.email,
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

    // 7. Store the Stripe session ID and payment reference on the order
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentReference: session.id,
        paymentProvider: "stripe",
      },
    });

    // Record creation log
    await prisma.activityLog.create({
      data: {
        action: "STRIPE_CHECKOUT_SESSION_CREATED",
        entityType: "Order",
        entityId: order.id,
        description: `Stripe checkout session ${session.id} created for order ${order.orderNumber} ($${totalAmount.toFixed(2)})`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : null,
      },
    }).catch(() => {});

    // 8. Return Stripe Checkout URL and session details
    return {
      url: session.url,
      sessionId: session.id,
      orderNumber: order.orderNumber,
      orderAccessToken,
    };
  }

  /**
   * POST /api/checkout/razorpay/create
   * - Validates customer and items
   * - Fetches product prices from PostgreSQL (never trusts frontend prices)
   * - Converts price to INR (paise) accurately
   * - Creates an Order with status: PENDING and paymentProvider: "razorpay"
   * - Calls Razorpay API to generate order and payment link
   * - Generates UPI intent deep link and QR code data URL
   * - Stores Razorpay order ID, payment link ID, and payment reference on the order
   * - Returns order details, UPI QR code, and clickable deep link
   */
  async createRazorpayCheckout(
    input: CreateRazorpayCheckoutInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    orderNumber: string;
    razorpayOrderId: string;
    paymentLinkId?: string;
    paymentUrl: string;
    qrCodeUrl: string;
    upiDeepLink: string;
    amount: number;
    currency: string;
    orderAccessToken: string;
  }> {
    const { customer: customerData, items: requestedItems } = input;

    // 1. Fetch real product prices from PostgreSQL (Never trust frontend prices)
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

    // Verify availability
    for (const item of requestedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new AppError(`Item "${item.productId}" could not be found.`, 404);
      }
      if (!product.isActive || product.stockStatus === "OUT_OF_STOCK") {
        throw new AppError(`Product "${product.title}" is currently unavailable.`, 400);
      }
    }

    // 2. Find or create Customer in PostgreSQL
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

    // 3. Compute item prices in INR directly from database
    const USD_TO_INR_RATE = 85;
    let totalInInr = 0;
    const orderItemsData: {
      productId: string;
      quantity: number;
      unitPriceInInr: number;
      totalPriceInInr: number;
      productTitle: string;
    }[] = [];

    for (const item of requestedItems) {
      const product = productMap.get(item.productId)!;
      const effectivePrice =
        product.salePrice && Number(product.salePrice) > 0
          ? Number(product.salePrice)
          : Number(product.price);

      const unitPriceInInr =
        product.currency?.toUpperCase() === "INR"
          ? Math.round(effectivePrice)
          : Math.round(effectivePrice * USD_TO_INR_RATE);

      const lineTotalInInr = unitPriceInInr * item.quantity;
      totalInInr += lineTotalInInr;

      orderItemsData.push({
        productId: product.id,
        quantity: item.quantity,
        unitPriceInInr,
        totalPriceInInr: lineTotalInInr,
        productTitle: product.title,
      });
    }

    // Ensure total is at least 1 INR
    if (totalInInr <= 0) {
      totalInInr = 1;
    }
    const totalInPaise = totalInInr * 100;

    const orderNumber = this.generateOrderNumber();

    // 4. Create Order strictly with status: PENDING
    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        status: "PENDING",
        totalAmount: new Prisma.Decimal(totalInInr),
        currency: "INR",
        paymentProvider: "razorpay",
        paymentReference: null,
        razorpayOrderId: null,
        paymentLinkId: null,
        paidAt: null,
        items: {
          create: orderItemsData.map((d) => ({
            productId: d.productId,
            quantity: d.quantity,
            unitPrice: new Prisma.Decimal(d.unitPriceInInr),
            totalPrice: new Prisma.Decimal(d.totalPriceInInr),
          })),
        },
      },
    });

    // Generate short-lived signed order-access token for tracking
    const orderAccessToken = signOrderAccessToken({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: customer.email,
    });

    const frontendBase = env.FRONTEND_URL || "http://localhost:3000";
    let razorpayOrderId = `order_${order.orderNumber.replace(/[^a-zA-Z0-9]/g, "")}`;
    let paymentLinkId: string | undefined = undefined;
    let paymentUrl = `${frontendBase}/orders/${order.orderNumber}?token=${encodeURIComponent(orderAccessToken)}`;

    // 5. Create Razorpay Order & Payment Link
    if (isRazorpayConfigured) {
      try {
        const rzpOrder = await razorpay.orders.create({
          amount: totalInPaise,
          currency: "INR",
          receipt: order.orderNumber.substring(0, 40),
          notes: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            customerEmail: customer.email,
          },
        });
        razorpayOrderId = rzpOrder.id;

        try {
          const plink = await razorpay.paymentLink.create({
            amount: totalInPaise,
            currency: "INR",
            accept_partial: false,
            reference_id: order.orderNumber,
            description: `PixelCraft Studio - Order ${order.orderNumber}`,
            customer: {
              name: customer.name,
              email: customer.email,
              contact: customer.phone || undefined,
            },
            notify: {
              sms: false,
              email: true,
            },
            reminder_enable: false,
            notes: {
              orderId: order.id,
              orderNumber: order.orderNumber,
              razorpayOrderId: rzpOrder.id,
            },
            upi_link: true,
            callback_url: `${frontendBase}/orders/${order.orderNumber}?token=${encodeURIComponent(orderAccessToken)}`,
            callback_method: "get",
          });
          paymentLinkId = plink.id;
          paymentUrl = plink.short_url;
        } catch (plinkErr: any) {
          console.warn("⚠️ [Razorpay PaymentLink] Warning creating payment link:", plinkErr.message);
        }
      } catch (rzpErr: any) {
        console.error("❌ [Razorpay Orders] Failed to create Razorpay Order:", rzpErr.message);
        throw new AppError(`Razorpay payment initialization failed: ${rzpErr.message}`, 502);
      }
    } else {
      // Test mode mock references when credentials are placeholder
      razorpayOrderId = `order_test_${Date.now()}`;
      paymentLinkId = `plink_test_${Date.now()}`;
      paymentUrl = `https://rzp.io/i/test_${order.orderNumber.toLowerCase()}`;
    }

    // 6. Generate UPI Intent Deep Link and QR Code Data URL
    const merchantVpa = RAZORPAY_CONFIG.merchantVpa || "pixelcraft@razorpay";
    const merchantName = "PixelCraft Studio";
    const transactionNote = `Order ${order.orderNumber}`;

    const upiDeepLink = `upi://pay?pa=${encodeURIComponent(merchantVpa)}&pn=${encodeURIComponent(merchantName)}&tr=${encodeURIComponent(order.orderNumber)}&tn=${encodeURIComponent(transactionNote)}&am=${totalInInr.toFixed(2)}&cu=INR`;

    const qrCodeUrl = await QRCode.toDataURL(upiDeepLink, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0F172A",
        light: "#FFFFFF",
      },
    });

    // 7. Store Razorpay order ID, payment link ID, and payment reference on the order
    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentReference: razorpayOrderId,
        razorpayOrderId,
        paymentLinkId: paymentLinkId || null,
        paymentProvider: "razorpay",
      },
    });

    // Log creation in activity logs
    await prisma.activityLog.create({
      data: {
        action: "RAZORPAY_CHECKOUT_ORDER_CREATED",
        entityType: "Order",
        entityId: order.id,
        description: `Razorpay UPI order ${razorpayOrderId} created for order ${order.orderNumber} (₹${totalInInr} INR)`,
        ipAddress: ipAddress || null,
        userAgent: userAgent ? userAgent.substring(0, 255) : null,
      },
    }).catch(() => {});

    // 8. Return payment data to the frontend
    return {
      orderNumber: order.orderNumber,
      razorpayOrderId,
      paymentLinkId,
      paymentUrl,
      qrCodeUrl,
      upiDeepLink,
      amount: totalInInr,
      currency: "INR",
      orderAccessToken,
    };
  }
}

export const checkoutService = new CheckoutService();
