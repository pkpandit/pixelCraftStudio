import { Request, Response, NextFunction } from "express";
import { faqService } from "./faq.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateFaqInput,
  UpdateFaqInput,
  UpdateFaqStatusInput,
  FaqQueryParams,
} from "./faq.validation";

export class FaqController {
  /**
   * Public: GET /api/faqs
   * Returns active FAQs only, with optional category filter and sortOrder
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as FaqQueryParams;
      const result = await faqService.getAll({
        ...query,
        includeInactive: false,
      });

      sendPaginatedResponse({
        res,
        message: "FAQs retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public: GET /api/faqs/:id
   * Returns single active FAQ by ID
   */
  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const faq = await faqService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "FAQ retrieved successfully.",
        data: faq,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: GET /api/admin/faqs
   * Returns all FAQs (including inactive) with filtering, pagination, and sorting
   */
  async adminGetAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as FaqQueryParams;
      const includeInactive =
        query.includeInactive !== undefined ? query.includeInactive : true;

      const result = await faqService.getAll({
        ...query,
        includeInactive,
      });

      sendPaginatedResponse({
        res,
        message: "Admin FAQs retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: GET /api/admin/faqs/:id
   * Returns single FAQ by ID
   */
  async adminGetById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const faq = await faqService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "FAQ retrieved successfully.",
        data: faq,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: POST /api/admin/faqs
   * Creates a new FAQ
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateFaqInput;
      const faq = await faqService.create(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "FAQ created successfully.",
        data: faq,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/faqs/:id
   * Updates an existing FAQ
   */
  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateFaqInput;
      const faq = await faqService.update(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "FAQ updated successfully.",
        data: faq,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: DELETE /api/admin/faqs/:id
   * Deletes an FAQ
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const deleted = await faqService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "FAQ deleted successfully.",
        data: deleted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/faqs/:id/status
   * Updates FAQ active status
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { isActive } = req.body as UpdateFaqStatusInput;
      const faq = await faqService.updateStatus(
        id,
        isActive,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `FAQ status updated to ${isActive ? "active" : "inactive"}.`,
        data: faq,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const faqController = new FaqController();
