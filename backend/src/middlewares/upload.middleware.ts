import multer from "multer";
import path from "path";
import { Request, Response, NextFunction, RequestHandler } from "express";
import { AppError } from "../utils/appError";

const storage = multer.memoryStorage();

/**
 * Strict Allowed MIME Types & Extensions:
 * Only JPEG, PNG, WebP, and AVIF raster formats are permitted.
 * 
 * SECURITY DIRECTIVE:
 * SVG uploads (image/svg+xml) are strictly forbidden to eliminate Stored Cross-Site Scripting (XSS),
 * XML External Entity (XXE) injection, and SSRF attacks.
 * If SVG icons are needed in the UI, they must be served through trusted static repository assets
 * or a dedicated, hardened, isolated SVG sanitizer pipeline. Never allow admin/user SVG uploads.
 */
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".avif"];

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB strict limit
const MIN_DIMENSION = 10;
const MAX_DIMENSION = 8000;

/**
 * Validates filename safety (path traversal, null bytes, permitted extensions)
 */
export function isValidFilename(filename: string): boolean {
  if (!filename || filename.length > 255) return false;
  // Prevent path traversal and null bytes
  if (
    filename.includes("..") ||
    filename.includes("/") ||
    filename.includes("\\") ||
    filename.includes("\0")
  ) {
    return false;
  }
  const ext = path.extname(filename).toLowerCase();
  return ALLOWED_EXTENSIONS.includes(ext);
}

/**
 * Inspects buffer magic bytes (file signature) to ensure true image format
 * Rejects executables, scripts, SVGs, or files disguised with false extensions.
 */
export function verifyMagicBytes(buffer: Buffer, mimetype: string): boolean {
  if (!buffer || buffer.length < 12) return false;

  // 1. Immediately reject Windows PE/DOS executable (.exe, .dll, etc.)
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return false;
  }

  // 2. Immediately reject Linux ELF binary
  if (
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return false;
  }

  // 3. Immediately reject any XML/HTML/SVG or script text disguised as raster images
  const sample = buffer.toString("utf8", 0, Math.min(buffer.length, 512)).toLowerCase();
  if (
    sample.includes("<svg") ||
    sample.includes("<?xml") ||
    sample.includes("<html") ||
    sample.includes("<script") ||
    sample.includes("onload=") ||
    sample.includes("onerror=")
  ) {
    return false;
  }

  // 4. Verify format-specific magic bytes
  switch (mimetype) {
    case "image/jpeg":
      // JPEG starts with FF D8 FF
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

    case "image/png":
      // PNG starts with 89 50 4E 47 0D 0A 1A 0A
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );

    case "image/webp":
      // WebP starts with RIFF at 0-3 and WEBP at 8-11
      return (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
      );

    case "image/avif":
      // AVIF: ISOBMFF container with 'ftyp' at offset 4-7 and brand 'avif'/'avis' or compatible brand
      if (buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp") {
        const majorBrand = buffer.toString("ascii", 8, 12);
        if (majorBrand === "avif" || majorBrand === "avis") {
          return true;
        }
        const boxLength = buffer.readUInt32BE(0);
        const limit = Math.min(buffer.length, Math.max(16, boxLength));
        for (let i = 12; i + 4 <= limit; i += 4) {
          if (buffer.toString("ascii", i, i + 4) === "avif") {
            return true;
          }
        }
      }
      return false;

    default:
      return false;
  }
}

/**
 * Extracts width and height from common image formats
 */
function getImageDimensions(buffer: Buffer, mimetype: string): { width: number; height: number } | null {
  try {
    if (mimetype === "image/png" && buffer.length >= 24) {
      return {
        width: buffer.readUInt32BE(16),
        height: buffer.readUInt32BE(20),
      };
    }

    if (mimetype === "image/jpeg") {
      let offset = 2;
      while (offset < buffer.length) {
        if (buffer[offset] !== 0xff) break;
        const marker = buffer[offset + 1];
        // SOF0, SOF1, SOF2 markers
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return {
            height: buffer.readUInt16BE(offset + 5),
            width: buffer.readUInt16BE(offset + 7),
          };
        }
        offset += 2 + buffer.readUInt16BE(offset + 2);
      }
    }
  } catch {
    // If dimension extraction fails on non-standard formatting, continue
  }
  return null;
}

/**
 * Multer filter for MIME type and filename
 */
const multerFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();

  // Explicitly intercept and reject SVG uploads with clear security explanation
  if (file.mimetype === "image/svg+xml" || ext === ".svg") {
    return cb(
      new AppError(
        "SVG uploads are not permitted for security reasons (XSS risk). Only JPEG, PNG, WebP, and AVIF image files are allowed.",
        400
      )
    );
  }

  if (!ALLOWED_MIME_TYPES.includes(file.mimetype) || !ALLOWED_EXTENSIONS.includes(ext)) {
    return cb(
      new AppError(
        "Invalid file type. Allowed formats are: image/jpeg, image/png, image/webp, image/avif.",
        400
      )
    );
  }

  if (!isValidFilename(file.originalname)) {
    return cb(new AppError("Invalid or unsafe filename detected.", 400));
  }

  cb(null, true);
};

const multerInstance = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 10,
  },
  fileFilter: multerFilter,
});

/**
 * Post-upload validation middleware: verifies buffer magic bytes and image dimensions
 */
export function validateUploadedImages(req: Request, _res: Response, next: NextFunction): void {
  const files: Express.Multer.File[] = [];

  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...(req.files as Express.Multer.File[]));

  for (const file of files) {
    // 1. Verify buffer signatures (magic bytes)
    if (!verifyMagicBytes(file.buffer, file.mimetype)) {
      return next(
        new AppError(
          `File "${file.originalname}" content does not match its declared image format. Magic byte validation failed.`,
          400
        )
      );
    }

    // 2. Verify image dimensions (for supported formats)
    const dimensions = getImageDimensions(file.buffer, file.mimetype);
    if (dimensions) {
      if (
        dimensions.width < MIN_DIMENSION ||
        dimensions.height < MIN_DIMENSION ||
        dimensions.width > MAX_DIMENSION ||
        dimensions.height > MAX_DIMENSION
      ) {
        return next(
          new AppError(
            `Image "${file.originalname}" dimensions (${dimensions.width}x${dimensions.height}) are outside allowed boundaries (${MIN_DIMENSION}x${MIN_DIMENSION} to ${MAX_DIMENSION}x${MAX_DIMENSION}).`,
            400
          )
        );
      }
    }
  }

  next();
}

/**
 * Typed middleware handlers for single and multiple image upload
 */
export const uploadSingle: RequestHandler = (req, res, next) => {
  multerInstance.single("image")(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return next(new AppError("File size exceeds the 5MB maximum limit.", 400));
        }
        return next(new AppError(`Upload error: ${err.message}`, 400));
      }
      return next(err);
    }
    validateUploadedImages(req, res, next);
  });
};

export const uploadMultiple: RequestHandler = (req, res, next) => {
  multerInstance.array("images", 10)(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return next(new AppError("File size exceeds the 5MB maximum limit.", 400));
        }
        return next(new AppError(`Upload error: ${err.message}`, 400));
      }
      return next(err);
    }
    validateUploadedImages(req, res, next);
  });
};
