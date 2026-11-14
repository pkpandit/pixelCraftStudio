import { Request, Response, NextFunction } from "express";
import { orderService } from "./order.service";
import { prisma } from "../../config/prisma";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateOrderInput,
  OrderQueryParams,
  UpdateOrderStatusInput,
  VerifyOrderEmailInput,
  LookupOrderInput,
} from "./order.validation";

export class OrderController {
  /**
   * POST /api/orders (Public checkout)
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateOrderInput;
      const order = await orderService.create(
        body,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Order placed successfully.",
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/orders (Admin list)
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as OrderQueryParams;
      const result = await orderService.getAll(query);

      sendPaginatedResponse({
        res,
        message: "Orders retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/orders/:id (Admin get single)
   */
  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const order = await orderService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Order details retrieved successfully.",
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/orders/track/:orderNumber (Authorized tracking)
   * Requires a cryptographically valid signed orderAccessToken (or admin session).
   * Email alone is never accepted to authorize order access.
   */
  async getByOrderNumber(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const orderNumber = String(req.params.orderNumber);

      const token =
        (req.query.token as string) ||
        (req.headers["x-order-token"] as string) ||
        (req.headers.authorization?.startsWith("Bearer ")
          ? req.headers.authorization.substring(7)
          : undefined);

      const adminRole = req.admin?.role;

      const order = await orderService.getByOrderNumber(orderNumber, {
        token,
        adminRole,
      });

      sendResponse({
        res,
        statusCode: 200,
        message: "Order verified and retrieved successfully.",
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/orders/track/:orderNumber/verify (Email verification)
   * Verifies that the email matches the order and issues a short-lived signed orderAccessToken
   */
  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const orderNumber = String(req.params.orderNumber);
      const { email } = req.body as VerifyOrderEmailInput;

      const order = await orderService.verifyOrderAccess(orderNumber, email);

      sendResponse({
        res,
        statusCode: 200,
        message: "Email verified successfully.",
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/orders/track/lookup (Requires both orderNumber and customer email)
   * Verifies ownership and issues a short-lived signed orderAccessToken
   */
  async lookupOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { orderNumber, email } = req.body as LookupOrderInput;

      const order = await orderService.verifyOrderAccess(orderNumber, email);

      sendResponse({
        res,
        statusCode: 200,
        message: "Order verified and retrieved successfully.",
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/orders/:id/status (Admin status update)
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { status, paymentReference } = req.body as UpdateOrderStatusInput;

      const updated = await orderService.updateStatus(
        id,
        status,
        paymentReference,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Order status updated to ${status}.`,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/orders/download?token=... (Secure 15-minute time-limited download endpoint)
   */
  async downloadProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token =
        (req.query.token as string) ||
        (req.headers["x-download-token"] as string);

      const result = await orderService.processDownload(
        token,
        req.ip,
        req.headers["user-agent"]
      );

      // Set download headers and redirect to secure storage URL
      res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
      res.redirect(302, result.downloadUrl);
    } catch (error: any) {
      try {
        await prisma.activityLog.create({
          data: {
            action: "ORDER_DIGITAL_DOWNLOAD_FAILED",
            entityType: "Order",
            description: `Unauthorized or invalid download attempt: ${error.message || "Failed"}`,
            ipAddress: req.ip || null,
            userAgent: (req.headers["user-agent"] || "").substring(0, 255),
          },
        });
      } catch {}
      next(error);
    }
  }

  /**
   * POST /api/orders/:orderNumber/checkout-session (Stripe Hosted Checkout)
   */
  async createCheckoutSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const orderNumber = String(req.params.orderNumber);
      const { cancelUrl, successUrl } = req.body || {};

      const result = await orderService.createCheckoutSession(
        orderNumber,
        cancelUrl,
        successUrl
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Stripe checkout session initialized successfully.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const orderController = new OrderController();
