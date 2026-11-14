import { Request, Response, NextFunction } from "express";
import Stripe from "stripe";
import Razorpay from "razorpay";
import { stripe } from "../../config/stripe";
import { env } from "../../config/env";
import { orderService } from "../order/order.service";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/appError";

export class WebhookController {
  /**
   * POST /api/webhooks/stripe
   *
   * Verifies the Stripe cryptographic signature using STRIPE_WEBHOOK_SECRET,
   * handles checkout.session.completed, idempotently updates matching order to PAID,
   * sets paidAt, logs all webhook events in activity_logs, and prevents duplicate processing.
   */
  async handleStripeWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    const rawSignature = req.headers["stripe-signature"];
    const signature = Array.isArray(rawSignature) ? rawSignature[0] : rawSignature;

    if (!signature) {
      console.warn("⚠️ [Stripe Webhook] Request received without stripe-signature header");
      res.status(400).json({
        success: false,
        message: "Missing stripe-signature header",
      });
      return;
    }

    if (!env.STRIPE_WEBHOOK_SECRET) {
      console.error("❌ [Stripe Webhook] STRIPE_WEBHOOK_SECRET environment variable is missing");
      res.status(500).json({
        success: false,
        message: "Stripe webhook secret is not configured on the server",
      });
      return;
    }

    let event: Stripe.Event;

    try {
      // req.body MUST be raw Buffer from express.raw middleware
      const rawBody = req.body;
      event = stripe.webhooks.constructEvent(
        rawBody,
        signature as string,
        env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err: any) {
      console.error(`❌ [Stripe Webhook] Signature verification failed: ${err.message}`);

      // Log security anomaly in activity_logs
      try {
        await prisma.activityLog.create({
          data: {
            action: "STRIPE_WEBHOOK_SIGNATURE_FAILED",
            entityType: "Webhook",
            description: `Cryptographic signature verification failed: ${err.message}`,
            ipAddress: req.ip || null,
            userAgent: (req.headers["user-agent"] || "").substring(0, 255),
          },
        });
      } catch (logErr) {
        console.error("Failed to write activity log for signature verification failure:", logErr);
      }

      res.status(400).json({
        success: false,
        message: `Webhook signature verification failed: ${err.message}`,
      });
      return;
    }

    console.log(`🔔 [Stripe Webhook] Event verified: ${event.type} [${event.id}]`);

    // 1. Idempotency Check: Verify if this specific Stripe event ID was already processed
    const alreadyProcessedEvent = await prisma.activityLog.findFirst({
      where: {
        description: { contains: event.id },
      },
    });

    if (alreadyProcessedEvent) {
      console.log(
        `ℹ️ [Stripe Webhook Idempotency] Event ${event.id} (${event.type}) was already processed. Acknowledging with HTTP 200 without duplicate action or logs.`
      );
      res.status(200).json({
        received: true,
        eventId: event.id,
        eventType: event.type,
        alreadyProcessed: true,
      });
      return;
    }

    try {
      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const session = event.data.object as Stripe.Checkout.Session;
          const ipAddress = req.ip || undefined;
          const userAgent = req.headers["user-agent"] || undefined;

          const result = await orderService.fulfillStripeCheckoutSession(
            session,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId: event.id,
            eventType: event.type,
            orderNumber: result.order.orderNumber,
            status: result.order.status,
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        case "charge.refunded": {
          const charge = event.data.object as Stripe.Charge;
          const ipAddress = req.ip || undefined;
          const userAgent = req.headers["user-agent"] || undefined;

          const result = await orderService.refundStripeOrder(
            charge,
            event.id,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId: event.id,
            eventType: event.type,
            orderNumber: result.order.orderNumber,
            status: result.order.status,
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        case "checkout.session.expired": {
          const session = event.data.object as Stripe.Checkout.Session;
          const ipAddress = req.ip || undefined;
          const userAgent = req.headers["user-agent"] || undefined;

          const result = await orderService.cancelStripeOrder(
            session,
            "EXPIRED",
            event.id,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId: event.id,
            eventType: event.type,
            status: result.order?.status || "CANCELLED",
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        case "checkout.session.async_payment_failed": {
          const session = event.data.object as Stripe.Checkout.Session;
          const ipAddress = req.ip || undefined;
          const userAgent = req.headers["user-agent"] || undefined;

          const result = await orderService.cancelStripeOrder(
            session,
            "FAILED",
            event.id,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId: event.id,
            eventType: event.type,
            status: result.order?.status || "FAILED",
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        case "payment_intent.payment_failed": {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          const orderNumber = paymentIntent.metadata?.orderNumber;
          if (orderNumber) {
            await prisma.order.updateMany({
              where: { orderNumber, status: "PENDING" },
              data: { status: "FAILED" },
            });
            await prisma.activityLog.create({
              data: {
                action: "STRIPE_PAYMENT_FAILED",
                entityType: "Order",
                description: `Payment intent failed for order ${orderNumber}. [Event ID: ${event.id}]`,
                ipAddress: req.ip || null,
                userAgent: (req.headers["user-agent"] || "").substring(0, 255),
              },
            }).catch(() => {});
          }

          res.status(200).json({
            received: true,
            eventId: event.id,
            eventType: event.type,
            status: "FAILED",
          });
          return;
        }

        default: {
          // Log unhandled but valid Stripe event
          try {
            await prisma.activityLog.create({
              data: {
                action: "STRIPE_WEBHOOK_RECEIVED",
                entityType: "Webhook",
                description: `Received Stripe event: ${event.type} [ID: ${event.id}]`,
                ipAddress: req.ip || null,
                userAgent: (req.headers["user-agent"] || "").substring(0, 255),
              },
            });
          } catch (logErr) {
            console.error("Failed to write activity log for event receipt:", logErr);
          }

          res.status(200).json({
            received: true,
            eventId: event.id,
            eventType: event.type,
            acknowledged: true,
          });
          return;
        }
      }
    } catch (error: any) {
      console.error(`❌ [Stripe Webhook] Error fulfilling event ${event.type}:`, error);

      try {
        await prisma.activityLog.create({
          data: {
            action: "STRIPE_WEBHOOK_ERROR",
            entityType: "Webhook",
            description: `Error fulfilling event ${event.type} [ID: ${event.id}]: ${error.message}`,
            ipAddress: req.ip || null,
            userAgent: (req.headers["user-agent"] || "").substring(0, 255),
          },
        });
      } catch (logErr) {
        console.error("Failed to write activity log for webhook error:", logErr);
      }

      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to process Stripe webhook event",
      });
    }
  }

  /**
   * POST /api/webhooks/razorpay
   *
   * Verifies the Razorpay cryptographic HMAC-SHA256 signature using RAZORPAY_WEBHOOK_SECRET,
   * handles payment.captured, order.paid, and payment.failed events,
   * idempotently updates matching order to PAID, sets paidAt, logs activity,
   * unlocks digital downloads, and prevents duplicate processing.
   */
  async handleRazorpayWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    const rawSignature = req.headers["x-razorpay-signature"];
    const signature = Array.isArray(rawSignature) ? rawSignature[0] : rawSignature;

    if (!signature) {
      console.warn("⚠️ [Razorpay Webhook] Request received without x-razorpay-signature header");
      res.status(400).json({
        success: false,
        message: "Missing x-razorpay-signature header",
      });
      return;
    }

    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      console.error("❌ [Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET environment variable is missing");
      res.status(500).json({
        success: false,
        message: "Razorpay webhook secret is not configured on the server",
      });
      return;
    }

    // Convert raw Buffer to UTF-8 string for signature verification
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString("utf8")
      : typeof req.body === "string"
      ? req.body
      : JSON.stringify(req.body);

    const isValid = Razorpay.validateWebhookSignature(
      rawBody,
      signature,
      env.RAZORPAY_WEBHOOK_SECRET
    );

    if (!isValid) {
      console.error("❌ [Razorpay Webhook] Cryptographic signature verification failed");

      // Log security anomaly in activity_logs
      try {
        await prisma.activityLog.create({
          data: {
            action: "RAZORPAY_WEBHOOK_SIGNATURE_FAILED",
            entityType: "Webhook",
            description: "Razorpay cryptographic signature verification failed",
            ipAddress: req.ip || null,
            userAgent: (req.headers["user-agent"] || "").substring(0, 255),
          },
        });
      } catch (logErr) {
        console.error("Failed to write activity log for signature verification failure:", logErr);
      }

      res.status(400).json({
        success: false,
        message: "Webhook signature verification failed",
      });
      return;
    }

    let parsedEvent: any;
    try {
      parsedEvent = JSON.parse(rawBody);
    } catch {
      res.status(400).json({
        success: false,
        message: "Invalid webhook JSON payload",
      });
      return;
    }

    const eventType = parsedEvent.event;
    const paymentEntity = parsedEvent.payload?.payment?.entity;
    const orderEntity = parsedEvent.payload?.order?.entity;
    const paymentId = paymentEntity?.id || orderEntity?.id;
    const eventId =
      (req.headers["x-razorpay-event-id"] as string) ||
      `${eventType}_${paymentId || Date.now()}`;

    console.log(`🔔 [Razorpay Webhook] Event verified: ${eventType} [${eventId}]`);

    // 1. Idempotency Check: Verify if this specific Razorpay event ID was already processed
    const alreadyProcessedEvent = await prisma.activityLog.findFirst({
      where: {
        description: { contains: eventId },
      },
    });

    if (alreadyProcessedEvent) {
      console.log(
        `ℹ️ [Razorpay Webhook Idempotency] Event ${eventId} (${eventType}) was already processed. Acknowledging with HTTP 200 without duplicate action or logs.`
      );
      res.status(200).json({
        received: true,
        eventId,
        eventType,
        alreadyProcessed: true,
      });
      return;
    }

    const ipAddress = req.ip || undefined;
    const userAgent = req.headers["user-agent"] || undefined;

    try {
      switch (eventType) {
        case "payment.captured":
        case "order.paid": {
          const result = await orderService.fulfillRazorpayPayment(
            paymentEntity || orderEntity,
            eventId,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId,
            eventType,
            orderNumber: result.order.orderNumber,
            status: result.order.status,
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        case "payment.failed": {
          const result = await orderService.failRazorpayPayment(
            paymentEntity,
            eventId,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId,
            eventType,
            orderNumber: result.order.orderNumber,
            status: result.order.status,
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        case "refund.processed":
        case "refund.created":
        case "payment.refunded": {
          const result = await orderService.refundRazorpayPayment(
            parsedEvent.payload?.refund?.entity || paymentEntity,
            eventId,
            ipAddress,
            userAgent
          );

          res.status(200).json({
            received: true,
            eventId,
            eventType,
            orderNumber: result.order.orderNumber,
            status: result.order.status,
            alreadyProcessed: result.alreadyProcessed,
          });
          return;
        }

        default:
          console.log(`ℹ️ [Razorpay Webhook] Unhandled event type: ${eventType}`);
          res.status(200).json({
            received: true,
            eventId,
            eventType,
            ignored: true,
          });
          return;
      }
    } catch (err: any) {
      console.error(`❌ [Razorpay Webhook] Error processing event ${eventType}:`, err);
      if (err instanceof AppError && err.statusCode === 404) {
        res.status(404).json({
          success: false,
          message: err.message,
        });
        return;
      }
      res.status(500).json({
        success: false,
        message: err.message || "Failed to process Razorpay webhook event",
      });
    }
  }
}

export const webhookController = new WebhookController();
