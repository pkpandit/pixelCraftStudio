import { Request, Response, NextFunction } from "express";
import { serviceService } from "./service.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateServiceInput,
  UpdateServiceInput,
  UpdateServiceStatusInput,
  ServiceQueryParams,
} from "./service.validation";

export class ServiceController {
  /**
   * Public: GET /api/services
   * Returns active services only, sorted by sortOrder
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as ServiceQueryParams;
      const result = await serviceService.getAll({
        ...query,
        includeInactive: false,
      });

      sendPaginatedResponse({
        res,
        message: "Services retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public: GET /api/services/:slug
   * Returns single active service by slug
   */
  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const slug = String(req.params.slug);
      const service = await serviceService.getBySlug(slug, false);

      sendResponse({
        res,
        statusCode: 200,
        message: "Service retrieved successfully.",
        data: service,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: GET /api/admin/services
   * Returns all services (including inactive) with filtering, pagination, and sorting
   */
  async adminGetAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as ServiceQueryParams;
      const includeInactive =
        query.includeInactive !== undefined ? query.includeInactive : true;

      const result = await serviceService.getAll({
        ...query,
        includeInactive,
      });

      sendPaginatedResponse({
        res,
        message: "Admin services retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: GET /api/admin/services/:id
   * Returns single service by ID
   */
  async adminGetById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const service = await serviceService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Service retrieved successfully.",
        data: service,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: POST /api/admin/services
   * Creates a new service
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateServiceInput;
      const service = await serviceService.create(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Service created successfully.",
        data: service,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/services/:id
   * Updates an existing service
   */
  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateServiceInput;
      const service = await serviceService.update(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Service updated successfully.",
        data: service,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: DELETE /api/admin/services/:id
   * Deletes a service
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const deleted = await serviceService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Service deleted successfully.",
        data: deleted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/services/:id/status
   * Updates service active status
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { isActive } = req.body as UpdateServiceStatusInput;
      const service = await serviceService.updateStatus(
        id,
        isActive,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Service status updated to ${isActive ? "active" : "inactive"}.`,
        data: service,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const serviceController = new ServiceController();
