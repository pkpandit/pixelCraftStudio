export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Extracts and sanitizes page, limit, and skip parameters from request query
 */
export function getPaginationParams(
  query: { page?: unknown; limit?: unknown },
  defaultLimit: number = 12,
  maxLimit: number = 100
): PaginationParams {
  const pageNumber = Math.max(1, parseInt(String(query.page), 10) || 1);
  const rawLimit = parseInt(String(query.limit), 10) || defaultLimit;
  const limitNumber = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (pageNumber - 1) * limitNumber;

  return {
    page: pageNumber,
    limit: limitNumber,
    skip,
  };
}

/**
 * Formats standardized pagination metadata for API responses
 */
export function getPaginationMeta(
  total: number,
  page: number,
  limit: number
): PaginationMeta {
  const totalPages = Math.ceil(total / limit) || 1;
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
