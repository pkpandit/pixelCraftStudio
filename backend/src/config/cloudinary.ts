import { v2 as cloudinary, UploadApiResponse } from "cloudinary";
import { env } from "./env";
import { AppError } from "../utils/appError";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET || process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Upload an image buffer directly to Cloudinary
 */
export async function uploadToCloudinary(
  fileBuffer: Buffer,
  folder: string = "pixelcraftstudio/products"
): Promise<{ url: string; publicId: string }> {
  return new Promise((resolve, reject) => {
    // If Cloudinary credentials are not configured or placeholder values are present, return mock fallback
    const isConfigured =
      env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_CLOUD_NAME !== "your_cloud_name" &&
      !env.CLOUDINARY_CLOUD_NAME.includes("placeholder") &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_KEY !== "your_api_key" &&
      !env.CLOUDINARY_API_KEY.includes("placeholder");

    if (!isConfigured) {
      return resolve({
        url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
        publicId: `mock_${Date.now()}`,
      });
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [
          { quality: "auto:good" },
          { fetch_format: "auto" },
        ],
      },
      (error, result: UploadApiResponse | undefined) => {
        if (error || !result) {
          return reject(
            new AppError(`Cloudinary upload failed: ${error?.message || "Unknown error"}`, 502)
          );
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    uploadStream.end(fileBuffer);
  });
}

/**
 * Delete an image asset from Cloudinary by public ID
 */
export async function deleteFromCloudinary(publicId: string): Promise<void> {
  if (!env.CLOUDINARY_CLOUD_NAME || !publicId || publicId.startsWith("mock_")) {
    return;
  }

  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error("[Cloudinary] Delete failed for publicId:", publicId, error);
  }
}

export { cloudinary };
