import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { customerController } from "./customer.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import { customerQuerySchema } from "./customer.validation";

const router = Router();

// Protected Admin routes
router.use(authenticate, authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN));

router.get("/", validate(customerQuerySchema), (req, res, next) =>
  customerController.getAll(req, res, next)
);

router.get("/:id", (req, res, next) =>
  customerController.getById(req, res, next)
);

export default router;
