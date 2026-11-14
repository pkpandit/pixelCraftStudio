import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { faqController } from "./faq.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import {
  createFaqSchema,
  updateFaqSchema,
  updateFaqStatusSchema,
  faqQuerySchema,
  faqIdParamSchema,
} from "./faq.validation";

// =============================================================================
// 1. Public FAQ Routes (Mounted on /api/faqs)
// =============================================================================
const publicRouter = Router();

// GET /api/faqs — active FAQs only, with optional category filter and sortOrder
publicRouter.get(
  "/",
  validate(faqQuerySchema),
  (req, res, next) => faqController.getAll(req, res, next)
);

// GET /api/faqs/:id — single active FAQ
publicRouter.get(
  "/:id",
  validate(faqIdParamSchema),
  (req, res, next) => faqController.getById(req, res, next)
);

// =============================================================================
// 2. Admin FAQ Routes (Mounted on /api/admin/faqs)
// =============================================================================
export const faqAdminRoutes = Router();

// Protect all admin FAQ routes with JWT authentication & Admin authorization
faqAdminRoutes.use(
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
);

// POST /api/admin/faqs — Create FAQ
faqAdminRoutes.post(
  "/",
  validate(createFaqSchema),
  (req, res, next) => faqController.create(req, res, next)
);

// GET /api/admin/faqs — Get all FAQs (including inactive)
faqAdminRoutes.get(
  "/",
  validate(faqQuerySchema),
  (req, res, next) => faqController.adminGetAll(req, res, next)
);

// GET /api/admin/faqs/:id — Get FAQ by ID
faqAdminRoutes.get(
  "/:id",
  validate(faqIdParamSchema),
  (req, res, next) => faqController.adminGetById(req, res, next)
);

// PATCH /api/admin/faqs/:id — Update FAQ
faqAdminRoutes.patch(
  "/:id",
  validate(faqIdParamSchema),
  validate(updateFaqSchema),
  (req, res, next) => faqController.update(req, res, next)
);

// DELETE /api/admin/faqs/:id — Delete FAQ
faqAdminRoutes.delete(
  "/:id",
  validate(faqIdParamSchema),
  (req, res, next) => faqController.delete(req, res, next)
);

// PATCH /api/admin/faqs/:id/status — Toggle/update active status
faqAdminRoutes.patch(
  "/:id/status",
  validate(faqIdParamSchema),
  validate(updateFaqStatusSchema),
  (req, res, next) => faqController.updateStatus(req, res, next)
);

export default publicRouter;
