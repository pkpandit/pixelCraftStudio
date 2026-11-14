import { Request, Response, NextFunction } from "express";
import { testimonialService } from "./testimonial.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import { AppError } from "../../utils/appError";
import {
  CreateTestimonialInput,
  AdminCreateTestimonialInput,
  UpdateTestimonialInput,
  TestimonialQueryParams,
} from "./testimonial.validation";

export class TestimonialController {
  /**
   * GET /api/testimonials (Public: approved only)
   */
  async getApproved(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as TestimonialQueryParams;
      const result = await testimonialService.getAll(query, true);

      sendPaginatedResponse({
        res,
        message: "Approved testimonials retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/testimonials/admin (Admin: all testimonials)
   */
  async getAllForAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as TestimonialQueryParams;
      const result = await testimonialService.getAll(query, false);

      sendPaginatedResponse({
        res,
        message: "All testimonials retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/testimonials (Public: submit review with spam & honeypot protection)
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateTestimonialInput;

      // Anti-spam Honeypot Check: reject if honeypot trap field is filled
      if (body.honeypot && body.honeypot.trim() !== "") {
        throw new AppError("Spam bot activity detected. Submission rejected.", 400);
      }

      const testimonial = await testimonialService.create(body);

      sendResponse({
        res,
        statusCode: 201,
        message: "Thank you! Your testimonial has been submitted and is pending review.",
        data: testimonial,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/testimonials/admin (Admin: directly create testimonial)
   */
  async createByAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as AdminCreateTestimonialInput;
      const testimonial = await testimonialService.createByAdmin(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Testimonial created successfully.",
        data: testimonial,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/testimonials/:id (Admin: approve / update)
   */
  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateTestimonialInput;
      const updated = await testimonialService.update(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Testimonial updated successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/admin/testimonials/:id/approve (Admin: approve)
   */
  async approve(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const updated = await testimonialService.approve(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Testimonial approved successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/admin/testimonials/:id/reject (Admin: reject)
   */
  async reject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const updated = await testimonialService.reject(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Testimonial rejected successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/testimonials/:id (Admin: delete)
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await testimonialService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Testimonial deleted successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
}

export const testimonialController = new TestimonialController();
