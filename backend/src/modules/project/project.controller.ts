import { Request, Response, NextFunction } from "express";
import { projectService } from "./project.service";
import { sendResponse, sendPaginatedResponse } from "../../utils/apiResponse";
import {
  CreateProjectInput,
  UpdateProjectInput,
  UpdateProjectStatusInput,
  UpdateProjectFeaturedInput,
  ProjectQueryParams,
} from "./project.validation";

export class ProjectController {
  /**
   * Public: GET /api/projects
   * Returns active projects only, with filtering, search, sorting, and pagination
   */
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as ProjectQueryParams;
      // Public view enforces active projects only
      const result = await projectService.getAll({
        ...query,
        includeInactive: false,
      });

      sendPaginatedResponse({
        res,
        message: "Projects retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public: GET /api/projects/:slug
   * Returns single active project by slug
   */
  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const slug = String(req.params.slug);
      const project = await projectService.getBySlug(slug, false);

      sendResponse({
        res,
        statusCode: 200,
        message: "Project retrieved successfully.",
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: GET /api/admin/projects
   * Returns all projects (including inactive) with filtering, pagination, and sorting
   */
  async adminGetAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query || {}) as unknown as ProjectQueryParams;
      // Admin query includes inactive projects by default unless specified
      const includeInactive =
        query.includeInactive !== undefined ? query.includeInactive : true;

      const result = await projectService.getAll({
        ...query,
        includeInactive,
      });

      sendPaginatedResponse({
        res,
        message: "Admin projects retrieved successfully.",
        data: result.items,
        pagination: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: GET /api/admin/projects/:id
   * Returns single project by ID
   */
  async adminGetById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const project = await projectService.getById(id);

      sendResponse({
        res,
        statusCode: 200,
        message: "Project retrieved successfully.",
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: POST /api/admin/projects
   * Creates a new portfolio project
   */
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateProjectInput;
      const project = await projectService.create(
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 201,
        message: "Project created successfully.",
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/projects/:id
   * Updates an existing project
   */
  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const body = req.body as UpdateProjectInput;
      const project = await projectService.update(
        id,
        body,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Project updated successfully.",
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: DELETE /api/admin/projects/:id
   * Deletes a project
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const deleted = await projectService.delete(
        id,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: "Project deleted successfully.",
        data: deleted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/projects/:id/status
   * Updates project active status
   */
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { isActive } = req.body as UpdateProjectStatusInput;
      const project = await projectService.updateStatus(
        id,
        isActive,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Project status updated to ${isActive ? "active" : "inactive"}.`,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: PATCH /api/admin/projects/:id/featured
   * Updates project featured status
   */
  async updateFeatured(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { featured } = req.body as UpdateProjectFeaturedInput;
      const project = await projectService.updateFeatured(
        id,
        featured,
        req.admin?.id,
        req.ip,
        req.headers["user-agent"]
      );

      sendResponse({
        res,
        statusCode: 200,
        message: `Project featured status updated to ${featured}.`,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const projectController = new ProjectController();
