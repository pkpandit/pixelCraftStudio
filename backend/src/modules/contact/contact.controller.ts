import { Request, Response, NextFunction } from "express";
import { contactService } from "./contact.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateContactInput,
  UpdateContactStatusInput,
  ContactQueryParams,
} from "./contact.validation";

export class ContactController {
  /**
   * POST /api/contact (Public inquiry form)
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateContactInput;
      const message = await contactService.create(body);

      sendResponse({
        res,
        statusCode: 201,
        message: "Your message has been received! We will get back to you shortly.",
        data: message,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/contact (Admin list)
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ContactQueryParams;
      const result = await contactService.getAll(query);

      sendPaginatedResponse({
        res,
        message: "Contact messages retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/contact/:id (Admin get single & mark read)
   */
  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const message = await contactService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Message retrieved successfully.",
        data: message,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/contact/:id/status (Admin change status)
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { status } = req.body as UpdateContactStatusInput;
      const updated = await contactService.updateStatus(
        id,
        status,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Message status updated to ${status}.`,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/contact/:id (Admin delete)
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await contactService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Message deleted successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
}

export const contactController = new ContactController();
