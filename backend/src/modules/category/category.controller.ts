import { Request, Response, NextFunction } from "express";
import { categoryService } from "./category.service";
import { sendResponse } from "../../utils/apiResponse";
import { CreateCategoryInput, UpdateCategoryInput } from "./category.validation";

export class CategoryController {
  /**
   * GET /api/categories
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const isAdmin =
        Boolean((req as any).admin || (req as any).user) &&
        ["ADMIN", "SUPER_ADMIN"].includes(((req as any).admin || (req as any).user)?.role);
      const includeInactive = isAdmin && req.query.includeInactive === "true";
      const categories = await categoryService.getAll(includeInactive);

      sendResponse({
        res,
        statusCode: 200,
        message: "Categories retrieved successfully.",
        data: categories,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/categories/:slug
   */
  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const slug = String(req.params.slug);
      const isAdmin =
        Boolean((req as any).admin || (req as any).user) &&
        ["ADMIN", "SUPER_ADMIN"].includes(((req as any).admin || (req as any).user)?.role);
      const includeInactive = isAdmin && req.query.includeInactive === "true";
      const category = await categoryService.getBySlug(slug, includeInactive);

      sendResponse({
        res,
        statusCode: 200,
        message: "Category details retrieved successfully.",
        data: category,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/categories/id/:id
   */
  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const category = await categoryService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Category retrieved successfully.",
        data: category,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/categories
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateCategoryInput;
      const category = await categoryService.create(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Category created successfully.",
        data: category,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/categories/:id
   */
  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateCategoryInput;
      const category = await categoryService.update(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Category updated successfully.",
        data: category,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/categories/:id
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await categoryService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Category deleted successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
  /**
   * GET /api/admin/categories
   */
  async adminGetAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const includeInactive = req.query.includeInactive !== "false";
      const categories = await categoryService.getAll(includeInactive);

      sendResponse({
        res,
        statusCode: 200,
        message: "Admin categories retrieved successfully.",
        data: categories,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/categories/:id/status
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { isActive } = req.body as { isActive: boolean };
      const category = await categoryService.updateStatus(
        id,
        isActive,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Category status updated to ${isActive ? "active" : "inactive"}.`,
        data: category,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const categoryController = new CategoryController();
