import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { testimonialController } from "./testimonial.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import { testimonialRateLimiter } from "../../middlewares/rateLimit.middleware";
import {
  createTestimonialSchema,
  adminCreateTestimonialSchema,
  updateTestimonialSchema,
  testimonialQuerySchema,
} from "./testimonial.validation";

const router = Router();

// =============================================================================
// Public Routes
// =============================================================================

// List approved testimonials
router.get("/", validate(testimonialQuerySchema), (req, res, next) =>
  testimonialController.getApproved(req, res, next)
);

// Submit public testimonial (Spam protected: rate limiter + honeypot + Zod validation)
router.post(
  "/",
  testimonialRateLimiter,
  validate(createTestimonialSchema),
  (req, res, next) => testimonialController.create(req, res, next)
);

// =============================================================================
// Protected Admin Routes
// =============================================================================

// List all testimonials for review/moderation
router.get(
  "/admin",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(testimonialQuerySchema),
  (req, res, next) => testimonialController.getAllForAdmin(req, res, next)
);

// Create testimonial directly as admin
router.post(
  "/admin",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(adminCreateTestimonialSchema),
  (req, res, next) => testimonialController.createByAdmin(req, res, next)
);

// Update / approve / reject testimonial
router.patch(
  "/:id/approve",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => testimonialController.approve(req, res, next)
);

router.patch(
  "/:id/reject",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => testimonialController.reject(req, res, next)
);

router.patch(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(updateTestimonialSchema),
  (req, res, next) => testimonialController.update(req, res, next)
);

// Delete testimonial
router.delete(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => testimonialController.delete(req, res, next)
);

// =============================================================================
// Dedicated Admin Testimonials Router: Mounted at /api/admin/testimonials
// =============================================================================
export const testimonialAdminRoutes = Router();

testimonialAdminRoutes.use(authenticate, authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN));

// GET /api/admin/testimonials
testimonialAdminRoutes.get(
  "/",
  validate(testimonialQuerySchema),
  (req, res, next) => testimonialController.getAllForAdmin(req, res, next)
);

// POST /api/admin/testimonials
testimonialAdminRoutes.post(
  "/",
  validate(adminCreateTestimonialSchema),
  (req, res, next) => testimonialController.createByAdmin(req, res, next)
);

// PATCH /api/admin/testimonials/:id/approve
testimonialAdminRoutes.patch(
  "/:id/approve",
  (req, res, next) => testimonialController.approve(req, res, next)
);

// PATCH /api/admin/testimonials/:id/reject
testimonialAdminRoutes.patch(
  "/:id/reject",
  (req, res, next) => testimonialController.reject(req, res, next)
);

// PATCH /api/admin/testimonials/:id
testimonialAdminRoutes.patch(
  "/:id",
  validate(updateTestimonialSchema),
  (req, res, next) => testimonialController.update(req, res, next)
);

// DELETE /api/admin/testimonials/:id
testimonialAdminRoutes.delete(
  "/:id",
  (req, res, next) => testimonialController.delete(req, res, next)
);

export default router;
