import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { projectController } from "./project.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import {
  createProjectSchema,
  updateProjectSchema,
  updateProjectStatusSchema,
  updateProjectFeaturedSchema,
  projectQuerySchema,
  projectIdParamSchema,
} from "./project.validation";

// =============================================================================
// 1. Public Project Routes (Mounted on /api/projects)
// =============================================================================
const publicRouter = Router();

// GET /api/projects — active projects only with optional filters, search, sort, pagination
publicRouter.get(
  "/",
  validate(projectQuerySchema),
  (req, res, next) => projectController.getAll(req, res, next)
);

// GET /api/projects/:slug — single active project
publicRouter.get(
  "/:slug",
  (req, res, next) => projectController.getBySlug(req, res, next)
);

// =============================================================================
// 2. Admin Project Routes (Mounted on /api/admin/projects)
// =============================================================================
export const projectAdminRoutes = Router();

// Protect all admin project routes with JWT authentication & Admin authorization
projectAdminRoutes.use(
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
);

// POST /api/admin/projects — Create project
projectAdminRoutes.post(
  "/",
  validate(createProjectSchema),
  (req, res, next) => projectController.create(req, res, next)
);

// GET /api/admin/projects — Get all projects (including inactive)
projectAdminRoutes.get(
  "/",
  validate(projectQuerySchema),
  (req, res, next) => projectController.adminGetAll(req, res, next)
);

// GET /api/admin/projects/:id — Get project by ID
projectAdminRoutes.get(
  "/:id",
  validate(projectIdParamSchema),
  (req, res, next) => projectController.adminGetById(req, res, next)
);

// PATCH /api/admin/projects/:id — Update project
projectAdminRoutes.patch(
  "/:id",
  validate(projectIdParamSchema),
  validate(updateProjectSchema),
  (req, res, next) => projectController.update(req, res, next)
);

// DELETE /api/admin/projects/:id — Delete project
projectAdminRoutes.delete(
  "/:id",
  validate(projectIdParamSchema),
  (req, res, next) => projectController.delete(req, res, next)
);

// PATCH /api/admin/projects/:id/status — Toggle/update active status
projectAdminRoutes.patch(
  "/:id/status",
  validate(projectIdParamSchema),
  validate(updateProjectStatusSchema),
  (req, res, next) => projectController.updateStatus(req, res, next)
);

// PATCH /api/admin/projects/:id/featured — Toggle/update featured status
projectAdminRoutes.patch(
  "/:id/featured",
  validate(projectIdParamSchema),
  validate(updateProjectFeaturedSchema),
  (req, res, next) => projectController.updateFeatured(req, res, next)
);

export default publicRouter;
