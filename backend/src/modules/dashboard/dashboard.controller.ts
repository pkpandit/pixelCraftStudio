import { Request, Response, NextFunction } from "express";
import { dashboardService } from "./dashboard.service";
import { sendResponse } from "../../utils/apiResponse";

export class DashboardController {
  /**
   * GET /api/dashboard/metrics
   */
  async getMetrics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await dashboardService.getMetrics();

      sendResponse({
        res,
        statusCode: 200,
        message: "Dashboard metrics retrieved successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const dashboardController = new DashboardController();
