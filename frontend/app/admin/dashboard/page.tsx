"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  MessageSquare,
  Activity,
  LogOut,
  RefreshCw,
  Plus,
  ExternalLink,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  X,
  Search,
  Shield,
  Edit3,
  Trash2,
  Star,
  Upload,
  Loader2,
  Eye,
  Briefcase,
  Layers,
  Globe,
  Code2,
} from "lucide-react";
import { useAdminAuth } from "@/lib/admin-auth-context";
import {
  DashboardMetrics,
  AdminProduct,
  AdminCategory,
  AdminOrder,
  AdminContactMessage,
  AdminTestimonial,
  AdminService,
  AdminProject,
  CreateProductPayload,
  CreateCategoryPayload,
  CreateServicePayload,
  CreateProjectPayload,
  getDashboardMetrics,
  getAdminProducts,
  getAdminCategories,
  getAdminOrders,
  getAdminMessages,
  deleteAdminMessage,
  getAdminTestimonials,
  approveAdminTestimonial,
  rejectAdminTestimonial,
  updateAdminTestimonial,
  deleteAdminTestimonial,
  createAdminTestimonial,
  createAdminProduct,
  updateAdminProduct,
  toggleAdminProductStatus,
  toggleAdminProductFeatured,
  deleteAdminProduct,
  createAdminCategory,
  updateAdminCategory,
  toggleAdminCategoryStatus,
  deleteAdminCategory,
  updateAdminOrderStatus,
  updateMessageStatus,
  uploadAdminFile,
  uploadAdminProductGalleryImage,
  deleteAdminProductGalleryImage,
  getAdminServices,
  createAdminService,
  updateAdminService,
  updateAdminServiceStatus,
  deleteAdminService,
  getAdminProjects,
  createAdminProject,
  updateAdminProject,
  updateAdminProjectStatus,
  updateAdminProjectFeatured,
  deleteAdminProject,
} from "@/lib/admin-api";

type TabType =
  | "overview"
  | "products"
  | "categories"
  | "orders"
  | "messages"
  | "testimonials"
  | "services"
  | "projects"
  | "activity";

interface ToastState {
  type: "success" | "error";
  message: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { admin, isAuthenticated, isLoading: authLoading, logout } = useAdminAuth();

  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [messages, setMessages] = useState<AdminContactMessage[]>([]);
  const [testimonials, setTestimonials] = useState<AdminTestimonial[]>([]);
  const [services, setServices] = useState<AdminService[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Status filters
  const [productSearch, setProductSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [viewingOrder, setViewingOrder] = useState<AdminOrder | null>(null);
  const [messageSearch, setMessageSearch] = useState("");
  const [messageFilter, setMessageFilter] = useState<"ALL" | "NEW" | "READ" | "REPLIED" | "ARCHIVED">("ALL");
  const [testimonialSearch, setTestimonialSearch] = useState("");
  const [testimonialFilter, setTestimonialFilter] = useState<"ALL" | "APPROVED" | "PENDING">("ALL");

  // Services filter & modal
  const [serviceSearch, setServiceSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState<"ALL" | "ACTIVE" | "POPULAR">("ALL");
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<AdminService | null>(null);
  const [isSubmittingService, setIsSubmittingService] = useState(false);
  const [serviceForm, setServiceForm] = useState({
    title: "",
    slug: "",
    iconName: "Code2",
    shortDesc: "",
    description: "",
    ctaText: "Discuss Your Project",
    ctaHref: "/contact",
    deliverables: "Custom Next.js App, Design System, Responsive Testing",
    timeline: "2-4 Weeks",
    popular: false,
    isActive: true,
    sortOrder: 0,
  });

  // Projects filter & modal
  const [projectSearch, setProjectSearch] = useState("");
  const [projectCategoryFilter, setProjectCategoryFilter] = useState("ALL");
  const [projectFeaturedFilter, setProjectFeaturedFilter] = useState<"ALL" | "FEATURED">("ALL");
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<AdminProject | null>(null);
  const [isSubmittingProject, setIsSubmittingProject] = useState(false);
  const [projectForm, setProjectForm] = useState({
    title: "",
    slug: "",
    client: "",
    category: "Web App",
    year: "2024",
    image: "",
    summary: "",
    challenge: "",
    solution: "",
    results: "",
    techStack: "",
    liveUrl: "",
    githubUrl: "",
    featured: false,
    isActive: true,
    sortOrder: 0,
  });

  // Toast notification
  const [toast, setToast] = useState<ToastState | null>(null);

  // Delete Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: "product" | "category" | "message" | "testimonial" | "service" | "project";
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Testimonial Modal State
  const [isTestimonialModalOpen, setIsTestimonialModalOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<AdminTestimonial | null>(null);
  const [isSubmittingTestimonial, setIsSubmittingTestimonial] = useState(false);
  const [testimonialForm, setTestimonialForm] = useState({
    customerName: "",
    customerEmail: "",
    rating: 5,
    message: "",
    isApproved: true,
  });

  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [isSubmittingProduct, setIsSubmittingProduct] = useState(false);
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [isSubmittingCategory, setIsSubmittingCategory] = useState(false);

  // File input refs
  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Product Form State
  const [productForm, setProductForm] = useState<CreateProductPayload>({
    title: "",
    slug: "",
    category: "",
    categoryId: "",
    productType: "NEXTJS_TEMPLATE",
    price: 49,
    salePrice: null,
    currency: "USD",
    thumbnailUrl: "",
    demoUrl: "",
    downloadUrl: "",
    targetCustomer: "",
    mainBenefit: "",
    tagline: "",
    badge: "",
    shortDescription: "",
    description: "",
    features: [],
    technologies: [],
    included: [],
    notIncluded: [],
    isFeatured: false,
    isActive: true,
    stockStatus: "IN_STOCK",
    seoTitle: "",
    seoDescription: "",
  });

  // String representations for list inputs
  const [featuresStr, setFeaturesStr] = useState("");
  const [technologiesStr, setTechnologiesStr] = useState("");
  const [includedStr, setIncludedStr] = useState("");
  const [notIncludedStr, setNotIncludedStr] = useState("");

  // Category Form State
  const [categoryForm, setCategoryForm] = useState<CreateCategoryPayload>({
    name: "",
    slug: "",
    description: "",
    isActive: true,
  });

  // Show Toast Helper
  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Authentication Guard
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/admin/login");
    }
  }, [authLoading, isAuthenticated, router]);

  // Load All Data
  const loadAllData = useCallback(async () => {
    try {
      const [
        metricsData,
        productsData,
        categoriesData,
        ordersData,
        messagesData,
        testimonialsData,
        servicesData,
        projectsData,
      ] = await Promise.allSettled([
        getDashboardMetrics(),
        getAdminProducts(),
        getAdminCategories(),
        getAdminOrders(),
        getAdminMessages(),
        getAdminTestimonials(),
        getAdminServices(),
        getAdminProjects(),
      ]);

      if (metricsData.status === "fulfilled") setMetrics(metricsData.value);
      if (productsData.status === "fulfilled") setProducts(productsData.value);
      if (categoriesData.status === "fulfilled") setCategories(categoriesData.value);
      if (ordersData.status === "fulfilled") setOrders(ordersData.value);
      if (messagesData.status === "fulfilled") setMessages(messagesData.value);
      if (testimonialsData.status === "fulfilled") setTestimonials(testimonialsData.value);
      if (servicesData.status === "fulfilled") setServices(servicesData.value);
      if (projectsData.status === "fulfilled") setProjects(projectsData.value);
    } finally {
      setDataLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const handleRefreshClick = () => {
    setIsRefreshing(true);
    void loadAllData();
  };

  useEffect(() => {
    if (isAuthenticated) {
      void loadAllData();
    }
  }, [isAuthenticated, loadAllData]);

  // =============================================================================
  // Product Handlers
  // =============================================================================

  const openCreateProductModal = () => {
    setEditingProduct(null);
    setProductForm({
      title: "",
      slug: "",
      category: categories[0]?.name || "Website Templates",
      categoryId: categories[0]?.id || "",
      productType: "NEXTJS_TEMPLATE",
      price: 49,
      salePrice: null,
      currency: "USD",
      thumbnailUrl: "",
      demoUrl: "",
      downloadUrl: "",
      targetCustomer: "",
      mainBenefit: "",
      tagline: "",
      badge: "",
      shortDescription: "",
      description: "",
      features: [],
      technologies: [],
      included: [],
      notIncluded: [],
      isFeatured: false,
      isActive: true,
      stockStatus: "IN_STOCK",
      seoTitle: "",
      seoDescription: "",
    });
    setFeaturesStr("Next.js 14 App Router, Stripe Subscriptions, Tailwind CSS");
    setTechnologiesStr("Next.js, React, TypeScript, Tailwind CSS, Prisma");
    setIncludedStr("Source Code Repository, Figma Design System, Documentation");
    setNotIncludedStr("");
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (product: AdminProduct) => {
    setEditingProduct(product);
    setProductForm({
      title: product.title,
      slug: product.slug,
      category: product.category?.name || "",
      categoryId: product.category?.id || "",
      productType: product.productType,
      price: Number(product.price),
      salePrice: product.salePrice ? Number(product.salePrice) : null,
      currency: product.currency || "USD",
      thumbnailUrl: product.thumbnailUrl,
      demoUrl: product.demoUrl || "",
      downloadUrl: product.downloadUrl || "",
      targetCustomer: product.targetCustomer || "",
      mainBenefit: product.mainBenefit || "",
      tagline: product.tagline || "",
      badge: product.badge || "",
      shortDescription: product.shortDescription || "",
      description: product.description,
      features: product.features || [],
      technologies: product.technologies || [],
      included: product.included || [],
      notIncluded: product.notIncluded || [],
      isFeatured: product.isFeatured,
      isActive: product.isActive,
      stockStatus: product.stockStatus || "IN_STOCK",
      seoTitle: product.seoTitle || "",
      seoDescription: product.seoDescription || "",
    });
    setFeaturesStr((product.features || []).join("\n"));
    setTechnologiesStr((product.technologies || []).join(", "));
    setIncludedStr((product.included || []).join("\n"));
    setNotIncludedStr((product.notIncluded || []).join("\n"));
    setIsProductModalOpen(true);
  };

  // Thumbnail File Upload
  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validMimes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB

    if (!validMimes.includes(file.type)) {
      showToast("Only JPG, PNG, WEBP, GIF, and SVG formats are supported.", "error");
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_SIZE) {
      showToast("Image file size exceeds the 5MB maximum limit.", "error");
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
      return;
    }

    setIsUploadingThumbnail(true);
    try {
      const res = await uploadAdminFile(file, "pixelcraftstudio/products");
      setProductForm((prev) => ({ ...prev, thumbnailUrl: res.url }));
      showToast("Thumbnail uploaded to Cloudinary!");
    } catch (err) {
      showToast((err as Error).message || "Image upload failed.", "error");
    } finally {
      setIsUploadingThumbnail(false);
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
    }
  };

  // Gallery Image Upload (for editing product)
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    const validMimes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB

    if (!validMimes.includes(file.type)) {
      showToast("Only JPG, PNG, WEBP, GIF, and SVG formats are supported.", "error");
      if (galleryInputRef.current) galleryInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_SIZE) {
      showToast("Image file size exceeds the 5MB maximum limit.", "error");
      if (galleryInputRef.current) galleryInputRef.current.value = "";
      return;
    }

    setIsUploadingGallery(true);
    try {
      const res = await uploadAdminProductGalleryImage(editingProduct.id, file);
      // Append to local product images state
      setEditingProduct((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          images: [...(prev.images || []), res.image],
        };
      });
      showToast("Gallery image uploaded!");
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Gallery upload failed.", "error");
    } finally {
      setIsUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  };

  // Delete Gallery Image
  const handleDeleteGalleryImage = async (imageId: string) => {
    if (!editingProduct) return;
    try {
      await deleteAdminProductGalleryImage(editingProduct.id, imageId);
      setEditingProduct((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          images: (prev.images || []).filter((img) => img.id !== imageId),
        };
      });
      showToast("Gallery image removed.");
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to remove image.", "error");
    }
  };

  // Product Form Submit
  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingProduct(true);

    const payload: CreateProductPayload = {
      ...productForm,
      price: Number(productForm.price),
      salePrice: productForm.salePrice ? Number(productForm.salePrice) : null,
      features: featuresStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      technologies: technologiesStr
        .split(/[,|\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
      included: includedStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      notIncluded: notIncludedStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (editingProduct) {
        await updateAdminProduct(editingProduct.id, payload);
        showToast(`Product "${payload.title}" updated successfully!`);
      } else {
        await createAdminProduct(payload);
        showToast(`Product "${payload.title}" published successfully!`);
      }
      setIsProductModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to save product.", "error");
    } finally {
      setIsSubmittingProduct(false);
    }
  };

  // Toggle Product Active Status
  const handleToggleProductStatus = async (product: AdminProduct) => {
    const nextStatus = !product.isActive;
    // Optimistic UI update
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, isActive: nextStatus } : p))
    );

    try {
      await toggleAdminProductStatus(product.id, nextStatus);
      showToast(
        `Product "${product.title}" is now ${nextStatus ? "active and visible" : "inactive and hidden"}.`
      );
      loadAllData();
    } catch (err) {
      // Revert on failure
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isActive: product.isActive } : p))
      );
      showToast((err as Error).message || "Failed to update status.", "error");
    }
  };

  // Toggle Product Featured Status
  const handleToggleProductFeatured = async (product: AdminProduct) => {
    const nextFeatured = !product.isFeatured;
    // Optimistic update
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, isFeatured: nextFeatured } : p))
    );

    try {
      await toggleAdminProductFeatured(product.id, nextFeatured);
      showToast(
        `Product "${product.title}" ${nextFeatured ? "marked as featured" : "removed from featured"}.`
      );
      loadAllData();
    } catch (err) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isFeatured: product.isFeatured } : p))
      );
      showToast((err as Error).message || "Failed to update featured flag.", "error");
    }
  };

  // =============================================================================
  // Category Handlers
  // =============================================================================

  const openCreateCategoryModal = () => {
    setEditingCategory(null);
    setCategoryForm({
      name: "",
      slug: "",
      description: "",
      isActive: true,
    });
    setIsCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat: AdminCategory) => {
    setEditingCategory(cat);
    setCategoryForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || "",
      isActive: cat.isActive,
    });
    setIsCategoryModalOpen(true);
  };

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingCategory(true);

    try {
      if (editingCategory) {
        await updateAdminCategory(editingCategory.id, categoryForm);
        showToast(`Category "${categoryForm.name}" updated successfully!`);
      } else {
        await createAdminCategory(categoryForm);
        showToast(`Category "${categoryForm.name}" created successfully!`);
      }
      setIsCategoryModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to save category.", "error");
    } finally {
      setIsSubmittingCategory(false);
    }
  };

  const handleToggleCategoryStatus = async (cat: AdminCategory) => {
    const nextStatus = !cat.isActive;
    setCategories((prev) =>
      prev.map((c) => (c.id === cat.id ? { ...c, isActive: nextStatus } : c))
    );

    try {
      await toggleAdminCategoryStatus(cat.id, nextStatus);
      showToast(
        `Category "${cat.name}" is now ${nextStatus ? "active" : "inactive"}.`
      );
      loadAllData();
    } catch (err) {
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isActive: cat.isActive } : c))
      );
      showToast((err as Error).message || "Failed to update category status.", "error");
    }
  };

  // Confirm and Execute Delete
  const handleExecuteDelete = async () => {
    if (!deleteConfirm) return;
    setIsDeleting(true);

    try {
      if (deleteConfirm.type === "product") {
        await deleteAdminProduct(deleteConfirm.id);
        setProducts((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
        showToast(`Product "${deleteConfirm.title}" deleted.`);
      } else if (deleteConfirm.type === "category") {
        await deleteAdminCategory(deleteConfirm.id);
        setCategories((prev) => prev.filter((c) => c.id !== deleteConfirm.id));
        showToast(`Category "${deleteConfirm.title}" deleted.`);
      } else if (deleteConfirm.type === "message") {
        await deleteAdminMessage(deleteConfirm.id);
        setMessages((prev) => prev.filter((m) => m.id !== deleteConfirm.id));
        showToast(`Message from "${deleteConfirm.title}" deleted.`);
      } else if (deleteConfirm.type === "testimonial") {
        await deleteAdminTestimonial(deleteConfirm.id);
        setTestimonials((prev) => prev.filter((t) => t.id !== deleteConfirm.id));
        showToast(`Testimonial by "${deleteConfirm.title}" deleted.`);
      } else if (deleteConfirm.type === "service") {
        await deleteAdminService(deleteConfirm.id);
        setServices((prev) => prev.filter((s) => s.id !== deleteConfirm.id));
        showToast(`Service "${deleteConfirm.title}" deleted.`);
      } else if (deleteConfirm.type === "project") {
        await deleteAdminProject(deleteConfirm.id);
        setProjects((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
        showToast(`Project "${deleteConfirm.title}" deleted.`);
      }
      setDeleteConfirm(null);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Deletion failed.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  // Orders Status Update
  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      await updateAdminOrderStatus(orderId, newStatus);
      setOrders((prev) =>
        prev.map((ord) => (ord.id === orderId ? { ...ord, status: newStatus as AdminOrder["status"] } : ord))
      );
      showToast(`Order status updated to ${newStatus}.`);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to update order status.", "error");
    }
  };

  // Update Message Status
  const handleUpdateMessageStatus = async (
    messageId: string,
    newStatus: "NEW" | "READ" | "REPLIED" | "ARCHIVED"
  ) => {
    try {
      await updateMessageStatus(messageId, newStatus);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, status: newStatus } : m))
      );
      showToast(`Message marked as ${newStatus.toLowerCase()}.`);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to update message status.", "error");
    }
  };

  // Testimonial Handlers
  const handleApproveTestimonial = async (id: string) => {
    try {
      await approveAdminTestimonial(id);
      setTestimonials((prev) =>
        prev.map((t) => (t.id === id ? { ...t, isApproved: true, status: "APPROVED" } : t))
      );
      showToast("Testimonial approved successfully.");
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to approve testimonial.", "error");
    }
  };

  const handleRejectTestimonial = async (id: string) => {
    try {
      await rejectAdminTestimonial(id);
      setTestimonials((prev) =>
        prev.map((t) => (t.id === id ? { ...t, isApproved: false, status: "REJECTED" } : t))
      );
      showToast("Testimonial unapproved / rejected.");
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to reject testimonial.", "error");
    }
  };

  const openCreateTestimonialModal = () => {
    setEditingTestimonial(null);
    setTestimonialForm({
      customerName: "",
      customerEmail: "",
      rating: 5,
      message: "",
      isApproved: true,
    });
    setIsTestimonialModalOpen(true);
  };

  const openEditTestimonialModal = (t: AdminTestimonial) => {
    setEditingTestimonial(t);
    setTestimonialForm({
      customerName: t.customerName,
      customerEmail: t.customerEmail || "",
      rating: t.rating,
      message: t.message,
      isApproved: t.isApproved,
    });
    setIsTestimonialModalOpen(true);
  };

  const handleSaveTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingTestimonial(true);
    try {
      if (editingTestimonial) {
        await updateAdminTestimonial(editingTestimonial.id, {
          customerName: testimonialForm.customerName,
          rating: testimonialForm.rating,
          message: testimonialForm.message,
          isApproved: testimonialForm.isApproved,
        });
        showToast("Testimonial updated successfully.");
      } else {
        await createAdminTestimonial({
          customerName: testimonialForm.customerName,
          customerEmail: testimonialForm.customerEmail || undefined,
          rating: testimonialForm.rating,
          message: testimonialForm.message,
          isApproved: testimonialForm.isApproved,
        });
        showToast("Testimonial created successfully.");
      }
      setIsTestimonialModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to save testimonial.", "error");
    } finally {
      setIsSubmittingTestimonial(false);
    }
  };

  // =============================================================================
  // Service Handlers
  // =============================================================================

  const openCreateServiceModal = () => {
    setEditingService(null);
    setServiceForm({
      title: "",
      slug: "",
      iconName: "Code2",
      shortDesc: "",
      description: "",
      ctaText: "Discuss Your Project",
      ctaHref: "/contact",
      deliverables: "Custom Next.js App, Design System, Responsive Testing",
      timeline: "2-4 Weeks",
      popular: false,
      isActive: true,
      sortOrder: services.length + 1,
    });
    setIsServiceModalOpen(true);
  };

  const openEditServiceModal = (s: AdminService) => {
    setEditingService(s);
    setServiceForm({
      title: s.title,
      slug: s.slug,
      iconName: s.iconName,
      shortDesc: s.shortDesc,
      description: s.description,
      ctaText: s.ctaText,
      ctaHref: s.ctaHref,
      deliverables: Array.isArray(s.deliverables) ? s.deliverables.join(", ") : "",
      timeline: s.timeline,
      popular: s.popular,
      isActive: s.isActive,
      sortOrder: s.sortOrder,
    });
    setIsServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingService(true);
    try {
      const payload: CreateServicePayload = {
        title: serviceForm.title,
        slug: serviceForm.slug ? serviceForm.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined,
        iconName: serviceForm.iconName,
        shortDesc: serviceForm.shortDesc,
        description: serviceForm.description,
        ctaText: serviceForm.ctaText,
        ctaHref: serviceForm.ctaHref,
        deliverables: serviceForm.deliverables
          .split(",")
          .map((d) => d.trim())
          .filter(Boolean),
        timeline: serviceForm.timeline,
        popular: serviceForm.popular,
        isActive: serviceForm.isActive,
        sortOrder: Number(serviceForm.sortOrder),
      };

      if (editingService) {
        await updateAdminService(editingService.id, payload);
        showToast(`Service "${serviceForm.title}" updated.`);
      } else {
        await createAdminService(payload);
        showToast(`Service "${serviceForm.title}" created.`);
      }
      setIsServiceModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to save service.", "error");
    } finally {
      setIsSubmittingService(false);
    }
  };

  const handleToggleServiceStatus = async (service: AdminService) => {
    const nextStatus = !service.isActive;
    try {
      await updateAdminServiceStatus(service.id, nextStatus);
      showToast(`Service "${service.title}" is now ${nextStatus ? "active" : "inactive"}.`);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to toggle service status.", "error");
    }
  };

  // =============================================================================
  // Project Handlers
  // =============================================================================

  const openCreateProjectModal = () => {
    setEditingProject(null);
    setProjectForm({
      title: "",
      slug: "",
      client: "",
      category: "Web App",
      year: new Date().getFullYear().toString(),
      image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80",
      summary: "",
      challenge: "",
      solution: "",
      results: "10x speed increase, 45% conversion lift",
      techStack: "Next.js, TypeScript, Tailwind CSS",
      liveUrl: "",
      githubUrl: "",
      featured: false,
      isActive: true,
      sortOrder: projects.length + 1,
    });
    setIsProjectModalOpen(true);
  };

  const openEditProjectModal = (p: AdminProject) => {
    setEditingProject(p);
    setProjectForm({
      title: p.title,
      slug: p.slug,
      client: p.client,
      category: p.category,
      year: p.year,
      image: p.image,
      summary: p.summary,
      challenge: p.challenge,
      solution: p.solution,
      results: Array.isArray(p.results) ? p.results.join(", ") : "",
      techStack: Array.isArray(p.techStack) ? p.techStack.join(", ") : "",
      liveUrl: p.liveUrl || "",
      githubUrl: p.githubUrl || "",
      featured: p.featured,
      isActive: p.isActive,
      sortOrder: p.sortOrder,
    });
    setIsProjectModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingProject(true);
    try {
      const payload: CreateProjectPayload = {
        title: projectForm.title,
        slug: projectForm.slug ? projectForm.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined,
        client: projectForm.client,
        category: projectForm.category,
        year: projectForm.year,
        image: projectForm.image,
        summary: projectForm.summary,
        challenge: projectForm.challenge,
        solution: projectForm.solution,
        results: projectForm.results
          .split(",")
          .map((r) => r.trim())
          .filter(Boolean),
        techStack: projectForm.techStack
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        liveUrl: projectForm.liveUrl || undefined,
        githubUrl: projectForm.githubUrl || undefined,
        featured: projectForm.featured,
        isActive: projectForm.isActive,
        sortOrder: Number(projectForm.sortOrder),
      };

      if (editingProject) {
        await updateAdminProject(editingProject.id, payload);
        showToast(`Project "${projectForm.title}" updated.`);
      } else {
        await createAdminProject(payload);
        showToast(`Project "${projectForm.title}" created.`);
      }
      setIsProjectModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to save project.", "error");
    } finally {
      setIsSubmittingProject(false);
    }
  };

  const handleToggleProjectStatus = async (project: AdminProject) => {
    const nextStatus = !project.isActive;
    try {
      await updateAdminProjectStatus(project.id, nextStatus);
      showToast(`Project "${project.title}" is now ${nextStatus ? "active" : "inactive"}.`);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to toggle project status.", "error");
    }
  };

  const handleToggleProjectFeatured = async (project: AdminProject) => {
    const nextFeatured = !project.featured;
    try {
      await updateAdminProjectFeatured(project.id, nextFeatured);
      showToast(`Project "${project.title}" ${nextFeatured ? "marked as featured" : "unmarked as featured"}.`);
      loadAllData();
    } catch (err) {
      showToast((err as Error).message || "Failed to toggle featured status.", "error");
    }
  };

  // =============================================================================
  // Filtered Lists
  // =============================================================================

  const filteredProducts = products.filter(
    (p) =>
      p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.category?.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.slug.toLowerCase().includes(productSearch.toLowerCase())
  );

  const filteredCategories = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(categorySearch.toLowerCase()) ||
      c.slug.toLowerCase().includes(categorySearch.toLowerCase())
  );

  const filteredOrders = orders.filter(
    (o) =>
      o.orderNumber.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.customer?.name.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.customer?.email.toLowerCase().includes(orderSearch.toLowerCase())
  );

  const filteredMessages = messages.filter((m) => {
    const matchesFilter = messageFilter === "ALL" || m.status === messageFilter;
    const matchesSearch =
      m.name.toLowerCase().includes(messageSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(messageSearch.toLowerCase()) ||
      (m.subject && m.subject.toLowerCase().includes(messageSearch.toLowerCase())) ||
      m.message.toLowerCase().includes(messageSearch.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const filteredTestimonials = testimonials.filter((t) => {
    const matchesFilter =
      testimonialFilter === "ALL"
        ? true
        : testimonialFilter === "APPROVED"
        ? t.isApproved
        : !t.isApproved;
    const matchesSearch =
      t.customerName.toLowerCase().includes(testimonialSearch.toLowerCase()) ||
      (t.customerEmail && t.customerEmail.toLowerCase().includes(testimonialSearch.toLowerCase())) ||
      t.message.toLowerCase().includes(testimonialSearch.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const filteredServices = services.filter((s) => {
    const matchesFilter =
      serviceFilter === "ALL"
        ? true
        : serviceFilter === "ACTIVE"
        ? s.isActive
        : s.popular;
    const matchesSearch =
      s.title.toLowerCase().includes(serviceSearch.toLowerCase()) ||
      s.slug.toLowerCase().includes(serviceSearch.toLowerCase()) ||
      s.shortDesc.toLowerCase().includes(serviceSearch.toLowerCase()) ||
      s.deliverables.some((d) => d.toLowerCase().includes(serviceSearch.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const filteredProjects = projects.filter((p) => {
    const matchesCategory =
      projectCategoryFilter === "ALL" || p.category === projectCategoryFilter;
    const matchesFeatured =
      projectFeaturedFilter === "ALL" || p.featured;
    const matchesSearch =
      p.title.toLowerCase().includes(projectSearch.toLowerCase()) ||
      p.client.toLowerCase().includes(projectSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(projectSearch.toLowerCase()) ||
      p.techStack.some((t) => t.toLowerCase().includes(projectSearch.toLowerCase()));
    return matchesCategory && matchesFeatured && matchesSearch;
  });

  if (authLoading || (!isAuthenticated && typeof window !== "undefined")) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-xs text-zinc-400">Verifying administrator credentials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-zinc-100">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border text-sm font-medium animate-in slide-in-from-top duration-300 ${
            toast.type === "success"
              ? "bg-emerald-950/90 text-emerald-200 border-emerald-500/40"
              : "bg-rose-950/90 text-rose-200 border-rose-500/40"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 text-zinc-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Application Bar */}
      <header className="h-16 border-b border-white/10 bg-zinc-950/60 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link href="/admin/dashboard" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <span className="font-extrabold text-white text-xs tracking-wider">PCS</span>
            </div>
            <span className="font-bold text-white text-base tracking-tight hidden sm:inline">
              PixelCraft<span className="text-indigo-400">Studio</span>
            </span>
          </Link>
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs font-semibold text-zinc-300">
            <Shield className="w-3.5 h-3.5 text-indigo-400" />
            <span>Admin Console</span>
          </div>
          {/* Live PostgreSQL status badge */}
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>PostgreSQL Connected</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRefreshClick}
            title="Refresh Live Data"
            disabled={isRefreshing}
            className="p-2 rounded-lg bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white hover:border-white/20 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-indigo-400" : ""}`} />
          </button>

          <Link
            href="/"
            target="_blank"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-300 hover:text-white hover:border-white/20 transition-all"
          >
            <span>Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          {/* Admin User Chip */}
          <div className="flex items-center gap-2.5 pl-3 border-l border-white/10">
            <div className="w-8 h-8 rounded-full bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-xs font-bold text-indigo-300">
              {admin?.name?.slice(0, 2).toUpperCase() || "AD"}
            </div>
            <div className="hidden lg:block text-left">
              <div className="text-xs font-semibold text-white leading-tight">{admin?.name}</div>
              <div className="text-[10px] text-indigo-400 font-mono">{admin?.role}</div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Admin Workspace */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Navigation Sidebar */}
        <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/10 bg-zinc-950/40 p-4 shrink-0">
          <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible">
            <button
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "overview"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>Overview</span>
            </button>

            <button
              onClick={() => setActiveTab("products")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "products"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Package className="w-4 h-4 shrink-0" />
                <span>Products</span>
              </div>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/10 font-mono">
                {products.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("categories")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "categories"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <FolderTree className="w-4 h-4 shrink-0" />
                <span>Categories</span>
              </div>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/10 font-mono">
                {categories.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("orders")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "orders"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Orders</span>
              </div>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/10 font-mono">
                {orders.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("messages")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "messages"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>Inquiries</span>
              </div>
              {metrics?.overview?.unreadMessages ? (
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-mono font-bold">
                  {metrics.overview.unreadMessages}
                </span>
              ) : null}
            </button>

            <button
              onClick={() => setActiveTab("testimonials")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "testimonials"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Star className="w-4 h-4 shrink-0" />
                <span>Testimonials</span>
              </div>
              {metrics?.overview?.pendingReviews ? (
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-amber-500 text-black font-mono font-bold">
                  {metrics.overview.pendingReviews}
                </span>
              ) : (
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/10 font-mono">
                  {testimonials.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("services")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "services"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Briefcase className="w-4 h-4 shrink-0" />
                <span>Services</span>
              </div>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/10 font-mono">
                {services.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("projects")}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "projects"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 shrink-0" />
                <span>Projects</span>
              </div>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/10 font-mono">
                {projects.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("activity")}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "activity"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Activity className="w-4 h-4 shrink-0" />
              <span>Activity Trail</span>
            </button>
          </nav>
        </aside>

        {/* Dynamic Content Surface */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto">
          {dataLoading && !metrics ? (
            <div className="h-72 flex flex-col items-center justify-center gap-3 text-zinc-400">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
              <p className="text-sm font-medium">Connecting to PostgreSQL and loading dashboard data...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-8 animate-in fade-in duration-300">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white">Dashboard Overview</h1>
                <p className="text-sm text-zinc-400">Real-time revenue, order telemetry, and store metrics.</p>
              </div>

              {/* Stat Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Total Revenue */}
                <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-zinc-400 mb-2">
                    <span className="text-xs font-medium uppercase tracking-wider">Gross Revenue</span>
                    <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                      <DollarSign className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-white">
                    ${Number(metrics?.overview?.totalRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                  <div className="mt-2 text-xs text-emerald-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{metrics?.overview?.paidOrdersCount || 0} paid orders</span>
                  </div>
                </div>

                {/* Total Orders */}
                <div
                  onClick={() => setActiveTab("orders")}
                  className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm cursor-pointer hover:border-indigo-500/30 transition-all"
                >
                  <div className="flex items-center justify-between text-zinc-400 mb-2">
                    <span className="text-xs font-medium uppercase tracking-wider">Total Orders</span>
                    <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-white">
                    {metrics?.overview?.totalOrders || orders.length}
                  </div>
                  <div className="mt-2 text-xs text-amber-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{metrics?.overview?.pendingOrders || 0} pending payment</span>
                  </div>
                </div>

                {/* Active Products */}
                <div
                  onClick={() => setActiveTab("products")}
                  className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm cursor-pointer hover:border-purple-500/30 transition-all"
                >
                  <div className="flex items-center justify-between text-zinc-400 mb-2">
                    <span className="text-xs font-medium uppercase tracking-wider">Digital Products</span>
                    <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
                      <Package className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-white">
                    {metrics?.overview?.totalProducts || products.length}
                  </div>
                  <div className="mt-2 text-xs text-zinc-400">
                    {categories.length} Categories organized
                  </div>
                </div>

                {/* Unread Inquiries */}
                <div
                  onClick={() => setActiveTab("messages")}
                  className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm cursor-pointer hover:border-rose-500/30 transition-all"
                >
                  <div className="flex items-center justify-between text-zinc-400 mb-2">
                    <span className="text-xs font-medium uppercase tracking-wider">New Inquiries</span>
                    <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-white">
                    {metrics?.overview?.unreadMessages || 0}
                  </div>
                  <div className="mt-2 text-xs text-zinc-400">
                    Contact submissions awaiting review
                  </div>
                </div>

                {/* Pending Testimonials */}
                <div
                  onClick={() => setActiveTab("testimonials")}
                  className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm cursor-pointer hover:border-amber-500/30 transition-all"
                >
                  <div className="flex items-center justify-between text-zinc-400 mb-2">
                    <span className="text-xs font-medium uppercase tracking-wider">Pending Reviews</span>
                    <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
                      <Star className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-white">
                    {metrics?.overview?.pendingReviews || testimonials.filter((t) => !t.isApproved).length}
                  </div>
                  <div className="mt-2 text-xs text-amber-400">
                    Testimonials requiring moderation
                  </div>
                </div>
              </div>

              {/* Recent Orders & Activity Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Orders */}
                <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white text-base">Recent Orders</h3>
                    <button
                      onClick={() => setActiveTab("orders")}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                    >
                      View All
                    </button>
                  </div>

                  {orders.length === 0 ? (
                    <div className="py-8 text-center text-sm text-zinc-500">
                      No orders placed yet. Orders will appear here upon checkout.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {orders.slice(0, 5).map((ord) => (
                        <div key={ord.id} className="py-3 flex items-center justify-between text-sm">
                          <div>
                            <div className="font-medium text-white">{ord.orderNumber}</div>
                            <div className="text-xs text-zinc-400">{ord.customer?.name} ({ord.customer?.email})</div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-white">${Number(ord.totalAmount).toFixed(2)}</div>
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                ord.status === "PAID"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  : ord.status === "PENDING"
                                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                  : "bg-rose-500/10 text-rose-400"
                              }`}
                            >
                              {ord.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Audit Activity Stream */}
                <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white text-base">System Activity Trail</h3>
                    <button
                      onClick={() => setActiveTab("activity")}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                    >
                      View All
                    </button>
                  </div>

                  {metrics?.recentActivity && metrics.recentActivity.length > 0 ? (
                    <div className="space-y-3">
                      {metrics.recentActivity.slice(0, 5).map((act) => (
                        <div key={act.id} className="flex items-start gap-3 text-xs p-2.5 rounded-xl bg-white/5">
                          <Activity className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-white truncate">{act.description}</div>
                            <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-indigo-400">{act.action}</span>
                              <span>•</span>
                              <span>{new Date(act.createdAt).toLocaleTimeString()}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-sm text-zinc-500">
                      No recent activities recorded.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS */}
          {activeTab === "products" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">Digital Products</h2>
                  <p className="text-sm text-zinc-400">
                    Live products in PostgreSQL. Toggling visibility or featured status updates storefront instantly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateProductModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Product</span>
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Filter by title, category, or slug..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Products Table */}
              <div className="rounded-2xl border border-white/10 bg-zinc-900/50 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 border-b border-white/10 text-xs font-semibold uppercase text-zinc-400 tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Price</th>
                        <th className="py-3 px-4 text-center">Featured</th>
                        <th className="py-3 px-4 text-center">Storefront Active</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-sm text-zinc-500">
                            No digital products found. Click &quot;Create Product&quot; to publish your first template.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((p) => (
                          <tr key={p.id} className="hover:bg-white/5 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {p.thumbnailUrl ? (
                                  <img
                                    src={p.thumbnailUrl}
                                    alt={p.title}
                                    className="w-10 h-10 rounded-lg object-cover bg-zinc-800 border border-white/10 shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0">
                                    <Package className="w-5 h-5 text-zinc-500" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-semibold text-white truncate max-w-[220px]">
                                    {p.title}
                                  </div>
                                  <div className="text-xs text-zinc-400 font-mono truncate max-w-[220px]">
                                    /{p.slug}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-zinc-300">
                              <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10">
                                {p.category?.name || "Uncategorized"}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-white">${Number(p.price).toFixed(2)}</div>
                              {p.salePrice ? (
                                <div className="text-xs text-emerald-400 line-through">
                                  ${Number(p.salePrice).toFixed(2)}
                                </div>
                              ) : null}
                            </td>
                            {/* Featured toggle */}
                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleProductFeatured(p)}
                                title={p.isFeatured ? "Featured on homepage (click to unfeature)" : "Not featured (click to feature)"}
                                className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                                  p.isFeatured
                                    ? "bg-amber-500/20 border-amber-500/40 text-amber-400"
                                    : "bg-white/5 border-white/10 text-zinc-600 hover:text-zinc-400"
                                }`}
                              >
                                <Star className={`w-4 h-4 ${p.isFeatured ? "fill-amber-400" : ""}`} />
                              </button>
                            </td>
                            {/* Active toggle */}
                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleProductStatus(p)}
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                                  p.isActive
                                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                                    : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700"
                                }`}
                              >
                                {p.isActive ? "● Active (Live)" : "○ Inactive (Hidden)"}
                              </button>
                            </td>
                            {/* Actions */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Link
                                  href={`/products/${p.slug}`}
                                  target="_blank"
                                  title="View Public Storefront Page"
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
                                >
                                  <Eye className="w-4 h-4" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openEditProductModal(p)}
                                  title="Edit Product"
                                  className="p-1.5 rounded-lg text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      type: "product",
                                      id: p.id,
                                      title: p.title,
                                    })
                                  }
                                  title="Delete Product"
                                  className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CATEGORIES */}
          {activeTab === "categories" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">Product Categories</h2>
                  <p className="text-sm text-zinc-400">
                    Manage digital template categories, slugs, and storefront taxonomies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateCategoryModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Category</span>
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Filter by category name or slug..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Categories Table */}
              <div className="rounded-2xl border border-white/10 bg-zinc-900/50 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 border-b border-white/10 text-xs font-semibold uppercase text-zinc-400 tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Category Name</th>
                        <th className="py-3 px-4">Slug</th>
                        <th className="py-3 px-4">Description</th>
                        <th className="py-3 px-4 text-center">Assigned Products</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredCategories.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-sm text-zinc-500">
                            No categories found. Click &quot;Create Category&quot; to create one.
                          </td>
                        </tr>
                      ) : (
                        filteredCategories.map((c) => (
                          <tr key={c.id} className="hover:bg-white/5 transition-colors">
                            <td className="py-3 px-4 font-semibold text-white">
                              {c.name}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-indigo-400">
                              {c.slug}
                            </td>
                            <td className="py-3 px-4 text-xs text-zinc-400 max-w-xs truncate">
                              {c.description || "—"}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-white/5 border border-white/10 text-zinc-300">
                                {c._count?.products ?? 0}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleCategoryStatus(c)}
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                                  c.isActive
                                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                                    : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700"
                                }`}
                              >
                                {c.isActive ? "● Active" : "○ Inactive"}
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditCategoryModal(c)}
                                  title="Edit Category"
                                  className="p-1.5 rounded-lg text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      type: "category",
                                      id: c.id,
                                      title: c.name,
                                    })
                                  }
                                  title="Delete Category"
                                  className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ORDERS */}
          {activeTab === "orders" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Orders & Transactions</h2>
                <p className="text-sm text-zinc-400">View customer purchases, payment status, and order details.</p>
              </div>

              {/* Search Bar */}
              <div className="relative max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search by Order #, customer name, or email..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Orders Table */}
              <div className="rounded-2xl border border-white/10 bg-zinc-900/50 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 border-b border-white/10 text-xs font-semibold uppercase text-zinc-400 tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Order #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Total</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions / Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredOrders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-white/5 transition-colors">
                          <td className="py-3 px-4 font-mono font-medium text-white">
                            {ord.orderNumber}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">{ord.customer?.name}</div>
                            <div className="text-xs text-zinc-400">{ord.customer?.email}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-zinc-400">
                            {new Date(ord.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 font-bold text-white">
                            ${Number(ord.totalAmount).toFixed(2)}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                                ord.status === "PAID"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  : ord.status === "PENDING"
                                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                  : "bg-rose-500/10 text-rose-400"
                              }`}
                            >
                              {ord.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setViewingOrder(ord)}
                                title="View Order Details & Deliverables"
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <select
                                value={ord.status}
                                onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                                className="px-2 py-1 rounded-lg border border-white/10 bg-zinc-900 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
                              >
                                <option value="PENDING">PENDING</option>
                                <option value="PAID">PAID</option>
                                <option value="FAILED">FAILED</option>
                                <option value="REFUNDED">REFUNDED</option>
                                <option value="CANCELLED">CANCELLED</option>
                              </select>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: INQUIRIES */}
          {activeTab === "messages" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">Customer Inquiries</h2>
                  <p className="text-sm text-zinc-400">View, search, filter, and moderate contact form submissions.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400 font-mono">
                    Total: {messages.length} | Filtered: {filteredMessages.length}
                  </span>
                </div>
              </div>

              {/* Search & Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    value={messageSearch}
                    onChange={(e) => setMessageSearch(e.target.value)}
                    placeholder="Search by name, email, subject, or message..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  {messageSearch && (
                    <button
                      type="button"
                      onClick={() => setMessageSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Status Filter Tabs */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/80 border border-white/10 overflow-x-auto">
                  {(["ALL", "NEW", "READ", "REPLIED", "ARCHIVED"] as const).map((st) => {
                    const count =
                      st === "ALL"
                        ? messages.length
                        : messages.filter((m) => m.status === st).length;
                    const isActive = messageFilter === st;

                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setMessageFilter(st)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                        }`}
                      >
                        <span>{st}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                            st === "NEW" && count > 0
                              ? "bg-rose-500 text-white font-bold"
                              : isActive
                              ? "bg-indigo-700 text-white"
                              : "bg-white/10 text-zinc-400"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredMessages.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-500 border border-white/10 rounded-2xl bg-zinc-900/50 space-y-2">
                  <p className="font-semibold text-zinc-400">No contact inquiries found</p>
                  <p className="text-xs">
                    {messageSearch || messageFilter !== "ALL"
                      ? "Try clearing your search query or selecting a different status filter."
                      : "Messages submitted via the public contact form will appear here."}
                  </p>
                  {(messageSearch || messageFilter !== "ALL") && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessageSearch("");
                        setMessageFilter("ALL");
                      }}
                      className="mt-2 text-xs text-indigo-400 hover:underline font-semibold"
                    >
                      Clear search and filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        msg.status === "NEW"
                          ? "border-indigo-500/40 bg-indigo-950/20 shadow-md shadow-indigo-950/30"
                          : "border-white/10 bg-zinc-900/50"
                      }`}
                    >
                      {/* Top Row: Sender Info & Status Badge */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                        <div>
                          {msg.subject && (
                            <div className="text-sm font-bold text-indigo-400 mb-1">
                              {msg.subject}
                            </div>
                          )}
                          <div className="font-semibold text-white text-base">{msg.name}</div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono mt-0.5">
                            <a
                              href={`mailto:${msg.email}`}
                              className="hover:text-indigo-400 underline decoration-white/20 hover:decoration-indigo-400"
                            >
                              {msg.email}
                            </a>
                            {msg.phone && (
                              <>
                                <span>•</span>
                                <a href={`tel:${msg.phone}`} className="hover:text-indigo-400">
                                  {msg.phone}
                                </a>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Status Badge & Actions */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                              msg.status === "NEW"
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold animate-pulse"
                                : msg.status === "READ"
                                ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                : msg.status === "REPLIED"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30"
                            }`}
                          >
                            {msg.status}
                          </span>

                          {msg.status === "NEW" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateMessageStatus(msg.id, "READ")}
                              className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors"
                            >
                              Mark Read
                            </button>
                          )}

                          {msg.status !== "REPLIED" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateMessageStatus(msg.id, "REPLIED")}
                              className="text-xs px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 border border-emerald-500/30 font-medium transition-colors"
                            >
                              Mark Replied
                            </button>
                          )}

                          {msg.status !== "ARCHIVED" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateMessageStatus(msg.id, "ARCHIVED")}
                              className="text-xs px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 font-medium transition-colors"
                            >
                              Archive
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: "message",
                                id: msg.id,
                                title: msg.name,
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                            title="Delete message"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Message Content */}
                      <div className="p-3.5 rounded-xl bg-zinc-950/60 text-sm text-zinc-300 border border-white/5 whitespace-pre-line leading-relaxed font-sans">
                        {msg.message}
                      </div>

                      <div className="mt-2 text-[11px] text-zinc-500 text-right">
                        Received on {new Date(msg.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: TESTIMONIALS */}
          {activeTab === "testimonials" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">Customer Testimonials</h2>
                  <p className="text-sm text-zinc-400">
                    Approve, reject, edit, and moderate reviews displayed on the public storefront.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateTestimonialModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Testimonial</span>
                </button>
              </div>

              {/* Search & Moderation Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    value={testimonialSearch}
                    onChange={(e) => setTestimonialSearch(e.target.value)}
                    placeholder="Search by customer name, email, or review text..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  {testimonialSearch && (
                    <button
                      type="button"
                      onClick={() => setTestimonialSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Moderation Status Filter Pills */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900/80 border border-white/10 overflow-x-auto">
                  {(["ALL", "APPROVED", "PENDING"] as const).map((st) => {
                    const count =
                      st === "ALL"
                        ? testimonials.length
                        : st === "APPROVED"
                        ? testimonials.filter((t) => t.isApproved).length
                        : testimonials.filter((t) => !t.isApproved).length;
                    const isActive = testimonialFilter === st;

                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setTestimonialFilter(st)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                        }`}
                      >
                        <span>{st === "ALL" ? "All Reviews" : st === "APPROVED" ? "Approved" : "Pending Review"}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                            st === "PENDING" && count > 0
                              ? "bg-amber-500 text-black font-bold"
                              : isActive
                              ? "bg-indigo-700 text-white"
                              : "bg-white/10 text-zinc-400"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Testimonials Grid */}
              {filteredTestimonials.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-500 border border-white/10 rounded-2xl bg-zinc-900/50 space-y-2">
                  <p className="font-semibold text-zinc-400">No testimonials found</p>
                  <p className="text-xs">
                    {testimonialSearch || testimonialFilter !== "ALL"
                      ? "Try clearing your search query or choosing another filter."
                      : "Create your first testimonial or wait for customer submissions."}
                  </p>
                  {(testimonialSearch || testimonialFilter !== "ALL") && (
                    <button
                      type="button"
                      onClick={() => {
                        setTestimonialSearch("");
                        setTestimonialFilter("ALL");
                      }}
                      className="mt-2 text-xs text-indigo-400 hover:underline font-semibold"
                    >
                      Clear search and filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredTestimonials.map((t) => (
                    <div
                      key={t.id}
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                        !t.isApproved
                          ? "border-amber-500/40 bg-amber-950/15 shadow-md shadow-amber-950/20"
                          : "border-white/10 bg-zinc-900/50 hover:border-white/20"
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Header: Name, Stars, Date */}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-bold text-white text-base">{t.customerName}</div>
                            {t.customerEmail && (
                              <div className="text-xs text-zinc-400 font-mono">
                                {t.customerEmail} (Private)
                              </div>
                            )}
                            <div className="flex items-center gap-1 mt-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3.5 h-3.5 ${
                                    s <= t.rating
                                      ? "fill-amber-400 text-amber-400"
                                      : "text-zinc-600"
                                  }`}
                                />
                              ))}
                              <span className="text-[11px] text-zinc-400 ml-1.5 font-mono">
                                {t.rating}.0
                              </span>
                            </div>
                          </div>

                          {/* Approval Status Badge */}
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                              t.isApproved
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse font-bold"
                            }`}
                          >
                            {t.isApproved ? "Approved" : "Pending Review"}
                          </span>
                        </div>

                        {/* Review Message */}
                        <div className="p-3.5 rounded-xl bg-zinc-950/60 text-sm text-zinc-300 border border-white/5 italic leading-relaxed">
                          &quot;{t.message}&quot;
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-4 mt-3 border-t border-white/5 text-xs">
                        <span className="text-zinc-500 text-[11px]">
                          Submitted {new Date(t.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                        </span>

                        <div className="flex items-center gap-2">
                          {!t.isApproved ? (
                            <button
                              type="button"
                              onClick={() => handleApproveTestimonial(t.id)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRejectTestimonial(t.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 font-medium transition-colors"
                            >
                              <span>Unapprove</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditTestimonialModal(t)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
                            title="Edit Testimonial"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: "testimonial",
                                id: t.id,
                                title: t.customerName,
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                            title="Delete Testimonial"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: SERVICES */}
          {activeTab === "services" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">Studio Services</h2>
                  <p className="text-sm text-zinc-400">
                    Manage bespoke design and engineering offerings shown across the public website.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateServiceModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Service</span>
                </button>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                    placeholder="Search services by title, slug, or deliverables..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  {serviceSearch && (
                    <button
                      type="button"
                      onClick={() => setServiceSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {(["ALL", "ACTIVE", "POPULAR"] as const).map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setServiceFilter(filter)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        serviceFilter === filter
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                          : "bg-zinc-900/80 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-white/5"
                      }`}
                    >
                      {filter === "ALL"
                        ? `All (${services.length})`
                        : filter === "ACTIVE"
                        ? `Active (${services.filter((s) => s.isActive).length})`
                        : `Popular (${services.filter((s) => s.popular).length})`}
                    </button>
                  ))}
                </div>
              </div>

              {filteredServices.length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-dashed border-white/10 bg-zinc-900/30">
                  <Briefcase className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
                  <p className="font-semibold text-zinc-400">No services found</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Try adjusting your search criteria or add a new service.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredServices.map((s) => (
                    <div
                      key={s.id}
                      className="p-5 rounded-2xl border border-white/10 bg-zinc-900/50 hover:border-white/20 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 font-mono text-xs font-bold shrink-0">
                              <Code2 className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="font-bold text-white text-base flex items-center gap-2">
                                <span>{s.title}</span>
                                {s.popular && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    Popular
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-zinc-400 font-mono">
                                /{s.slug} • {s.timeline}
                              </div>
                            </div>
                          </div>

                          {/* Active Status Badge */}
                          <button
                            type="button"
                            onClick={() => handleToggleServiceStatus(s)}
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                              s.isActive
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-zinc-800 text-zinc-400 border border-white/10"
                            }`}
                          >
                            {s.isActive ? "Active" : "Hidden"}
                          </button>
                        </div>

                        <p className="text-xs text-zinc-300 leading-relaxed">
                          {s.shortDesc}
                        </p>

                        {/* Deliverables tags */}
                        {Array.isArray(s.deliverables) && s.deliverables.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {s.deliverables.map((d, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded-md bg-white/5 text-[11px] text-zinc-400 border border-white/5"
                              >
                                {d}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-4 mt-3 border-t border-white/5 text-xs">
                        <span className="text-zinc-500 text-[11px] font-mono">
                          Order: {s.sortOrder}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditServiceModal(s)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
                            title="Edit Service"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: "service",
                                id: s.id,
                                title: s.title,
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                            title="Delete Service"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: PROJECTS */}
          {activeTab === "projects" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">Case Studies & Portfolio</h2>
                  <p className="text-sm text-zinc-400">
                    Manage client case studies, tech stacks, and outcome metrics featured on /portfolio.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateProjectModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Project</span>
                </button>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="Search projects by title, client, or tech..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-white/10 bg-zinc-900/60 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  {projectSearch && (
                    <button
                      type="button"
                      onClick={() => setProjectSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {["ALL", "Web App", "E-Commerce", "UI/UX Design", "Website"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProjectCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        projectCategoryFilter === cat
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                          : "bg-zinc-900/80 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-white/5"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setProjectFeaturedFilter(
                        projectFeaturedFilter === "FEATURED" ? "ALL" : "FEATURED"
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      projectFeaturedFilter === "FEATURED"
                        ? "bg-amber-500 text-black font-bold shadow-md shadow-amber-500/30"
                        : "bg-zinc-900/80 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-white/5"
                    }`}
                  >
                    ★ Featured
                  </button>
                </div>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-dashed border-white/10 bg-zinc-900/30">
                  <Layers className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
                  <p className="font-semibold text-zinc-400">No case studies found</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Try adjusting your search criteria or add a new case study.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredProjects.map((p) => (
                    <div
                      key={p.id}
                      className="p-5 rounded-2xl border border-white/10 bg-zinc-900/50 hover:border-white/20 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-bold text-white text-base flex items-center gap-2">
                              <span>{p.title}</span>
                              {p.featured && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  Featured
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-zinc-400 font-mono mt-0.5">
                              {p.client} • {p.year} • <span className="text-indigo-400">{p.category}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleProjectFeatured(p)}
                              title={p.featured ? "Unmark featured" : "Mark as featured"}
                              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                                p.featured
                                  ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                                  : "text-zinc-500 border-white/5 hover:text-amber-400"
                              }`}
                            >
                              <Star className="w-3.5 h-3.5 fill-current" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleProjectStatus(p)}
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                                p.isActive
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  : "bg-zinc-800 text-zinc-400 border border-white/10"
                              }`}
                            >
                              {p.isActive ? "Active" : "Hidden"}
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-zinc-300 leading-relaxed line-clamp-2">
                          {p.summary}
                        </p>

                        {/* Tech stack tags */}
                        {Array.isArray(p.techStack) && p.techStack.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {p.techStack.map((tech, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded-md bg-white/5 text-[11px] text-zinc-400 border border-white/5"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-4 mt-3 border-t border-white/5 text-xs">
                        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                          {p.liveUrl && (
                            <a
                              href={p.liveUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1 text-indigo-400 hover:underline"
                            >
                              <Globe className="w-3 h-3" />
                              <span>Live</span>
                            </a>
                          )}
                          {p.githubUrl && (
                            <a
                              href={p.githubUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-white hover:underline"
                            >
                              GitHub
                            </a>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProjectModal(p)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
                            title="Edit Project"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: "project",
                                id: p.id,
                                title: p.title,
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                            title="Delete Project"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: AUDIT TRAIL */}
          {activeTab === "activity" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Activity Audit Trail</h2>
                <p className="text-sm text-zinc-400">Chronological security and administrative events recorded in PostgreSQL.</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-zinc-900/50 overflow-hidden">
                <div className="divide-y divide-white/5">
                  {metrics?.recentActivity?.map((act) => (
                    <div key={act.id} className="p-4 flex items-center justify-between text-sm hover:bg-white/5 transition-colors">
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 shrink-0 mt-0.5">
                          <Activity className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-white">{act.description}</div>
                          <div className="text-xs text-zinc-400 font-mono mt-0.5">
                            Action: <span className="text-indigo-400">{act.action}</span> • Target: {act.entityType}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-xs text-zinc-400">
                        {new Date(act.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </main>
      </div>

      {/* ============================================================================= */}
      {/* CREATE / EDIT PRODUCT MODAL */}
      {/* ============================================================================= */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-3xl my-8 rounded-2xl border border-white/10 bg-zinc-900 p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 sticky -top-6 -mt-6 pt-6 bg-zinc-900 z-10">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingProduct ? `Edit Product: ${editingProduct.title}` : "Create New Digital Product"}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Configure storefront pricing, assets, features, and SEO metadata.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="mt-6 space-y-5">
              {/* Row 1: Title & Auto Slug */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SaaS Launchpad Pro"
                    value={productForm.title}
                    onChange={(e) => setProductForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    URL Slug (Optional — auto-generated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. saas-launchpad-pro"
                    value={productForm.slug || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, slug: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 2: Category, Product Type, Stock Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Category *
                  </label>
                  <select
                    value={productForm.categoryId || productForm.category}
                    onChange={(e) => {
                      const selCat = categories.find((c) => c.id === e.target.value || c.name === e.target.value);
                      setProductForm((p) => ({
                        ...p,
                        categoryId: selCat?.id || e.target.value,
                        category: selCat?.name || e.target.value,
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Product Type
                  </label>
                  <select
                    value={productForm.productType}
                    onChange={(e) => setProductForm((p) => ({ ...p, productType: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="NEXTJS_TEMPLATE">Next.js Template</option>
                    <option value="REACT_TEMPLATE">React Template</option>
                    <option value="ADMIN_DASHBOARD">Admin Dashboard</option>
                    <option value="FIGMA_UI_KIT">Figma UI Kit</option>
                    <option value="GRAPHIC_TEMPLATE">Graphic Template</option>
                    <option value="CUSTOM_SERVICE">Custom Service</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Stock Status
                  </label>
                  <select
                    value={productForm.stockStatus}
                    onChange={(e) => setProductForm((p) => ({ ...p, stockStatus: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="IN_STOCK">In Stock (Available)</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                    <option value="COMING_SOON">Coming Soon</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Price ($ USD) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={productForm.price}
                    onChange={(e) => setProductForm((p) => ({ ...p, price: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Original / Sale Strikethrough Price ($ USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 129.00"
                    value={productForm.salePrice ?? ""}
                    onChange={(e) =>
                      setProductForm((p) => ({
                        ...p,
                        salePrice: e.target.value ? parseFloat(e.target.value) : null,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Badge Label
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Best Seller, New, Popular"
                    value={productForm.badge || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, badge: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 4: Thumbnail & Image Upload */}
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Product Thumbnail Image
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/... or upload via Cloudinary"
                    value={productForm.thumbnailUrl || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, thumbnailUrl: e.target.value }))}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="file"
                    ref={thumbnailInputRef}
                    accept="image/*"
                    onChange={handleThumbnailUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => thumbnailInputRef.current?.click()}
                    disabled={isUploadingThumbnail}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold border border-white/10 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isUploadingThumbnail ? (
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                    ) : (
                      <Upload className="w-4 h-4 text-indigo-400" />
                    )}
                    <span>{isUploadingThumbnail ? "Uploading..." : "Upload File"}</span>
                  </button>
                </div>
                {productForm.thumbnailUrl ? (
                  <div className="mt-2 flex items-center gap-2">
                    <img
                      src={productForm.thumbnailUrl}
                      alt="Thumbnail Preview"
                      className="w-16 h-12 rounded-lg object-cover border border-white/10"
                    />
                    <span className="text-xs text-zinc-400 truncate max-w-sm">{productForm.thumbnailUrl}</span>
                  </div>
                ) : null}
              </div>

              {/* Row 5: Storefront Marketing Hooks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Target Customer
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Developers & Startup Founders"
                    value={productForm.targetCustomer || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, targetCustomer: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Main Benefit
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. launch production-ready SaaS applications in days"
                    value={productForm.mainBenefit || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, mainBenefit: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 6: URLs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Interactive Live Demo URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/demo/..."
                    value={productForm.demoUrl || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, demoUrl: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Download Asset Package URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/downloads/package.zip"
                    value={productForm.downloadUrl || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, downloadUrl: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 7: Descriptions */}
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Short Tagline / Brief Description
                </label>
                <input
                  type="text"
                  placeholder="Production-ready Next.js 14 boilerplate with authentication..."
                  value={productForm.shortDescription || ""}
                  onChange={(e) => setProductForm((p) => ({ ...p, shortDescription: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Full Storefront Description *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Comprehensive description of digital assets, structure, architecture, and value proposition..."
                  value={productForm.description}
                  onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
                />
              </div>

              {/* Row 8: Features & Technologies */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Features (one per line)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Next.js 14 App Router&#10;Stripe Customer Portal&#10;Dark & Light mode"
                    value={featuresStr}
                    onChange={(e) => setFeaturesStr(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Technologies (comma-separated)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Next.js 14, React, TypeScript, Tailwind CSS, Supabase, Stripe"
                    value={technologiesStr}
                    onChange={(e) => setTechnologiesStr(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              {/* Row 9: Included & Not Included Files */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Included in Package (one per line)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Full Next.js 14 repository&#10;Stripe subscription flow&#10;Figma tokens"
                    value={includedStr}
                    onChange={(e) => setIncludedStr(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Not Included (one per line)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Paid third-party API keys&#10;Custom design services"
                    value={notIncludedStr}
                    onChange={(e) => setNotIncludedStr(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              {/* Row 10: SEO Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    SEO Meta Title
                  </label>
                  <input
                    type="text"
                    placeholder="SaaS Launchpad Pro — Next.js 14 Boilerplate"
                    value={productForm.seoTitle || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, seoTitle: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    SEO Meta Description
                  </label>
                  <input
                    type="text"
                    placeholder="Production-ready Next.js 14 boilerplate template..."
                    value={productForm.seoDescription || ""}
                    onChange={(e) => setProductForm((p) => ({ ...p, seoDescription: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 11: Gallery Images (Available when Editing) */}
              {editingProduct && (
                <div className="p-4 rounded-xl border border-white/10 bg-zinc-950/60">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium uppercase text-zinc-300">
                      Product Gallery ({editingProduct.images?.length || 0} images)
                    </span>
                    <input
                      type="file"
                      ref={galleryInputRef}
                      accept="image/*"
                      onChange={handleGalleryUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      disabled={isUploadingGallery}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 hover:bg-indigo-600/40 text-xs font-medium transition-colors cursor-pointer"
                    >
                      {isUploadingGallery ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Add Gallery Image</span>
                    </button>
                  </div>

                  {editingProduct.images && editingProduct.images.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {editingProduct.images.map((img) => (
                        <div key={img.id} className="relative group rounded-lg overflow-hidden border border-white/10 bg-zinc-900 aspect-video">
                          <img src={img.imageUrl} alt={img.altText || "Gallery item"} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryImage(img.id)}
                            className="absolute top-1 right-1 p-1 rounded-md bg-rose-600/90 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">No gallery images added yet.</p>
                  )}
                </div>
              )}

              {/* Row 12: Toggles */}
              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isActive}
                    onChange={(e) => setProductForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded border-white/20 bg-zinc-900 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Active on Storefront</span>
                </label>

                <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isFeatured}
                    onChange={(e) => setProductForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                    className="w-4 h-4 rounded border-white/20 bg-zinc-900 text-amber-500 focus:ring-amber-500"
                  />
                  <span>Feature on Homepage</span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-white/10 sticky -bottom-6 -mb-6 pb-6 bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingProduct}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingProduct && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingProduct ? "Save Changes" : "Publish Product"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================= */}
      {/* CREATE / EDIT CATEGORY MODAL */}
      {/* ============================================================================= */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-lg font-bold text-white">
                {editingCategory ? `Edit Category: ${editingCategory.name}` : "Create Category"}
              </h3>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCategorySubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Next.js Boilerplates"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm((c) => ({ ...c, name: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  URL Slug (Optional — auto-generated)
                </label>
                <input
                  type="text"
                  placeholder="e.g. nextjs-boilerplates"
                  value={categoryForm.slug || ""}
                  onChange={(e) => setCategoryForm((c) => ({ ...c, slug: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Explain what kind of digital products belong in this category..."
                  value={categoryForm.description || ""}
                  onChange={(e) => setCategoryForm((c) => ({ ...c, description: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={categoryForm.isActive}
                    onChange={(e) => setCategoryForm((c) => ({ ...c, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded border-white/20 bg-zinc-900 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Active Category</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-sm text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCategory}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  {isSubmittingCategory && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingCategory ? "Save Category" : "Create Category"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================= */}
      {/* TESTIMONIAL MODAL (CREATE / EDIT) */}
      {/* ============================================================================= */}
      {isTestimonialModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-base font-bold text-white">
                {editingTestimonial ? "Edit Testimonial" : "Create Testimonial"}
              </h3>
              <button
                type="button"
                onClick={() => setIsTestimonialModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTestimonial} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={testimonialForm.customerName}
                  onChange={(e) =>
                    setTestimonialForm({ ...testimonialForm, customerName: e.target.value })
                  }
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Customer Email (Optional, kept private)
                </label>
                <input
                  type="email"
                  value={testimonialForm.customerEmail}
                  onChange={(e) =>
                    setTestimonialForm({ ...testimonialForm, customerEmail: e.target.value })
                  }
                  placeholder="sarah@example.com"
                  className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Rating (1 – 5 Stars) *
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setTestimonialForm({ ...testimonialForm, rating: star })}
                      className="p-1 focus:outline-none cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= testimonialForm.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-zinc-600 hover:text-zinc-400"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs text-zinc-400 font-mono ml-2">
                    {testimonialForm.rating} / 5
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Review Message *
                </label>
                <textarea
                  rows={4}
                  required
                  value={testimonialForm.message}
                  onChange={(e) =>
                    setTestimonialForm({ ...testimonialForm, message: e.target.value })
                  }
                  placeholder="What did the customer say about PixelCraftStudio products or services?"
                  className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="testimonial-isApproved"
                  checked={testimonialForm.isApproved}
                  onChange={(e) =>
                    setTestimonialForm({ ...testimonialForm, isApproved: e.target.checked })
                  }
                  className="rounded border-zinc-700 bg-zinc-950 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="testimonial-isApproved" className="text-xs font-medium text-zinc-300">
                  Approved for public storefront display
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsTestimonialModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingTestimonial}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  {isSubmittingTestimonial && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingTestimonial ? "Save Changes" : "Create Testimonial"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================= */}
      {/* CREATE / EDIT SERVICE MODAL */}
      {/* ============================================================================= */}
      {isServiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-2xl my-8 rounded-2xl border border-white/10 bg-zinc-900 p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 sticky -top-6 -mt-6 pt-6 bg-zinc-900 z-10">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingService ? `Edit Service: ${editingService.title}` : "Add New Studio Service"}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Configure offerings, timeline, deliverables, and call-to-actions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsServiceModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="space-y-4 mt-6">
              {/* Row 1: Title & Slug */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Service Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Next.js Web Application"
                    value={serviceForm.title}
                    onChange={(e) => setServiceForm((s) => ({ ...s, title: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Slug (Auto-generated if empty)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. nextjs-web-application"
                    value={serviceForm.slug}
                    onChange={(e) => setServiceForm((s) => ({ ...s, slug: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Row 2: Icon Name, Timeline & Sort Order */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Lucide Icon Name
                  </label>
                  <select
                    value={serviceForm.iconName}
                    onChange={(e) => setServiceForm((s) => ({ ...s, iconName: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Code2">Code2</option>
                    <option value="Palette">Palette</option>
                    <option value="LayoutDashboard">LayoutDashboard</option>
                    <option value="Layers">Layers</option>
                    <option value="RefreshCw">RefreshCw</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Timeline <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2-4 Weeks"
                    value={serviceForm.timeline}
                    onChange={(e) => setServiceForm((s) => ({ ...s, timeline: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Display Sort Order
                  </label>
                  <input
                    type="number"
                    value={serviceForm.sortOrder}
                    onChange={(e) => setServiceForm((s) => ({ ...s, sortOrder: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 3: Short Description */}
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Short Summary <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="A concise summary displayed on cards and overview lists..."
                  value={serviceForm.shortDesc}
                  onChange={(e) => setServiceForm((s) => ({ ...s, shortDesc: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Row 4: Full Description */}
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Detailed Description <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="In-depth explanation of the service scope, value proposition, and client outcome..."
                  value={serviceForm.description}
                  onChange={(e) => setServiceForm((s) => ({ ...s, description: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Row 5: Deliverables (comma separated) */}
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Deliverables (comma-separated tags)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Next.js 14 App, Design System, Responsive Testing, SEO Setup"
                  value={serviceForm.deliverables}
                  onChange={(e) => setServiceForm((s) => ({ ...s, deliverables: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Row 6: CTA Text & Href */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    CTA Button Text
                  </label>
                  <input
                    type="text"
                    value={serviceForm.ctaText}
                    onChange={(e) => setServiceForm((s) => ({ ...s, ctaText: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    CTA Destination Link
                  </label>
                  <input
                    type="text"
                    value={serviceForm.ctaHref}
                    onChange={(e) => setServiceForm((s) => ({ ...s, ctaHref: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Row 7: Popular & Active Toggles */}
              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serviceForm.popular}
                    onChange={(e) => setServiceForm((s) => ({ ...s, popular: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-white/20 bg-zinc-950"
                  />
                  <span className="text-xs text-zinc-300">Highlight as &quot;Popular&quot; service</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serviceForm.isActive}
                    onChange={(e) => setServiceForm((s) => ({ ...s, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-white/20 bg-zinc-950"
                  />
                  <span className="text-xs text-zinc-300">Active and visible to public</span>
                </label>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-3 pt-6 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingService}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  {isSubmittingService && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingService ? "Save Service" : "Create Service"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================= */}
      {/* CREATE / EDIT PROJECT MODAL */}
      {/* ============================================================================= */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-2xl my-8 rounded-2xl border border-white/10 bg-zinc-900 p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 sticky -top-6 -mt-6 pt-6 bg-zinc-900 z-10">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingProject ? `Edit Case Study: ${editingProject.title}` : "Add Portfolio Case Study"}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Showcase shipped client work, challenges solved, results, and tech stacks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsProjectModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="space-y-4 mt-6">
              {/* Row 1: Title & Client */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Project Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Health Telehealth Platform"
                    value={projectForm.title}
                    onChange={(e) => setProjectForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Client Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Health Inc."
                    value={projectForm.client}
                    onChange={(e) => setProjectForm((p) => ({ ...p, client: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 2: Category, Year & Sort Order */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Category <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={projectForm.category}
                    onChange={(e) => setProjectForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Web App">Web App</option>
                    <option value="E-Commerce">E-Commerce</option>
                    <option value="UI/UX Design">UI/UX Design</option>
                    <option value="Website">Website</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Year <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="2024"
                    value={projectForm.year}
                    onChange={(e) => setProjectForm((p) => ({ ...p, year: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={projectForm.sortOrder}
                    onChange={(e) => setProjectForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 3: Image URL & Slug */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Featured Image URL <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://images.unsplash.com/..."
                    value={projectForm.image}
                    onChange={(e) => setProjectForm((p) => ({ ...p, image: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Slug (Auto-generated if empty)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. apex-health-platform"
                    value={projectForm.slug}
                    onChange={(e) => setProjectForm((p) => ({ ...p, slug: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Row 4: Summary */}
              <div>
                <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                  Executive Summary <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="High-level overview of the product, client goals, and studio deliverables..."
                  value={projectForm.summary}
                  onChange={(e) => setProjectForm((p) => ({ ...p, summary: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Row 5: Challenge & Solution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    The Challenge <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="What problem did the client face before hiring pixelCraftStudio?"
                    value={projectForm.challenge}
                    onChange={(e) => setProjectForm((p) => ({ ...p, challenge: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    The Solution <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="How did our engineering and design solve the challenge?"
                    value={projectForm.solution}
                    onChange={(e) => setProjectForm((p) => ({ ...p, solution: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 6: Key Results & Tech Stack (comma-separated) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Key Results (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 10x faster load, 45% conversion lift, 99.9% uptime"
                    value={projectForm.results}
                    onChange={(e) => setProjectForm((p) => ({ ...p, results: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Tech Stack (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Next.js, TypeScript, Tailwind CSS, Prisma"
                    value={projectForm.techStack}
                    onChange={(e) => setProjectForm((p) => ({ ...p, techStack: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Row 7: Live URL & GitHub URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    Live Demo URL (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://client-demo.com"
                    value={projectForm.liveUrl}
                    onChange={(e) => setProjectForm((p) => ({ ...p, liveUrl: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase text-zinc-400 mb-1">
                    GitHub URL (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://github.com/..."
                    value={projectForm.githubUrl}
                    onChange={(e) => setProjectForm((p) => ({ ...p, githubUrl: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-zinc-950 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Row 8: Featured & Active Toggles */}
              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={projectForm.featured}
                    onChange={(e) => setProjectForm((p) => ({ ...p, featured: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-white/20 bg-zinc-950"
                  />
                  <span className="text-xs text-zinc-300">Feature on homepage showcase</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={projectForm.isActive}
                    onChange={(e) => setProjectForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-white/20 bg-zinc-950"
                  />
                  <span className="text-xs text-zinc-300">Active and visible to public</span>
                </label>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-3 pt-6 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingProject}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  {isSubmittingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingProject ? "Save Case Study" : "Create Case Study"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================= */}
      {/* ORDER DETAILS & DELIVERABLES MODAL */}
      {/* ============================================================================= */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-zinc-900 p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-lg font-bold text-white">
                    Order Details
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                      viewingOrder.status === "PAID"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : viewingOrder.status === "PENDING"
                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        : "bg-rose-500/10 text-rose-400"
                    }`}
                  >
                    {viewingOrder.status}
                  </span>
                </div>
                <p className="font-mono text-xs text-zinc-400">{viewingOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingOrder(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer & Payment Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-zinc-950/60 p-4 rounded-xl border border-white/5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-zinc-400 block">Customer</span>
                <p className="font-semibold text-white">{viewingOrder.customer?.name}</p>
                <p className="text-zinc-400">{viewingOrder.customer?.email}</p>
                {viewingOrder.customer?.phone && (
                  <p className="text-zinc-500">{viewingOrder.customer.phone}</p>
                )}
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-zinc-400 block">Payment & Date</span>
                <p className="text-zinc-300">
                  Provider: <span className="text-white font-medium">{viewingOrder.paymentProvider || "STRIPE"}</span>
                </p>
                {viewingOrder.paymentReference && (
                  <p className="font-mono text-[11px] text-zinc-400 truncate">
                    Ref: {viewingOrder.paymentReference}
                  </p>
                )}
                <p className="text-zinc-400">
                  Placed: {new Date(viewingOrder.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Items Ordered */}
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase text-zinc-400 block">
                Purchased Digital Items ({viewingOrder.items?.length || 0})
              </span>
              <div className="space-y-2">
                {viewingOrder.items?.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-white truncate">
                        {item.product?.title || "Digital Asset"}
                      </p>
                      <p className="text-xs text-zinc-400">
                        Qty: {item.quantity} × ${Number(item.unitPrice).toFixed(2)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-sm text-white">
                        ${Number(item.totalPrice).toFixed(2)}
                      </p>
                      <Link
                        href={`/products/${item.product?.slug}`}
                        target="_blank"
                        className="text-[11px] text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>View Product</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Total Due */}
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-sm font-semibold text-zinc-300">Total Order Amount</span>
              <span className="font-mono text-xl font-bold text-emerald-400">
                ${Number(viewingOrder.totalAmount).toFixed(2)} {viewingOrder.currency}
              </span>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <Link
                href={`/orders/${viewingOrder.orderNumber}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
              >
                <span>Open Public Tracking / Download Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <div className="flex items-center gap-2">
                <select
                  value={viewingOrder.status}
                  onChange={(e) => {
                    handleStatusChange(viewingOrder.id, e.target.value);
                    setViewingOrder((prev) =>
                      prev ? { ...prev, status: e.target.value as AdminOrder["status"] } : null
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl border border-white/10 bg-zinc-950 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
                <button
                  type="button"
                  onClick={() => setViewingOrder(null)}
                  className="px-4 py-1.5 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================= */}
      {/* DELETE CONFIRMATION MODAL */}
      {/* ============================================================================= */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/20 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-400 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Delete{" "}
                  {deleteConfirm.type === "product"
                    ? "Product"
                    : deleteConfirm.type === "category"
                    ? "Category"
                    : deleteConfirm.type === "message"
                    ? "Contact Message"
                    : deleteConfirm.type === "testimonial"
                    ? "Testimonial"
                    : deleteConfirm.type === "service"
                    ? "Service"
                    : "Case Study"}
                  ?
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Are you sure you want to delete{" "}
                  <span className="font-semibold text-white">&quot;{deleteConfirm.title}&quot;</span>?
                  {deleteConfirm.type === "product"
                    ? " This will soft-delete the product from the catalog."
                    : deleteConfirm.type === "category"
                    ? " Categories containing active products cannot be deleted."
                    : deleteConfirm.type === "message"
                    ? " This message will be permanently removed from your inquiries."
                    : deleteConfirm.type === "testimonial"
                    ? " This testimonial will be permanently deleted from the database."
                    : deleteConfirm.type === "service"
                    ? " This service offering will be deleted from the database."
                    : " This portfolio case study will be deleted from the database."}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg shadow-rose-600/30 disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isDeleting ? "Deleting..." : "Confirm Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
