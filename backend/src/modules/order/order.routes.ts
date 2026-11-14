import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { orderController } from "./order.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import {
  createOrderSchema,
  updateOrderStatusSchema,
  orderQuerySchema,
  verifyOrderEmailSchema,
  lookupOrderSchema,
} from "./order.validation";

import {
  orderRateLimiter,
  orderTrackRateLimiter,
  downloadRateLimiter,
} from "../../middlewares/rateLimit.middleware";

const router = Router();

// Public checkout & authorized order tracking routes (Rate-Limited)
router.post(
  "/",
  orderRateLimiter,
  validate(createOrderSchema),
  (req, res, next) => orderController.create(req, res, next)
);

// Create hosted Stripe Checkout Session for order
router.post(
  "/:orderNumber/checkout-session",
  orderRateLimiter,
  (req, res, next) => orderController.createCheckoutSession(req, res, next)
);

// Authorized order tracking (Requires signed access token or matching buyer email)
router.get(
  "/track/:orderNumber",
  orderTrackRateLimiter,
  (req, res, next) => orderController.getByOrderNumber(req, res, next)
);

// Lookup order requiring both orderNumber and email
router.post(
  "/track/lookup",
  orderTrackRateLimiter,
  validate(lookupOrderSchema),
  (req, res, next) => orderController.lookupOrder(req, res, next)
);

// Email verification endpoint for order access
router.post(
  "/track/:orderNumber/verify",
  orderTrackRateLimiter,
  validate(verifyOrderEmailSchema),
  (req, res, next) => orderController.verifyEmail(req, res, next)
);

// Secure time-limited digital download delivery (Requires valid 15-minute token)
router.get(
  "/download",
  downloadRateLimiter,
  (req, res, next) => orderController.downloadProduct(req, res, next)
);

// Protected Admin routes
router.get(
  "/",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(orderQuerySchema),
  (req, res, next) => orderController.getAll(req, res, next)
);

router.get(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => orderController.getById(req, res, next)
);

router.patch(
  "/:id/status",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(updateOrderStatusSchema),
  (req, res, next) => orderController.updateStatus(req, res, next)
);

export default router;
