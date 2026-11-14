import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { contactController } from "./contact.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import {
  createContactSchema,
  updateContactStatusSchema,
  contactQuerySchema,
} from "./contact.validation";

import { contactRateLimiter } from "../../middlewares/rateLimit.middleware";

const router = Router();

// Public route: Submit contact form (Anti-spam rate limited)
router.post(
  "/",
  contactRateLimiter,
  validate(createContactSchema),
  (req, res, next) => contactController.create(req, res, next)
);

// Protected Admin routes (Directly on /api/contact for backwards compatibility)
router.get(
  "/",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(contactQuerySchema),
  (req, res, next) => contactController.getAll(req, res, next)
);

router.get(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => contactController.getById(req, res, next)
);

router.patch(
  "/:id/status",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(updateContactStatusSchema),
  (req, res, next) => contactController.updateStatus(req, res, next)
);

router.delete(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => contactController.delete(req, res, next)
);

// =============================================================================
// Dedicated Admin Messages Router: Mounted at /api/admin/messages
// =============================================================================
export const contactAdminRoutes = Router();

contactAdminRoutes.use(authenticate, authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN));

// GET /api/admin/messages
contactAdminRoutes.get(
  "/",
  validate(contactQuerySchema),
  (req, res, next) => contactController.getAll(req, res, next)
);

// GET /api/admin/messages/:id
contactAdminRoutes.get(
  "/:id",
  (req, res, next) => contactController.getById(req, res, next)
);

// PATCH /api/admin/messages/:id/status
contactAdminRoutes.patch(
  "/:id/status",
  validate(updateContactStatusSchema),
  (req, res, next) => contactController.updateStatus(req, res, next)
);

// DELETE /api/admin/messages/:id
contactAdminRoutes.delete(
  "/:id",
  (req, res, next) => contactController.delete(req, res, next)
);

export default router;
