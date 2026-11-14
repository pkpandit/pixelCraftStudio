import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { productController } from "./product.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize, requireSuperAdmin } from "../../middlewares/admin.middleware";
import { uploadSingle } from "../../middlewares/upload.middleware";
import {
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
  updateProductFeaturedSchema,
  productQuerySchema,
  productIdParamSchema,
} from "./product.validation";

// =============================================================================
// 1. Public Product Routes (Mounted on /api/products)
// =============================================================================
const publicRouter = Router();

// Public catalog routes
publicRouter.get("/", validate(productQuerySchema), (req, res, next) =>
  productController.getAll(req, res, next)
);

publicRouter.get("/:slug", (req, res, next) =>
  productController.getBySlug(req, res, next)
);

publicRouter.get("/id/:id", validate(productIdParamSchema), (req, res, next) =>
  productController.getById(req, res, next)
);

// Backward-compatible admin routes on /api/products
publicRouter.post(
  "/",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(createProductSchema),
  (req, res, next) => productController.create(req, res, next)
);

publicRouter.put(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(productIdParamSchema),
  validate(updateProductSchema),
  (req, res, next) => productController.update(req, res, next)
);

publicRouter.patch(
  "/:id",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(productIdParamSchema),
  validate(updateProductSchema),
  (req, res, next) => productController.update(req, res, next)
);

publicRouter.patch(
  "/:id/status",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(productIdParamSchema),
  validate(updateProductStatusSchema),
  (req, res, next) => productController.updateStatus(req, res, next)
);

publicRouter.patch(
  "/:id/featured",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(productIdParamSchema),
  validate(updateProductFeaturedSchema),
  (req, res, next) => productController.updateFeatured(req, res, next)
);

publicRouter.delete(
  "/:id",
  authenticate,
  requireSuperAdmin,
  validate(productIdParamSchema),
  (req, res, next) => productController.delete(req, res, next)
);

publicRouter.post(
  "/:id/images",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(productIdParamSchema),
  uploadSingle,
  (req, res, next) => productController.uploadImage(req, res, next)
);

publicRouter.delete(
  "/:id/images/:imageId",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(productIdParamSchema),
  (req, res, next) => productController.deleteImage(req, res, next)
);

// =============================================================================
// 2. Dedicated Admin Product Routes (Mounted on /api/admin/products)
// =============================================================================
export const productAdminRoutes = Router();

productAdminRoutes.use(authenticate, authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN));

productAdminRoutes.get("/", validate(productQuerySchema), (req, res, next) =>
  productController.adminGetAll(req, res, next)
);

productAdminRoutes.get("/:id", validate(productIdParamSchema), (req, res, next) =>
  productController.getById(req, res, next)
);

productAdminRoutes.post("/", validate(createProductSchema), (req, res, next) =>
  productController.create(req, res, next)
);

productAdminRoutes.put("/:id", validate(productIdParamSchema), validate(updateProductSchema), (req, res, next) =>
  productController.update(req, res, next)
);

productAdminRoutes.patch("/:id", validate(productIdParamSchema), validate(updateProductSchema), (req, res, next) =>
  productController.update(req, res, next)
);

productAdminRoutes.patch(
  "/:id/status",
  validate(productIdParamSchema),
  validate(updateProductStatusSchema),
  (req, res, next) => productController.updateStatus(req, res, next)
);

productAdminRoutes.patch(
  "/:id/featured",
  validate(productIdParamSchema),
  validate(updateProductFeaturedSchema),
  (req, res, next) => productController.updateFeatured(req, res, next)
);

productAdminRoutes.delete("/:id", requireSuperAdmin, validate(productIdParamSchema), (req, res, next) =>
  productController.delete(req, res, next)
);

productAdminRoutes.post("/:id/images", validate(productIdParamSchema), uploadSingle, (req, res, next) =>
  productController.uploadImage(req, res, next)
);

productAdminRoutes.delete("/:id/images/:imageId", validate(productIdParamSchema), (req, res, next) =>
  productController.deleteImage(req, res, next)
);

export default publicRouter;
