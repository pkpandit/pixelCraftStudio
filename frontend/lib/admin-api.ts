/**
 * PixelCraftStudio Admin API Client
 * Connects to the Express & Prisma backend for all admin operations
 */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN";
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
}

export interface DashboardMetrics {
  overview: {
    totalProducts: number;
    totalCategories: number;
    totalOrders: number;
    pendingOrders: number;
    paidOrdersCount: number;
    totalRevenue: string | number;
    totalCustomers: number;
    unreadMessages: number;
    pendingReviews: number;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    totalAmount: string | number;
    currency: string;
    status: string;
    createdAt: string;
    customer: { name: string; email: string };
    items: Array<{ product: { title: string; slug: string } }>;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    description: string;
    createdAt: string;
    admin?: { name: string; email: string; role: string } | null;
  }>;
}

export interface AdminProduct {
  id: string;
  title: string;
  slug: string;
  shortDescription?: string | null;
  description: string;
  productType: string;
  price: string | number;
  salePrice?: string | number | null;
  currency: string;
  thumbnailUrl: string;
  demoUrl?: string | null;
  downloadUrl?: string | null;
  targetCustomer?: string | null;
  mainBenefit?: string | null;
  tagline?: string | null;
  badge?: string | null;
  rating?: number;
  reviewsCount?: number;
  salesCount?: number;
  features: string[];
  technologies: string[];
  included?: string[];
  notIncluded?: string[];
  isFeatured: boolean;
  isActive: boolean;
  stockStatus: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  createdAt: string;
  category: { id: string; name: string; slug: string };
  images?: Array<{ id: string; imageUrl: string; altText?: string | null; sortOrder: number }>;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    products: number;
  };
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "CANCELLED";
  totalAmount: string | number;
  currency: string;
  paymentProvider?: string | null;
  paymentReference?: string | null;
  createdAt: string;
  customer: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
  };
  items: Array<{
    id: string;
    quantity: number;
    unitPrice: string | number;
    totalPrice: string | number;
    product: {
      id: string;
      title: string;
      slug: string;
      thumbnailUrl: string;
    };
  }>;
}

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  message: string;
  status: "NEW" | "READ" | "REPLIED" | "ARCHIVED";
  createdAt: string;
}

export interface AdminTestimonial {
  id: string;
  customerName: string;
  customerEmail?: string | null;
  avatarUrl?: string | null;
  rating: number;
  message: string;
  isApproved: boolean;
  status?: "APPROVED" | "PENDING" | "REJECTED";
  productId?: string | null;
  product?: { id: string; title: string; slug: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTestimonialPayload {
  customerName: string;
  customerEmail?: string;
  avatarUrl?: string;
  rating: number;
  message: string;
  productId?: string;
  isApproved?: boolean;
}

export interface AdminService {
  id: string;
  slug: string;
  title: string;
  iconName: string;
  shortDesc: string;
  description: string;
  ctaText: string;
  ctaHref: string;
  deliverables: string[];
  timeline: string;
  popular: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateServicePayload {
  title: string;
  slug?: string;
  iconName: string;
  shortDesc: string;
  description: string;
  ctaText: string;
  ctaHref: string;
  deliverables: string[];
  timeline: string;
  popular?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

export interface AdminProject {
  id: string;
  slug: string;
  title: string;
  client: string;
  category: string;
  year: string;
  image: string;
  summary: string;
  challenge: string;
  solution: string;
  results: string[];
  techStack: string[];
  liveUrl?: string | null;
  githubUrl?: string | null;
  featured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectPayload {
  title: string;
  slug?: string;
  client: string;
  category: string;
  year: string;
  image: string;
  summary: string;
  challenge: string;
  solution: string;
  results: string[];
  techStack: string[];
  liveUrl?: string;
  githubUrl?: string;
  featured?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

/**
 * Helper to get stored auth token
 */
export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("pcs_admin_token");
}

/**
 * Helper to make authenticated requests with Bearer token and credentials
 */
async function adminFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ success: boolean; data: T; message?: string }> {
  const token = getStoredToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: "include", // Enables HTTP-only cookies exchange
  });

  const json = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(json.message || `Request failed with status ${response.status}`);
  }

  return json;
}

// =============================================================================
// Authentication Endpoints
// =============================================================================

export async function adminLogin(email: string, password: string) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message || "Failed to authenticate.");
  }

  if (typeof window !== "undefined" && json.data?.accessToken) {
    localStorage.setItem("pcs_admin_token", json.data.accessToken);
    localStorage.setItem("pcs_admin_user", JSON.stringify(json.data.admin));
  }

  return json.data as { admin: AdminUser; accessToken: string };
}

export async function adminLogout(): Promise<void> {
  try {
    await adminFetch("/auth/logout", { method: "POST" });
  } catch {
    // Ignore logout errors
  } finally {
    if (typeof window !== "undefined") {
      localStorage.removeItem("pcs_admin_token");
      localStorage.removeItem("pcs_admin_user");
    }
  }
}

export async function getAdminProfile(): Promise<AdminUser> {
  const res = await adminFetch<{ admin: AdminUser }>("/auth/me");
  return res.data.admin;
}

// =============================================================================
// Dashboard & Analytics
// =============================================================================

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const res = await adminFetch<DashboardMetrics>("/dashboard/metrics");
  return res.data;
}

// =============================================================================
// Product Management
// =============================================================================

export interface CreateProductPayload {
  title: string;
  slug?: string;
  shortDescription?: string;
  description: string;
  category?: string;
  categoryId?: string;
  productType: string;
  price: number;
  salePrice?: number | null;
  currency?: string;
  thumbnailUrl?: string;
  demoUrl?: string;
  downloadUrl?: string;
  targetCustomer?: string;
  mainBenefit?: string;
  tagline?: string;
  badge?: string;
  rating?: number;
  reviewsCount?: number;
  salesCount?: number;
  features?: string[];
  technologies?: string[];
  included?: string[];
  notIncluded?: string[];
  isFeatured?: boolean;
  isActive?: boolean;
  stockStatus?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const res = await adminFetch<AdminProduct[]>("/admin/products?limit=100&includeInactive=true");
  return res.data || [];
}

export async function createAdminProduct(payload: CreateProductPayload): Promise<AdminProduct> {
  const res = await adminFetch<AdminProduct>("/admin/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminProduct(
  id: string,
  payload: Partial<CreateProductPayload>
): Promise<AdminProduct> {
  const res = await adminFetch<AdminProduct>(`/admin/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function toggleAdminProductStatus(
  id: string,
  isActive: boolean
): Promise<AdminProduct> {
  const res = await adminFetch<AdminProduct>(`/admin/products/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
  return res.data;
}

export async function toggleAdminProductFeatured(
  id: string,
  isFeatured: boolean
): Promise<AdminProduct> {
  const res = await adminFetch<AdminProduct>(`/admin/products/${id}/featured`, {
    method: "PATCH",
    body: JSON.stringify({ isFeatured }),
  });
  return res.data;
}

export async function deleteAdminProduct(id: string): Promise<void> {
  await adminFetch(`/admin/products/${id}`, { method: "DELETE" });
}

// =============================================================================
// Category Management
// =============================================================================

export interface CreateCategoryPayload {
  name: string;
  slug?: string;
  description?: string;
  isActive?: boolean;
}

export async function getAdminCategories(): Promise<AdminCategory[]> {
  const res = await adminFetch<AdminCategory[]>("/admin/categories?includeInactive=true");
  return res.data || [];
}

export async function createAdminCategory(payload: CreateCategoryPayload): Promise<AdminCategory> {
  const res = await adminFetch<AdminCategory>("/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminCategory(
  id: string,
  payload: Partial<CreateCategoryPayload>
): Promise<AdminCategory> {
  const res = await adminFetch<AdminCategory>(`/admin/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function toggleAdminCategoryStatus(
  id: string,
  isActive: boolean
): Promise<AdminCategory> {
  const res = await adminFetch<AdminCategory>(`/admin/categories/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
  return res.data;
}

export async function deleteAdminCategory(id: string): Promise<void> {
  await adminFetch(`/admin/categories/${id}`, { method: "DELETE" });
}

// =============================================================================
// File & Image Upload
// =============================================================================

export async function uploadAdminFile(
  file: File,
  folder: string = "pixelcraftstudio/products"
): Promise<{ url: string; publicId: string; filename: string }> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/upload/single`, {
    method: "POST",
    headers,
    body: formData,
    credentials: "include",
  });

  const json = await response.json();
  if (!response.ok) {
    throw new Error(json.message || `Upload failed with status ${response.status}`);
  }

  return json.data;
}

export async function uploadAdminProductGalleryImage(
  productId: string,
  file: File,
  altText?: string
): Promise<{ image: { id: string; imageUrl: string; altText?: string; sortOrder: number } }> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append("image", file);
  if (altText) formData.append("altText", altText);

  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/admin/products/${productId}/images`, {
    method: "POST",
    headers,
    body: formData,
    credentials: "include",
  });

  const json = await response.json();
  if (!response.ok) {
    throw new Error(json.message || `Gallery upload failed: ${response.status}`);
  }

  return json.data;
}

export async function deleteAdminProductGalleryImage(
  productId: string,
  imageId: string
): Promise<void> {
  await adminFetch(`/admin/products/${productId}/images/${imageId}`, {
    method: "DELETE",
  });
}

// =============================================================================
// Order Management
// =============================================================================

export async function getAdminOrders(): Promise<AdminOrder[]> {
  const res = await adminFetch<AdminOrder[]>("/orders?limit=50");
  return res.data;
}

export async function updateAdminOrderStatus(
  orderId: string,
  status: string
): Promise<AdminOrder> {
  const res = await adminFetch<AdminOrder>(`/orders/${orderId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return res.data;
}

// =============================================================================
// Inquiries & Messages
// =============================================================================

export async function getAdminMessages(status?: string): Promise<AdminContactMessage[]> {
  const query = status && status !== "ALL" ? `?status=${status}&limit=100` : "?limit=100";
  const res = await adminFetch<AdminContactMessage[]>(`/admin/messages${query}`);
  return res.data || [];
}

export async function updateMessageStatus(
  id: string,
  status: "NEW" | "READ" | "REPLIED" | "ARCHIVED"
): Promise<AdminContactMessage> {
  const res = await adminFetch<AdminContactMessage>(`/admin/messages/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return res.data;
}

export async function deleteAdminMessage(id: string): Promise<void> {
  await adminFetch(`/admin/messages/${id}`, { method: "DELETE" });
}

// =============================================================================
// Testimonial Management
// =============================================================================

export async function getAdminTestimonials(isApproved?: boolean): Promise<AdminTestimonial[]> {
  const query = isApproved !== undefined ? `?isApproved=${isApproved}&limit=100` : "?limit=100";
  const res = await adminFetch<AdminTestimonial[]>(`/admin/testimonials${query}`);
  return res.data || [];
}

export async function approveAdminTestimonial(id: string): Promise<AdminTestimonial> {
  const res = await adminFetch<AdminTestimonial>(`/admin/testimonials/${id}/approve`, {
    method: "PATCH",
  });
  return res.data;
}

export async function rejectAdminTestimonial(id: string): Promise<AdminTestimonial> {
  const res = await adminFetch<AdminTestimonial>(`/admin/testimonials/${id}/reject`, {
    method: "PATCH",
  });
  return res.data;
}

export async function updateAdminTestimonial(
  id: string,
  payload: { rating?: number; message?: string; customerName?: string; isApproved?: boolean }
): Promise<AdminTestimonial> {
  const res = await adminFetch<AdminTestimonial>(`/admin/testimonials/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteAdminTestimonial(id: string): Promise<void> {
  await adminFetch(`/admin/testimonials/${id}`, { method: "DELETE" });
}

export async function createAdminTestimonial(
  payload: CreateTestimonialPayload
): Promise<AdminTestimonial> {
  const res = await adminFetch<AdminTestimonial>("/admin/testimonials", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

// =============================================================================
// Service Management
// =============================================================================

export async function getAdminServices(): Promise<AdminService[]> {
  const res = await adminFetch<AdminService[]>("/admin/services?limit=100");
  return res.data || [];
}

export async function createAdminService(payload: CreateServicePayload): Promise<AdminService> {
  const res = await adminFetch<AdminService>("/admin/services", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminService(
  id: string,
  payload: Partial<CreateServicePayload>
): Promise<AdminService> {
  const res = await adminFetch<AdminService>(`/admin/services/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminServiceStatus(id: string, isActive: boolean): Promise<AdminService> {
  const res = await adminFetch<AdminService>(`/admin/services/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
  return res.data;
}

export async function deleteAdminService(id: string): Promise<void> {
  await adminFetch(`/admin/services/${id}`, { method: "DELETE" });
}

// =============================================================================
// Project Management
// =============================================================================

export async function getAdminProjects(): Promise<AdminProject[]> {
  const res = await adminFetch<AdminProject[]>("/admin/projects?limit=100");
  return res.data || [];
}

export async function createAdminProject(payload: CreateProjectPayload): Promise<AdminProject> {
  const res = await adminFetch<AdminProject>("/admin/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminProject(
  id: string,
  payload: Partial<CreateProjectPayload>
): Promise<AdminProject> {
  const res = await adminFetch<AdminProject>(`/admin/projects/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminProjectStatus(id: string, isActive: boolean): Promise<AdminProject> {
  const res = await adminFetch<AdminProject>(`/admin/projects/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
  return res.data;
}

export async function updateAdminProjectFeatured(id: string, featured: boolean): Promise<AdminProject> {
  const res = await adminFetch<AdminProject>(`/admin/projects/${id}/featured`, {
    method: "PATCH",
    body: JSON.stringify({ featured }),
  });
  return res.data;
}

export async function deleteAdminProject(id: string): Promise<void> {
  await adminFetch(`/admin/projects/${id}`, { method: "DELETE" });
}
