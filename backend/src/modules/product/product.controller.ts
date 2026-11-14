import { Request, Response, NextFunction } from "express";
import { productService } from "./product.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateProductInput,
  UpdateProductInput,
  UpdateProductStatusInput,
  UpdateProductFeaturedInput,
  ProductQueryParams,
} from "./product.validation";
import { uploadToCloudinary } from "../../config/cloudinary";
import { AppError } from "../../utils/appError";

export class ProductController {
  /**
   * GET /api/products (Public)
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as ProductQueryParams;
      const result = await productService.getAll({
        ...query,
        includeInactive: false,
      });

      sendPaginatedResponse({
        res,
        message: "Products retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/products (Admin)
   */
  async adminGetAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as ProductQueryParams;
      const includeInactive =
        query.includeInactive !== undefined ? query.includeInactive : true;

      const result = await productService.getAll({
        ...query,
        includeInactive,
      });

      sendPaginatedResponse({
        res,
        message: "Admin products retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/products/:slug
   */
  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const slug = String(req.params.slug);
      const isAdmin =
        Boolean((req as any).admin || (req as any).user) &&
        ["ADMIN", "SUPER_ADMIN"].includes(((req as any).admin || (req as any).user)?.role);
      const includeInactive = isAdmin && req.query.includeInactive === "true";
      const product = await productService.getBySlug(slug, includeInactive);

      sendResponse({
        res,
        statusCode: 200,
        message: "Product retrieved successfully.",
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/products/id/:id
   */
  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const isAdmin =
        Boolean((req as any).admin || (req as any).user) &&
        ["ADMIN", "SUPER_ADMIN"].includes(((req as any).admin || (req as any).user)?.role);
      const product = await productService.getById(id, isAdmin);

      sendResponse({
        res,
        statusCode: 200,
        message: "Product retrieved successfully.",
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/products
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateProductInput;
      const product = await productService.create(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Product created successfully.",
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT/PATCH /api/products/:id
   */
  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateProductInput;
      const product = await productService.update(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Product updated successfully.",
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/products/:id/status
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { isActive } = req.body as UpdateProductStatusInput;
      const product = await productService.updateStatus(
        id,
        isActive,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Product status updated to ${isActive ? "active" : "inactive"}.`,
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/products/:id/featured
   */
  async updateFeatured(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { isFeatured } = req.body as UpdateProductFeaturedInput;
      const product = await productService.updateFeatured(
        id,
        isFeatured,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Product featured status updated to ${isFeatured}.`,
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/products/:id
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      await productService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Product deleted successfully.",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/products/:id/images
   */
  async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      if (!req.file) {
        throw new AppError("Please provide an image file to upload.", 400);
      }

      const uploaded = await uploadToCloudinary(req.file.buffer, "pixelcraftstudio/products");

      const images = await productService.addImages(id, [
        {
          imageUrl: uploaded.url,
          altText: req.body.altText || req.file.originalname,
          sortOrder: req.body.sortOrder ? parseInt(req.body.sortOrder, 10) : 0,
        },
      ]);

      sendResponse({
        res,
        statusCode: 201,
        message: "Image uploaded and attached successfully.",
        data: {
          image: images[0],
          cloudinary: uploaded,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/products/:id/images/:imageId
   */
  async deleteImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const imageId = String(req.params.imageId);
      await productService.deleteImage(id, imageId);

      sendResponse({
        res,
        statusCode: 200,
        message: "Product image removed successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
}

export const productController = new ProductController();
