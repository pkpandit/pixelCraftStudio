import { Router } from "express";
import { AdminRole } from "@prisma/client";
import { uploadController } from "./upload.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/admin.middleware";
import { uploadSingle, uploadMultiple } from "../../middlewares/upload.middleware";

const router = Router();

// Only authenticated admins can upload assets
router.use(authenticate, authorize(AdminRole.ADMIN, AdminRole.SUPER_ADMIN));

router.post("/single", uploadSingle, (req, res, next) =>
  uploadController.uploadSingle(req, res, next)
);

router.post("/multiple", uploadMultiple, (req, res, next) =>
  uploadController.uploadMultiple(req, res, next)
);

export default router;
