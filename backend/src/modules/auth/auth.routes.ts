import { Router } from "express";
import { authController } from "./auth.controller";
import { validate } from "../../middlewares/validate.middleware";
import { authenticate } from "../../middlewares/auth.middleware";
import { AppError } from "../../utils/appError";
import {
  loginSchema,
  refreshTokenSchema,
  updateProfileSchema,
  changePasswordSchema,
} from "./auth.validation";

import { loginRateLimiter } from "../../middlewares/rateLimit.middleware";

const router = Router();

// =============================================================================
// Public Authentication Endpoints
// =============================================================================

// Public registration is disabled: The primary Super Admin must be provisioned
// exclusively by the seed script (seedAdmin.ts), and additional team admins can be
// created only by an authenticated SUPER_ADMIN via POST /api/admin/admins.
// Any attempt to access /register returns 404 to not reveal whether the endpoint exists.
router.all("/register", (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
});

// Admin login: email + password -> access token + HTTP-only refresh token cookie
router.post("/login", loginRateLimiter, validate(loginSchema), (req, res, next) =>
  authController.login(req, res, next)
);

// Refresh access token using HTTP-only cookie or request body
router.post("/refresh", validate(refreshTokenSchema), (req, res, next) =>
  authController.refresh(req, res, next)
);

// Logout: clears HTTP-only refresh token cookie
router.post("/logout", (req, res, next) =>
  authController.logout(req, res, next)
);

// =============================================================================
// Protected Administrator Endpoints
// =============================================================================

// Get authenticated admin profile
router.get("/me", authenticate, (req, res, next) =>
  authController.getMe(req, res, next)
);

// Update admin profile details (name, avatarUrl)
router.patch(
  "/profile",
  authenticate,
  validate(updateProfileSchema),
  (req, res, next) => authController.updateProfile(req, res, next)
);
router.put(
  "/profile",
  authenticate,
  validate(updateProfileSchema),
  (req, res, next) => authController.updateProfile(req, res, next)
);

// Change password
router.patch(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  (req, res, next) => authController.changePassword(req, res, next)
);
router.put(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  (req, res, next) => authController.changePassword(req, res, next)
);

export default router;
