/**
 * Core Domain TypeScript Types & Interfaces for PixelCraftStudio Frontend
 * Shared across Storefront, Components, API Clients, and Layouts.
 */

export interface DigitalProduct {
  id: string;
  slug: string;
  title: string;
  productType: string;
  targetCustomer: string;
  mainBenefit: string;
  tagline: string;
  description: string;
  price: number;
  originalPrice?: number;
  category:
    | "Website Templates"
    | "React & Next.js Templates"
    | "Admin Dashboard Templates"
    | "Figma UI Kits"
    | "Graphic Design Templates";
  badge?: string;
  rating: number;
  reviewsCount: number;
  salesCount: number;
  features: string[];
  keyFeatures: { number: string; title: string; description: string }[];
  included: string[];
  notIncluded: string[];
  whoIsItFor: {
    freelancers: string;
    startups: string;
    smallBusinesses: string;
    agencies: string;
  };
  faqs: { question: string; answer: string }[];
  license: {
    permitted: string[];
    restrictions: string[];
    notes: string[];
  };
  techStack: string[];
  demoUrl?: string;
  thumbnail: string;
  highlights: { label: string; value: string }[];
}

export interface Service {
  id: string;
  title: string;
  slug: string;
  iconName: string;
  shortDesc: string;
  description: string;
  ctaText: string;
  ctaHref: string;
  deliverables: string[];
  timeline: string;
  popular?: boolean;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  client: string;
  category: "Web App" | "E-Commerce" | "UI/UX Design" | "Website";
  year: string;
  image: string;
  summary: string;
  challenge: string;
  solution: string;
  results: string[];
  techStack: string[];
  liveUrl?: string;
  githubUrl?: string;
  featured: boolean;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  company: string;
  avatar: string;
  content: string;
  rating: number;
  projectType: string;
}

export interface FAQItem {
  question: string;
  answer: string;
  category: string;
}

