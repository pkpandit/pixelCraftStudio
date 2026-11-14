/**
 * REST API Client for PixelCraftStudio Frontend
 * Communicates with the Express/Node.js backend at NEXT_PUBLIC_API_URL.
 * All data is fetched authoritatively from the PostgreSQL database.
 */

import type {
  DigitalProduct,
  Service,
  Project,
  Testimonial,
  FAQItem,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    hasNextPage?: boolean;
    hasPrevPage?: boolean;
  };
}

export interface InquiryPayload {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  service?: string;
  budget?: string;
  message: string;
  honeypot?: string;
}

/**
 * Diagnostic logger for API failures
 */
function logApiFailure(endpoint: string, error: unknown, context?: string) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    `❌ [API Failure] ${endpoint}${context ? ` (${context})` : ""}: ${message}`
  );
}

// =============================================================================
// Products API
// =============================================================================

/**
 * Fetch active products from REST API
 * In production: Returns real DB data or [] (empty state).
 * In development: Falls back to static mock data if API is unreachable.
 */
export async function fetchProducts(params?: {
  category?: string;
  search?: string;
  sort?: string;
  featured?: boolean;
}): Promise<DigitalProduct[]> {
  const url = new URL(`${API_BASE_URL}/products`);
  if (params?.category && params.category !== "All") {
    url.searchParams.set("category", params.category);
  }
  if (params?.search) {
    url.searchParams.set("search", params.search);
  }
  if (params?.sort) {
    url.searchParams.set("sort", params.sort);
  }
  if (params?.featured !== undefined) {
    url.searchParams.set("featured", String(params.featured));
  }

  try {
    const response = await fetch(url.toString(), {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      logApiFailure(url.toString(), `HTTP ${response.status} ${response.statusText}`);
      return [];
    }

    const json: ApiResponse<RawBackendProduct[]> = await response.json();
    const items = Array.isArray(json.data) ? json.data : [];
    return items.map(mapBackendProductToDigitalProduct);
  } catch (err) {
    logApiFailure(url.toString(), err, "Connection Refused / Network Error");
    return [];
  }
}

/**
 * Fetch a single product by slug from REST API
 */
export async function fetchProductBySlug(slug: string): Promise<DigitalProduct | null> {
  const endpoint = `${API_BASE_URL}/products/${slug}`;

  try {
    const response = await fetch(endpoint, {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      if (response.status !== 404) {
        logApiFailure(endpoint, `HTTP ${response.status} ${response.statusText}`);
      }
      return null;
    }

    const json: ApiResponse<RawBackendProduct> = await response.json();
    return json.data ? mapBackendProductToDigitalProduct(json.data) : null;
  } catch (err) {
    logApiFailure(endpoint, err, "Connection Refused / Network Error");
    return null;
  }
}

export interface RawBackendProduct {
  id?: string;
  slug?: string;
  title?: string;
  productType?: string;
  targetCustomer?: string;
  mainBenefit?: string;
  tagline?: string;
  shortDescription?: string;
  description?: string;
  price?: number | string;
  salePrice?: number | string | null;
  category?: { id?: string; name?: string; slug?: string } | string | null;
  badge?: string | null;
  rating?: number | string;
  reviewsCount?: number;
  salesCount?: number;
  features?: string[];
  keyFeatures?: { number: string; title: string; description: string }[];
  included?: string[];
  notIncluded?: string[];
  whoIsItFor?: {
    freelancers: string;
    startups: string;
    smallBusinesses: string;
    agencies: string;
  };
  faqs?: { question: string; answer: string }[];
  license?: {
    permitted: string[];
    restrictions: string[];
    notes: string[];
  };
  technologies?: string[];
  techStack?: string[];
  demoUrl?: string | null;
  downloadUrl?: string | null;
  thumbnail?: string;
  highlights?: { label: string; value: string }[];
}

/**
 * Normalizes backend Product models into the frontend DigitalProduct schema
 */
export function mapBackendProductToDigitalProduct(raw: RawBackendProduct): DigitalProduct {
  if (!raw) return raw as unknown as DigitalProduct;

  const categoryName =
    typeof raw.category === "object" && raw.category !== null
      ? raw.category.name || "General"
      : typeof raw.category === "string"
      ? raw.category
      : "General";

  const techStack =
    Array.isArray(raw.technologies) && raw.technologies.length > 0
      ? raw.technologies
      : Array.isArray(raw.techStack)
      ? raw.techStack
      : [];

  const salePrice =
    raw.salePrice !== undefined && raw.salePrice !== null ? Number(raw.salePrice) : null;
  const basePrice = Number(raw.price || 0);
  const currentPrice = salePrice !== null ? salePrice : basePrice;
  const originalPrice = salePrice !== null ? basePrice : undefined;

  return {
    id: String(raw.id || ""),
    slug: String(raw.slug || ""),
    title: String(raw.title || ""),
    productType: raw.productType || "Digital Template",
    targetCustomer: raw.targetCustomer || "",
    mainBenefit: raw.mainBenefit || "",
    tagline: raw.tagline || "",
    description: raw.description || raw.shortDescription || "",
    price: currentPrice,
    originalPrice,
    category: categoryName as DigitalProduct["category"],
    badge: raw.badge || undefined,
    rating: Number(raw.rating || 5.0),
    reviewsCount: Number(raw.reviewsCount || 0),
    salesCount: Number(raw.salesCount || 0),
    features: Array.isArray(raw.features) ? raw.features : [],
    keyFeatures: Array.isArray(raw.keyFeatures) ? raw.keyFeatures : [],
    included: Array.isArray(raw.included) ? raw.included : [],
    notIncluded: Array.isArray(raw.notIncluded) ? raw.notIncluded : [],
    whoIsItFor:
      typeof raw.whoIsItFor === "object" && raw.whoIsItFor !== null
        ? raw.whoIsItFor
        : {
            freelancers: "",
            startups: "",
            smallBusinesses: "",
            agencies: "",
          },
    faqs: Array.isArray(raw.faqs) ? raw.faqs : [],
    license:
      typeof raw.license === "object" && raw.license !== null
        ? raw.license
        : {
            permitted: [],
            restrictions: [],
            notes: [],
          },
    techStack,
    demoUrl: raw.demoUrl || undefined,
    thumbnail: raw.thumbnail || "/images/placeholder-product.jpg",
    highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
  };
}

// =============================================================================
// Categories API
// =============================================================================

export interface ProductCategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
  _count?: {
    products: number;
  };
}

/**
 * Fetch active categories from REST API
 */
export async function fetchCategories(): Promise<ProductCategoryItem[]> {
  const endpoint = `${API_BASE_URL}/categories`;

  try {
    const response = await fetch(endpoint, {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      logApiFailure(endpoint, `HTTP ${response.status} ${response.statusText}`);
      return [];
    }

    const json: ApiResponse<ProductCategoryItem[]> = await response.json();
    return Array.isArray(json.data) ? json.data : [];
  } catch (err) {
    logApiFailure(endpoint, err, "Connection Refused / Network Error");
    return [];
  }
}

// =============================================================================
// Services API
// =============================================================================

/**
 * Fetch active services from REST API
 */
export async function fetchServices(): Promise<Service[]> {
  const endpoint = `${API_BASE_URL}/services`;

  try {
    const response = await fetch(endpoint, {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      logApiFailure(endpoint, `HTTP ${response.status} ${response.statusText}`);
      return [];
    }

    const json: ApiResponse<Service[]> = await response.json();
    return Array.isArray(json.data) ? json.data : [];
  } catch (err) {
    logApiFailure(endpoint, err, "Connection Refused / Network Error");
    return [];
  }
}

// =============================================================================
// Portfolio Projects API
// =============================================================================

/**
 * Fetch active portfolio projects from REST API
 */
export async function fetchProjects(category?: string): Promise<Project[]> {
  const url = new URL(`${API_BASE_URL}/projects`);
  if (category && category !== "All") {
    url.searchParams.set("category", category);
  }

  try {
    const response = await fetch(url.toString(), {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      logApiFailure(url.toString(), `HTTP ${response.status} ${response.statusText}`);
      return [];
    }

    const json: ApiResponse<Project[]> = await response.json();
    return Array.isArray(json.data) ? json.data : [];
  } catch (err) {
    logApiFailure(url.toString(), err, "Connection Refused / Network Error");
    return [];
  }
}

// =============================================================================
// Testimonials API
// =============================================================================

export interface RawBackendTestimonial {
  id?: string;
  name?: string;
  customerName?: string;
  customerEmail?: string | null;
  avatar?: string;
  avatarUrl?: string | null;
  content?: string;
  message?: string;
  rating?: number;
  role?: string;
  company?: string;
  projectType?: string;
  product?: { id?: string; title?: string; slug?: string } | null;
  isApproved?: boolean;
}

export function mapBackendTestimonialToTestimonial(raw: RawBackendTestimonial): Testimonial {
  const name = raw.customerName || raw.name || "Satisfied Client";
  const content = raw.message || raw.content || "";
  const avatar =
    raw.avatarUrl ||
    raw.avatar ||
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80";
  const rating = typeof raw.rating === "number" ? Math.min(5, Math.max(1, Math.round(raw.rating))) : 5;
  const projectType = raw.projectType || raw.product?.title || "Studio Client";
  const role = raw.role || "Verified Client";
  const company = raw.company || (raw.product?.title ? "Client" : "Studio Partner");

  return {
    id: String(raw.id || Math.random().toString(36).substring(2, 9)),
    name,
    role,
    company,
    avatar,
    content,
    rating,
    projectType,
  };
}

/**
 * Fetch approved customer testimonials from REST API
 */
export async function fetchTestimonials(): Promise<Testimonial[]> {
  const endpoint = `${API_BASE_URL}/testimonials`;

  try {
    const response = await fetch(endpoint, {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      logApiFailure(endpoint, `HTTP ${response.status} ${response.statusText}`);
      return [];
    }

    const json: ApiResponse<RawBackendTestimonial[]> = await response.json();
    const items = Array.isArray(json.data) ? json.data : [];
    return items.map(mapBackendTestimonialToTestimonial);
  } catch (err) {
    logApiFailure(endpoint, err, "Connection Refused / Network Error");
    return [];
  }
}

// =============================================================================
// FAQs API
// =============================================================================

/**
 * Fetch active FAQs from REST API
 */
export async function fetchFaqs(category?: string): Promise<FAQItem[]> {
  const url = new URL(`${API_BASE_URL}/faqs`);
  if (category) {
    url.searchParams.set("category", category);
  }

  try {
    const response = await fetch(url.toString(), {
      next: { revalidate: 60 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      logApiFailure(url.toString(), `HTTP ${response.status} ${response.statusText}`);
      return [];
    }

    const json: ApiResponse<FAQItem[]> = await response.json();
    return Array.isArray(json.data) ? json.data : [];
  } catch (err) {
    logApiFailure(url.toString(), err, "Connection Refused / Network Error");
    return [];
  }
}

// =============================================================================
// Contact Inquiries API
// =============================================================================

/**
 * Submit contact inquiry to REST API backend
 */
export async function submitContactInquiry(
  payload: InquiryPayload
): Promise<{ success: boolean; message: string }> {
  const endpoint = `${API_BASE_URL}/contact`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      logApiFailure(endpoint, json.message || `HTTP ${response.status}`);
      return {
        success: false,
        message: json.message || "Failed to submit inquiry. Please try again.",
      };
    }

    return {
      success: true,
      message: json.message || "Your message has been sent successfully!",
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Network Connection Failed");
    return {
      success: false,
      message:
        "Unable to send your inquiry at this moment due to a network connection issue. Please email us directly or try again shortly.",
    };
  }
}

// =============================================================================
// Orders & Digital Downloads API
// =============================================================================

export interface CreateOrderPayload {
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  items: Array<{
    productId: string;
    quantity: number;
  }>;
  paymentProvider?: string;
  paymentReference?: string;
  currency?: string;
}

export interface TrackedOrder {
  id: string;
  orderNumber: string;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "CANCELLED";
  totalAmount: number | string;
  currency: string;
  paymentProvider?: string | null;
  paymentReference?: string | null;
  paidAt?: string | null;
  createdAt: string;
  orderAccessToken?: string;
  customer?: {
    name: string;
    email: string;
    phone?: string | null;
  };
  items: Array<{
    id: string;
    quantity: number;
    unitPrice: number | string;
    totalPrice: number | string;
    product: {
      id: string;
      title: string;
      slug: string;
      thumbnailUrl?: string;
      downloadUrl?: string | null;
    };
  }>;
}

/**
 * Place a new digital product order
 */
export async function createOrder(
  payload: CreateOrderPayload
): Promise<{ success: boolean; data?: TrackedOrder; message?: string }> {
  const endpoint = `${API_BASE_URL}/orders`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      logApiFailure(endpoint, json.message || `HTTP ${response.status}`);
      return {
        success: false,
        message: json.message || "Failed to process order. Please try again.",
      };
    }

    return {
      success: true,
      data: json.data,
      message: json.message || "Order placed successfully.",
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Network Connection Failed");
    return {
      success: false,
      message: "Connection failed. Please check your internet connection and try again.",
    };
  }
}

export interface CreateStripeCheckoutSessionPayload {
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  items: Array<{
    productId: string;
    quantity: number;
  }>;
  successUrl?: string;
  cancelUrl?: string;
}

export interface StripeCheckoutSessionResult {
  url: string;
  sessionId: string;
  orderNumber: string;
  orderAccessToken: string;
}

/**
 * Initialize a Stripe Hosted Checkout Session for digital products
 * POST /api/checkout/create-session
 */
export async function createStripeCheckoutSession(
  payload: CreateStripeCheckoutSessionPayload
): Promise<{ success: boolean; data?: StripeCheckoutSessionResult; message?: string }> {
  const endpoint = `${API_BASE_URL}/checkout/create-session`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      logApiFailure(endpoint, json.message || `HTTP ${response.status}`);
      return {
        success: false,
        message: json.message || "Failed to initialize secure checkout session.",
      };
    }

    return {
      success: true,
      data: json.data,
      message: json.message || "Checkout session created successfully.",
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Network Connection Failed");
    return {
      success: false,
      message: "Connection failed. Please check your internet connection.",
    };
  }
}

export interface CreateRazorpayCheckoutPayload {
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  items: Array<{
    productId: string;
    quantity: number;
  }>;
}

export interface RazorpayCheckoutResult {
  orderNumber: string;
  razorpayOrderId: string;
  paymentLinkId?: string;
  paymentUrl: string;
  qrCodeUrl: string;
  upiDeepLink: string;
  amount: number;
  currency: string;
  orderAccessToken: string;
}

/**
 * Initialize a Razorpay UPI QR Checkout for Indian payments
 * POST /api/checkout/razorpay/create
 */
export async function createRazorpayCheckout(
  payload: CreateRazorpayCheckoutPayload
): Promise<{ success: boolean; data?: RazorpayCheckoutResult; message?: string }> {
  const endpoint = `${API_BASE_URL}/checkout/razorpay/create`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      logApiFailure(endpoint, json.message || `HTTP ${response.status}`);
      return {
        success: false,
        message: json.message || "Failed to initialize Razorpay UPI payment.",
      };
    }

    return {
      success: true,
      data: json.data,
      message: json.message || "UPI checkout session created successfully.",
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Network Connection Failed");
    return {
      success: false,
      message: "Connection failed. Please check your internet connection.",
    };
  }
}

/**
 * Create a Stripe Hosted Checkout Session for a pending order
 */
export async function createCheckoutSession(
  orderNumber: string,
  params?: { successUrl?: string; cancelUrl?: string }
): Promise<{ success: boolean; data?: { url: string; sessionId: string }; message?: string }> {
  const endpoint = `${API_BASE_URL}/orders/${encodeURIComponent(orderNumber)}/checkout-session`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params || {}),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      logApiFailure(endpoint, json.message || `HTTP ${response.status}`);
      return {
        success: false,
        message: json.message || "Failed to initialize payment session.",
      };
    }

    return {
      success: true,
      data: json.data,
      message: json.message || "Payment session initialized.",
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Network Connection Failed");
    return {
      success: false,
      message: "Connection failed. Please check your internet connection.",
    };
  }
}

/**
 * Track an order by orderNumber with signed access token
 * If no token is provided or invalid, requiresAuth is returned so the user can verify their email.
 */
export async function fetchOrderTrack(
  orderNumber: string,
  auth?: { token?: string }
): Promise<{ success: boolean; data?: TrackedOrder; requiresAuth?: boolean; message?: string }> {
  const url = new URL(`${API_BASE_URL}/orders/track/${encodeURIComponent(orderNumber)}`);
  if (auth?.token) {
    url.searchParams.set("token", auth.token);
  }

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (auth?.token) {
      headers["Authorization"] = `Bearer ${auth.token}`;
      headers["x-order-token"] = auth.token;
    }

    const response = await fetch(url.toString(), {
      cache: "no-store",
      headers,
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return {
          success: false,
          requiresAuth: true,
          message:
            json.message ||
            "Verification required: Please enter the email address used during purchase.",
        };
      }

      if (response.status === 404) {
        return {
          success: false,
          requiresAuth: false,
          message: "Order not found. Please verify your order number.",
        };
      }

      logApiFailure(url.toString(), `HTTP ${response.status} ${response.statusText}`);
      return {
        success: false,
        message: json.message || `Server responded with ${response.status}`,
      };
    }

    return {
      success: true,
      data: json.data,
    };
  } catch (err) {
    logApiFailure(url.toString(), err, "Connection Error");
    return {
      success: false,
      message: "Connection failed while retrieving order.",
    };
  }
}

/**
 * Verify order access using buyer email address to receive order details & access token
 */
export async function verifyOrderAccess(
  orderNumber: string,
  email: string
): Promise<{ success: boolean; data?: TrackedOrder; message?: string }> {
  const endpoint = `${API_BASE_URL}/orders/track/${encodeURIComponent(orderNumber)}/verify`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        success: false,
        message: json.message || "Email address does not match this order.",
      };
    }

    return {
      success: true,
      data: json.data,
      message: "Email verified successfully.",
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Verification Failed");
    return {
      success: false,
      message: "Network error occurred during email verification.",
    };
  }
}

/**
 * Lookup order requiring both orderNumber and the customer's email address
 * If matched, returns the order details and short-lived signed orderAccessToken
 */
export async function lookupOrder(
  orderNumber: string,
  email: string
): Promise<{ success: boolean; data?: TrackedOrder; message?: string }> {
  const endpoint = `${API_BASE_URL}/orders/track/lookup`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: orderNumber.trim(),
        email: email.trim().toLowerCase(),
      }),
    });

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      logApiFailure(endpoint, json.message || `HTTP ${response.status}`);
      return {
        success: false,
        message:
          json.message ||
          "Order number or email address does not match. Please verify your purchase receipt.",
      };
    }

    return {
      success: true,
      data: json.data,
      message: json.message,
    };
  } catch (err) {
    logApiFailure(endpoint, err, "Order Lookup Connection Error");
    return {
      success: false,
      message: "Connection failed while looking up order. Please check your internet connection.",
    };
  }
}


