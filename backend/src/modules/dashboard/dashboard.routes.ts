import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { dashboardController } from "./dashboard.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";

const router = Router();

router.get(
  "/metrics",
  authenticate,
  authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN),
  (req, res, next) => dashboardController.getMetrics(req, res, next)
);

export default router;
