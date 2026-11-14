import { Router } from "express";
import { checkoutController } from "./checkout.controller";
import { validate } from "../../middlewares/validate.middleware";
import { orderRateLimiter } from "../../middlewares/rateLimit.middleware";
import { createCheckoutSessionSchema, createRazorpayCheckoutSchema } from "./checkout.validation";

const router = Router();

/**
 * POST /api/checkout/create-session
 * Rate-limited endpoint to place a pending order and create a real Stripe Checkout Session
 */
router.post(
  "/create-session",
  orderRateLimiter,
  validate(createCheckoutSessionSchema),
  (req, res, next) => checkoutController.createSession(req, res, next)
);

/**
 * POST /api/checkout/razorpay/create
 * Rate-limited endpoint to place a pending order and create Razorpay UPI QR checkout session
 */
router.post(
  "/razorpay/create",
  orderRateLimiter,
  validate(createRazorpayCheckoutSchema),
  (req, res, next) => checkoutController.createRazorpayCheckout(req, res, next)
);

export default router;
