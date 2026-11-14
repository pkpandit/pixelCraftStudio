import { Request, Response, NextFunction } from "express";
import { customerService } from "./customer.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import { CustomerQueryParams } from "./customer.validation";

export class CustomerController {
  /**
   * GET /api/customers
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as CustomerQueryParams;
      const result = await customerService.getAll(query);

      sendPaginatedResponse({
        res,
        message: "Customers retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/customers/:id
   */
  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const customer = await customerService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Customer retrieved successfully.",
        data: customer,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const customerController = new CustomerController();
