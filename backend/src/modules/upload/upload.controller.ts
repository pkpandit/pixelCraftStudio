import { Request, Response, NextFunction } from "express";
import { uploadToCloudinary } from "../../config/cloudinary";
import { sendResponse } from "../../utils/apiResponse";
import { AppError } from "../../utils/appError";

export class UploadController {
  /**
   * POST /api/upload/single
   */
  async uploadSingle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file) {
        throw new AppError("No file uploaded. Please provide an image file.", 400);
      }

      const folder = (req.body.folder as string) || "pixelcraftstudio/media";
      const result = await uploadToCloudinary(req.file.buffer, folder);

      sendResponse({
        res,
        statusCode: 201,
        message: "File uploaded successfully.",
        data: {
          url: result.url,
          publicId: result.publicId,
          filename: req.file.originalname,
          size: req.file.size,
          mimetype: req.file.mimetype,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/upload/multiple
   */
  async uploadMultiple(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        throw new AppError("No files uploaded. Please provide at least one image file.", 400);
      }

      const folder = (req.body.folder as string) || "pixelcraftstudio/media";
      const uploadPromises = files.map(async (file) => {
        const result = await uploadToCloudinary(file.buffer, folder);
        return {
          url: result.url,
          publicId: result.publicId,
          filename: file.originalname,
          size: file.size,
          mimetype: file.mimetype,
        };
      });

      const uploadedFiles = await Promise.all(uploadPromises);

      sendResponse({
        res,
        statusCode: 201,
        message: `${uploadedFiles.length} files uploaded successfully.`,
        data: uploadedFiles,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const uploadController = new UploadController();
