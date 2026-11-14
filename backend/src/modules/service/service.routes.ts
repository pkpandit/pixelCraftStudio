import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { serviceController } from "./service.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import {
  createServiceSchema,
  updateServiceSchema,
  updateServiceStatusSchema,
  serviceQuerySchema,
  serviceIdParamSchema,
} from "./service.validation";

// =============================================================================
// 1. Public Service Routes (Mounted on /api/services)
// =============================================================================
const publicRouter = Router();

// GET /api/services — active services only, sorted by sortOrder
publicRouter.get(
  "/",
  validate(serviceQuerySchema),
  (req, res, next) => serviceController.getAll(req, res, next)
);

// GET /api/services/:slug — single active service
publicRouter.get(
  "/:slug",
  (req, res, next) => serviceController.getBySlug(req, res, next)
);

// =============================================================================
// 2. Admin Service Routes (Mounted on /api/admin/services)
// =============================================================================
export const serviceAdminRoutes = Router();

// Protect all admin service routes with JWT authentication & Admin authorization
serviceAdminRoutes.use(
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
);

// POST /api/admin/services — Create service
serviceAdminRoutes.post(
  "/",
  validate(createServiceSchema),
  (req, res, next) => serviceController.create(req, res, next)
);

// GET /api/admin/services — Get all services (including inactive)
serviceAdminRoutes.get(
  "/",
  validate(serviceQuerySchema),
  (req, res, next) => serviceController.adminGetAll(req, res, next)
);

// GET /api/admin/services/:id — Get service by ID
serviceAdminRoutes.get(
  "/:id",
  validate(serviceIdParamSchema),
  (req, res, next) => serviceController.adminGetById(req, res, next)
);

// PATCH /api/admin/services/:id — Update service
serviceAdminRoutes.patch(
  "/:id",
  validate(serviceIdParamSchema),
  validate(updateServiceSchema),
  (req, res, next) => serviceController.update(req, res, next)
);

// DELETE /api/admin/services/:id — Delete service
serviceAdminRoutes.delete(
  "/:id",
  validate(serviceIdParamSchema),
  (req, res, next) => serviceController.delete(req, res, next)
);

// PATCH /api/admin/services/:id/status — Toggle/update active status
serviceAdminRoutes.patch(
  "/:id/status",
  validate(serviceIdParamSchema),
  validate(updateServiceStatusSchema),
  (req, res, next) => serviceController.updateStatus(req, res, next)
);

export default publicRouter;
