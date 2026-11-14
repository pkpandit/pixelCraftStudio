import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { adminController } from "./admin.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize, requireSuperAdmin } from "../../middlewares/admin.middleware";
import {
  createAdminSchema,
  updateAdminSchema,
  activityLogQuerySchema,
} from "./admin.validation";

const router = Router();

// Only Super Admins can create additional admin accounts
router.post(
  "/admins",
  authenticate,
  requireSuperAdmin,
  validate(createAdminSchema),
  (req, res, next) => adminController.createAdmin(req, res, next)
);

// Only Super Admins can list and manage team accounts
router.get(
  "/users",
  authenticate,
  requireSuperAdmin,
  (req, res, next) => adminController.getAllAdmins(req, res, next)
);

router.patch(
  "/users/:id",
  authenticate,
  requireSuperAdmin,
  validate(updateAdminSchema),
  (req, res, next) => adminController.updateAdmin(req, res, next)
);

// All Admins can inspect activity logs
router.get(
  "/activity-logs",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  validate(activityLogQuerySchema),
  (req, res, next) => adminController.getActivityLogs(req, res, next)
);

export default router;
