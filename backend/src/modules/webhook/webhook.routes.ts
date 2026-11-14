import { Router } from "express";
import { webhookController } from "./webhook.controller";

const router = Router();

/**
 * POST /api/webhooks/stripe
 * Stripe sends webhook events with an HMAC-SHA256 signature in the 'stripe-signature' header.
 * Handled with raw request body to allow cryptographic signature verification.
 */
router.post("/stripe", (req, res, next) =>
  webhookController.handleStripeWebhook(req, res, next)
);

/**
 * POST /api/webhooks/razorpay
 * Razorpay sends webhook events with an HMAC-SHA256 signature in the 'x-razorpay-signature' header.
 * Handled with raw request body to allow cryptographic signature verification using RAZORPAY_WEBHOOK_SECRET.
 */
router.post("/razorpay", (req, res, next) =>
  webhookController.handleRazorpayWebhook(req, res, next)
);

export default router;
