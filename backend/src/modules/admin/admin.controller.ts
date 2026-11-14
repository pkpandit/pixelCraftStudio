import { Request, Response, NextFunction } from "express";
import { adminService } from "./admin.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateAdminInput,
  UpdateAdminInput,
  ActivityLogQueryParams,
} from "./admin.validation";

export class AdminController {
  /**
   * POST /api/admin/admins
   * Super Admin only: create a new administrator account
   */
  async createAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateAdminInput;
      const created = await adminService.createAdmin(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Administrator account created successfully.",
        data: created,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/users
   */
  async getAllAdmins(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const admins = await adminService.getAllAdmins();

      sendResponse({
        res,
        statusCode: 200,
        message: "Administrators retrieved successfully.",
        data: admins,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/admin/users/:id
   */
  async updateAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateAdminInput;

      const updated = await adminService.updateAdmin(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Administrator updated successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/activity-logs
   */
  async getActivityLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ActivityLogQueryParams;
      const result = await adminService.getActivityLogs(query);

      sendPaginatedResponse({
        res,
        message: "Activity audit logs retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const adminController = new AdminController();
