import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "./appError";

export interface TokenPayload {
  id: string;
  email: string;
  role: string;
  type?: "access" | "refresh";
}

const getRefreshSecret = (): string => {
  return env.JWT_REFRESH_SECRET || `${env.JWT_SECRET}_refresh_secret_key`;
};

/**
 * Generate short-lived Access Token (default: 15m)
 */
export function signAccessToken(payload: Omit<TokenPayload, "type">): string {
  return jwt.sign(
    { ...payload, type: "access" },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
  );
}

/**
 * Generate long-lived Refresh Token (default: 7d)
 */
export function signRefreshToken(payload: Omit<TokenPayload, "type">): string {
  return jwt.sign(
    { ...payload, type: "refresh" },
    getRefreshSecret(),
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as jwt.SignOptions
  );
}

/**
 * Verify Access Token
 */
export function verifyAccessToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Access token expired. Please refresh your session.", 401);
    }
    throw new AppError("Invalid access token. Please authenticate again.", 401);
  }
}

/**
 * Verify Refresh Token
 */
export function verifyRefreshToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, getRefreshSecret()) as TokenPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Refresh token expired. Please log in again.", 401);
    }
    throw new AppError("Invalid refresh token. Please log in again.", 401);
  }
}

export interface OrderTokenPayload {
  orderId: string;
  orderNumber: string;
  email: string;
  scope: "order_access";
}

/**
 * Generate cryptographically signed, short-lived Order Access Token (2 hours)
 * Grants verified, authorized access to order receipt and digital downloads.
 */
export function signOrderAccessToken(payload: Omit<OrderTokenPayload, "scope">): string {
  return jwt.sign(
    { ...payload, scope: "order_access" },
    env.JWT_SECRET,
    { expiresIn: "2h" } // Short-lived 2-hour access token
  );
}

/**
 * Verify Order Access Token
 */
export function verifyOrderAccessToken(token: string): OrderTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as OrderTokenPayload;
    if (decoded.scope !== "order_access") {
      throw new AppError("Invalid order access token scope.", 401);
    }
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Order access link expired. Please verify your email to access your files.", 401);
    }
    throw new AppError("Invalid or expired order access token.", 401);
  }
}

export interface DownloadTokenPayload {
  orderId: string;
  orderNumber: string;
  productId: string;
  email: string;
  scope: "digital_download";
}

/**
 * Generate cryptographically signed, short-lived digital download token (15-minute expiry)
 * Guarantees that raw storage URLs are never exposed and access expires after 15 minutes.
 */
export function signDownloadToken(payload: Omit<DownloadTokenPayload, "scope">): string {
  return jwt.sign(
    { ...payload, scope: "digital_download" },
    env.JWT_SECRET,
    { expiresIn: "15m" } // Strict 15 minutes expiry
  );
}

/**
 * Verify signed digital download token
 */
export function verifyDownloadToken(token: string): DownloadTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as DownloadTokenPayload;
    if (decoded.scope !== "digital_download") {
      throw new AppError("Invalid download token scope.", 401);
    }
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(
        "Download link expired (15-minute limit). Please refresh your order page to obtain a fresh download link.",
        401
      );
    }
    throw new AppError("Invalid or corrupted download token.", 401);
  }
}

// Backwards-compatible aliases
export const signJwtToken = signAccessToken;
export const verifyJwtToken = verifyAccessToken;
