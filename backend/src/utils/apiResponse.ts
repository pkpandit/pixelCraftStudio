import { Response } from "express";
import { PaginationMeta } from "./pagination";

export interface ApiResponseOptions<T> {
  res: Response;
  statusCode?: number;
  message?: string;
  data?: T;
  meta?: Record<string, unknown>;
}

export interface PaginatedResponseOptions<T> {
  res: Response;
  statusCode?: number;
  message?: string;
  data: T[];
  pagination: PaginationMeta;
}

export function sendResponse<T>({
  res,
  statusCode = 200,
  message = "Operation successful",
  data,
  meta,
}: ApiResponseOptions<T>): Response {
  return res.status(statusCode).json({
    success: true,
    statusCode,
    message,
    data: data !== undefined ? data : null,
    ...(meta ? { meta } : {}),
  });
}

export function sendPaginatedResponse<T>({
  res,
  statusCode = 200,
  message = "Operation successful",
  data,
  pagination,
}: PaginatedResponseOptions<T>): Response {
  return res.status(statusCode).json({
    success: true,
    statusCode,
    message,
    data,
    meta: {
      pagination,
    },
  });
}
