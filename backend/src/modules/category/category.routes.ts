import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { categoryController } from "./category.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize, requireSuperAdmin } from "../../middlewares/admin.middleware";
import {
  createCategorySchema,
  updateCategorySchema,
  updateCategoryStatusSchema,
  categoryIdParamSchema,
} from "./category.validation";

// =============================================================================
// 1. Public Category Routes (Mounted on /api/categories)
// =============================================================================
const publicRouter = Router();

// Public routes
publicRouter.get("/", (req, res, next) => categoryController.getAll(req, res, next));
publicRouter.get("/:slug", (req, res, next) => categoryController.getBySlug(req, res, next));
publicRouter.get("/id/:id", validate(categoryIdParamSchema), (req, res, next) =>
  categoryController.getById(req, res, next)
);

// Backward-compatible protected Admin routes on /api/categories
publicRouter.post(
  "/",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(createCategorySchema),
  (req, res, next) => categoryController.create(req, res, next)
);

publicRouter.put(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(categoryIdParamSchema),
  validate(updateCategorySchema),
  (req, res, next) => categoryController.update(req, res, next)
);

publicRouter.patch(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(categoryIdParamSchema),
  validate(updateCategorySchema),
  (req, res, next) => categoryController.update(req, res, next)
);

publicRouter.patch(
  "/:id/status",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(categoryIdParamSchema),
  validate(updateCategoryStatusSchema),
  (req, res, next) => categoryController.updateStatus(req, res, next)
);

publicRouter.delete(
  "/:id",
  authenticate,
  requireSuperAdmin,
  validate(categoryIdParamSchema),
  (req, res, next) => categoryController.delete(req, res, next)
);

// =============================================================================
// 2. Dedicated Admin Category Routes (Mounted on /api/admin/categories)
// =============================================================================
export const categoryAdminRoutes = Router();

categoryAdminRoutes.use(authenticate, authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN));

categoryAdminRoutes.get("/", (req, res, next) => categoryController.adminGetAll(req, res, next));

categoryAdminRoutes.get("/:id", validate(categoryIdParamSchema), (req, res, next) =>
  categoryController.getById(req, res, next)
);

categoryAdminRoutes.post("/", validate(createCategorySchema), (req, res, next) =>
  categoryController.create(req, res, next)
);

categoryAdminRoutes.put("/:id", validate(categoryIdParamSchema), validate(updateCategorySchema), (req, res, next) =>
  categoryController.update(req, res, next)
);

categoryAdminRoutes.patch("/:id", validate(categoryIdParamSchema), validate(updateCategorySchema), (req, res, next) =>
  categoryController.update(req, res, next)
);

categoryAdminRoutes.patch(
  "/:id/status",
  validate(categoryIdParamSchema),
  validate(updateCategoryStatusSchema),
  (req, res, next) => categoryController.updateStatus(req, res, next)
);

categoryAdminRoutes.delete("/:id", requireSuperAdmin, validate(categoryIdParamSchema), (req, res, next) =>
  categoryController.delete(req, res, next)
);

export default publicRouter;
